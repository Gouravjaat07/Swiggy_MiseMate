import { get, post, setCsrfToken } from './client';
import type { AuthPayload } from './types';

export async function registerStudent(input: {
  email: string;
  password: string;
  displayName: string;
  campusId?: string;
  adultConfirmed: true;
  personalizationConsent?: boolean;
}): Promise<AuthPayload> {
  const data = await post<AuthPayload>('/api/v1/auth/register', input);
  setCsrfToken(data.csrfToken);
  return data;
}

export async function login(input: { email: string; password: string }): Promise<AuthPayload> {
  const data = await post<AuthPayload>('/api/v1/auth/login', input);
  setCsrfToken(data.csrfToken);
  return data;
}

export async function logout(): Promise<void> {
  try {
    await post('/api/v1/auth/logout', {});
  } finally {
    setCsrfToken(null);
  }
}

export async function fetchMe(signal?: AbortSignal): Promise<AuthPayload> {
  const data = await get<AuthPayload>('/api/v1/auth/me', signal);
  setCsrfToken(data.csrfToken);
  return data;
}
