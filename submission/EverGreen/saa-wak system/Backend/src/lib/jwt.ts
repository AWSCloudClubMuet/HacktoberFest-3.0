// ============================================================
// JWT helpers — sign / verify tokens
// Tokens carry a unique jti so logout can revoke them via an
// in-memory denylist (bounded by the token's own expiry).
// ============================================================
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { unauthorizedError } from './errors';

export interface JwtPayload {
  userId: string;
  email: string;
  role: 'farmer' | 'buyer';
  jti: string;
  iat?: number;
  exp?: number;
}

function getSecret(): string {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET is not set in environment');
  return s;
}

// ── Revocation denylist (in-memory, auto-expiring) ────────────
const revokedTokens = new Map<string, number>(); // jti -> expiry epoch (s)

export function signToken(payload: Omit<JwtPayload, 'jti'>): string {
  const jti = crypto.randomUUID();
  return jwt.sign({ ...payload, jti }, getSecret(), {
    expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any,
  });
}

/** Revokes a token by its jti. The denylist entry lives until the token would have expired. */
export function revokeToken(token: string): void {
  try {
    const payload = jwt.verify(token, getSecret()) as JwtPayload;
    revokedTokens.set(payload.jti, (payload.exp ?? 0) * 1000);
  } catch {
    // Invalid token — nothing to revoke
  }
  // Opportunistic cleanup of expired denylist entries
  const now = Date.now();
  for (const [jti, expiry] of revokedTokens) {
    if (expiry < now) revokedTokens.delete(jti);
  }
}

function isRevoked(payload: JwtPayload): boolean {
  const expiry = revokedTokens.get(payload.jti);
  return expiry !== undefined && expiry > Date.now();
}

export function verifyToken(token: string): JwtPayload {
  try {
    const payload = jwt.verify(token, getSecret()) as JwtPayload;
    if (isRevoked(payload)) throw new Error('revoked');
    return payload;
  } catch {
    throw unauthorizedError('Invalid or expired token');
  }
}

/** Test helper — clears the in-memory denylist. */
export function _clearDenylistForTests(): void {
  revokedTokens.clear();
}
