// Single source of truth for "which database does this connection use?".
// Pure functions shared by the API connector and the seed guard so both sides
// provably resolve to the EXACT SAME database. Never handles credentials.
const INVALID_DB_CHARS = /[/\\."$*\0]/;

// Extract the database path segment from a MongoDB connection string.
// Supports mongodb:// and mongodb+srv://, userinfo, multi-host, IPv6 and
// query strings. Returns '' when the URI carries no database path.
export function dbNameFromUri(uri) {
  if (!uri || typeof uri !== 'string') return '';
  const m = uri.match(/^mongodb(\+srv)?:\/\/[^/]*\/([^/?]*)/);
  if (!m) return '';
  try {
    return decodeURIComponent(m[2]).trim();
  } catch {
    return '';
  }
}

export function isValidDbName(name) {
  return typeof name === 'string' && name.length > 0 && name.length <= 63 && !INVALID_DB_CHARS.test(name);
}

// Resolve the effective database name. An explicit setting (MONGODB_DB_NAME)
// is authoritative; otherwise the URI path is used. Fails closed on mismatch
// or on no usable name — the driver would silently fall back to `test`.
export function resolveDbName({ mongodbUri = '', explicitDbName = '' } = {}) {
  const explicit = String(explicitDbName || '').trim();
  if (explicit && !isValidDbName(explicit)) {
    throw new Error(`Explicit database name "${explicit}" is not a valid MongoDB database name.`);
  }
  const fromUri = dbNameFromUri(mongodbUri);
  if (explicit && fromUri && explicit !== fromUri) {
    throw new Error(
      `Database identity mismatch: explicit setting is "${explicit}" but the connection string path is "${fromUri}".`,
    );
  }
  const resolved = explicit || fromUri;
  if (!resolved) {
    throw new Error(
      'No database name could be resolved: the connection string has no database path and no explicit database name is set.',
    );
  }
  return resolved;
}
