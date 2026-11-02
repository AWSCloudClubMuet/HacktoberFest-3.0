// ============================================================
// Auth middleware unit tests — JWT authentication (Bearer /
// cookie) and RBAC role-gate rejections (401 / 403)
// ============================================================
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { signToken, _clearDenylistForTests } from '../src/lib/jwt';
import { authenticate, requireRole } from '../src/middleware/auth';
import { AppError } from '../src/lib/errors';

beforeAll(() => {
  process.env.JWT_SECRET = 'test-secret-saawak';
});

beforeEach(() => {
  _clearDenylistForTests();
});

const farmerToken = () =>
  signToken({
    userId: 'user-01',
    email: 'farmer.ali@demo.saawak',
    role: 'farmer',
  });

const buyerToken = () =>
  signToken({
    userId: 'user-04',
    email: 'buyer.tariq@demo.saawak',
    role: 'buyer',
  });

const makeReq = (headers: Record<string, string> = {}, cookies: Record<string, string> = {}) => ({
  headers,
  cookies,
});

function nextError(next: ReturnType<typeof vi.fn>): AppError {
  expect(next).toHaveBeenCalled();
  const err = next.mock.calls[0][0] as AppError;
  expect(err).toBeInstanceOf(AppError);
  return err;
}

describe('authenticate', () => {
  it('accepts a valid Bearer token and attaches req.user', () => {
    const next = vi.fn();
    const req = makeReq({ authorization: `Bearer ${farmerToken()}` });
    authenticate(req as never, {} as never, next as never);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeUndefined();
    expect((req as Record<string, any>).user.userId).toBe('user-01');
    expect((req as Record<string, any>).user.role).toBe('farmer');
  });

  it('falls back to the httpOnly cookie token', () => {
    const next = vi.fn();
    const req = makeReq({}, { token: farmerToken() });
    authenticate(req as never, {} as never, next as never);
    expect((req as Record<string, any>).user?.userId).toBe('user-01');
  });

  it('prefers the Bearer header over the cookie', () => {
    const next = vi.fn();
    const req = makeReq(
      { authorization: `Bearer ${farmerToken()}` },
      { token: buyerToken() }
    );
    authenticate(req as never, {} as never, next as never);
    expect((req as Record<string, any>).user.userId).toBe('user-01');
  });

  it('rejects with 401 when no token is present', () => {
    const next = vi.fn();
    authenticate(makeReq() as never, {} as never, next as never);
    expect(nextError(next).statusCode).toBe(401);
  });

  it('rejects with 401 for an invalid token', () => {
    const next = vi.fn();
    const req = makeReq({ authorization: 'Bearer not-a-jwt' });
    authenticate(req as never, {} as never, next as never);
    expect(nextError(next).statusCode).toBe(401);
  });
});

describe('requireRole RBAC enforcement', () => {
  const farmerUser = {
    userId: 'user-01',
    email: 'farmer.ali@demo.saawak',
    role: 'farmer',
    jti: 'jti-1',
  };
  const buyerUser = {
    userId: 'user-04',
    email: 'buyer.tariq@demo.saawak',
    role: 'buyer',
    jti: 'jti-2',
  };

  it('allows a farmer through requireRole("farmer")', () => {
    const next = vi.fn();
    requireRole('farmer')({ user: farmerUser } as never, {} as never, next as never);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeUndefined();
  });

  it('rejects a buyer on requireRole("farmer") with 403', () => {
    const next = vi.fn();
    requireRole('farmer')({ user: buyerUser } as never, {} as never, next as never);
    expect(nextError(next).statusCode).toBe(403);
  });

  it('rejects with 401 when no user is attached', () => {
    const next = vi.fn();
    requireRole('farmer')({} as never, {} as never, next as never);
    expect(nextError(next).statusCode).toBe(401);
  });

  it('allows a buyer through requireRole("buyer")', () => {
    const next = vi.fn();
    requireRole('buyer')({ user: buyerUser } as never, {} as never, next as never);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('rejects a farmer on requireRole("buyer") with 403', () => {
    const next = vi.fn();
    requireRole('buyer')({ user: farmerUser } as never, {} as never, next as never);
    expect(nextError(next).statusCode).toBe(403);
  });
});
