import { createHash, randomBytes } from 'node:crypto';
import argon2 from 'argon2';

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url');
}

export function sha256Hex(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export async function hashPassword(password) {
  return argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

export async function verifyPassword(hash, password) {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function checkPasswordStrength(password) {
  const issues = [];
  if (typeof password !== 'string' || password.length < 10) issues.push('Password must be at least 10 characters.');
  if (typeof password === 'string' && password.length > 128) issues.push('Password must be at most 128 characters.');
  if (!/[a-z]/.test(password || '')) issues.push('Password must include a lowercase letter.');
  if (!/[A-Z]/.test(password || '')) issues.push('Password must include an uppercase letter.');
  if (!/[0-9]/.test(password || '')) issues.push('Password must include a digit.');
  if (!/[^A-Za-z0-9]/.test(password || '')) issues.push('Password must include a symbol.');
  return issues;
}
