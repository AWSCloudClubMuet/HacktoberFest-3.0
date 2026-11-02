// ============================================================
// JWT unit tests — sign/verify roundtrip, tamper rejection,
// logout revocation (jti denylist) and expiry enforcement
// ============================================================
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import {
  signToken,
  verifyToken,
  revokeToken,
  _clearDenylistForTests,
} from '../src/lib/jwt';
import { AppError } from '../src/lib/errors';

beforeAll(() => {
  process.env.JWT_SECRET = 'test-secret-saawak';
  delete process.env.JWT_EXPIRES_IN;
});

beforeEach(() => {
  _clearDenylistForTests();
});

const payload = {
  userId: 'user-01',
  email: 'farmer.ali@demo.saawak',
  role: 'farmer' as const,
};

function expectUnauthorized(fn: () => unknown): AppError {
  let caught: unknown;
  try {
    fn();
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeInstanceOf(AppError);
  expect((caught as AppError).statusCode).toBe(401);
  return caught as AppError;
}

describe('signToken / verifyToken', () => {
  it('roundtrips the payload and attaches a unique jti', () => {
    const token = signToken(payload);
    const verified = verifyToken(token);
    expect(verified.userId).toBe('user-01');
    expect(verified.email).toBe('farmer.ali@demo.saawak');
    expect(verified.role).toBe('farmer');
    expect(verified.jti).toBeTruthy();
  });

  it('issues a distinct jti per token', () => {
    const jtiA = verifyToken(signToken(payload)).jti;
    const jtiB = verifyToken(signToken(payload)).jti;
    expect(jtiA).not.toBe(jtiB);
  });

  it('rejects a tampered token with 401', () => {
    const token = signToken(payload);
    const tampered = token.slice(0, -4) + 'xxxx';
    expectUnauthorized(() => verifyToken(tampered));
  });

  it('rejects garbage input with 401', () => {
    expectUnauthorized(() => verifyToken('not-a-jwt'));
  });
});

describe('logout revocation (jti denylist)', () => {
  it('verifyToken rejects a revoked token', () => {
    const token = signToken(payload);
    revokeToken(token);
    expectUnauthorized(() => verifyToken(token));
  });

  it('revocation is isolated by jti — other tokens stay valid', () => {
    const tokenA = signToken(payload);
    const tokenB = signToken(payload);
    revokeToken(tokenA);
    expect(verifyToken(tokenB).userId).toBe('user-01');
  });

  it('revoking an invalid token is a safe no-op', () => {
    expect(() => revokeToken('garbage')).not.toThrow();
  });

  it('accepts a token again once the denylist is cleared (test helper)', () => {
    const token = signToken(payload);
    revokeToken(token);
    _clearDenylistForTests();
    expect(verifyToken(token).userId).toBe('user-01');
  });
});

describe('expiry enforcement', () => {
  it('rejects an expired token with 401', async () => {
    process.env.JWT_EXPIRES_IN = '1ms';
    try {
      const token = signToken(payload);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expectUnauthorized(() => verifyToken(token));
    } finally {
      delete process.env.JWT_EXPIRES_IN;
    }
  });
});
