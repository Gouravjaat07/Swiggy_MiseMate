// Central typed API client: cookies, CSRF, envelopes, cancellation, timeouts.
// All Phase 1 screens must call the backend through this module.

export class ApiError extends Error {
  code: string;
  status: number;
  retryable: boolean;
  details: Array<{ path?: string; message: string }>;

  constructor(
    code: string,
    message: string,
    opts: { status?: number; retryable?: boolean; details?: Array<{ path?: string; message: string }> } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = opts.status ?? 0;
    this.retryable = opts.retryable ?? false;
    this.details = opts.details ?? [];
  }
}

let csrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

function csrfFromCookie(): string | null {
  try {
    const match = document.cookie.match(/(?:^|;\s*)mm_csrf=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

export function getCsrfToken(): string | null {
  return csrfToken || csrfFromCookie();
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const method = options.method || 'GET';
  const headers: Record<string, string> = { Accept: 'application/json', ...(options.headers || {}) };
  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  if (method !== 'GET') {
    const token = getCsrfToken();
    if (token) headers['X-CSRF-Token'] = token;
  }
  const signal = options.signal || (typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(options.timeoutMs ?? 30000) : undefined);

  let response: Response;
  try {
    response = await fetch(path, { method, headers, body, credentials: 'include', signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('REQUEST_CANCELLED', 'The request was cancelled.', { retryable: false });
    }
    throw new ApiError('NETWORK_ERROR', 'Could not reach the server. Check your connection and retry.', { retryable: true });
  }

  const json = (await response.json().catch(() => null)) as {
    data?: T;
    error?: { code?: string; message?: string; retryable?: boolean; details?: Array<{ path?: string; message: string }> };
  } | null;

  if (!response.ok || !json || !('data' in json)) {
    const code = json?.error?.code || (response.status === 0 ? 'NETWORK_ERROR' : 'INTERNAL_ERROR');
    throw new ApiError(code, json?.error?.message || `Request failed (${response.status}).`, {
      status: response.status,
      retryable: json?.error?.retryable ?? response.status >= 500,
      details: json?.error?.details ?? [],
    });
  }
  return json.data as T;
}

export const get = <T,>(path: string, signal?: AbortSignal): Promise<T> => api<T>(path, { signal });
export const post = <T,>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> =>
  api<T>(path, { method: 'POST', body, signal });
export const put = <T,>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> =>
  api<T>(path, { method: 'PUT', body, signal });
export const patch = <T,>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> =>
  api<T>(path, { method: 'PATCH', body, signal });
export const del = <T,>(path: string, signal?: AbortSignal): Promise<T> => api<T>(path, { method: 'DELETE', signal });

export function idemKey(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export const postIdem = <T,>(path: string, body: unknown, key: string): Promise<T> =>
  api<T>(path, { method: 'POST', body, headers: { 'Idempotency-Key': key } });

export function friendlyMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}
