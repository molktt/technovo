// Unit tests untuk auth - tanpa database (mock pool)
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert';

// Mock pool.query untuk semua test
const mockQuery = mock.fn();
const mockExecute = mock.fn();

// Simpan referensi original
let originalPool;

describe('Auth Integration Tests', () => {
  // Setup mock sebelum setiap test
  beforeEach(() => {
    mockQuery.mock.resetCalls();
    mockExecute.mock.resetCalls();
  });

  describe('Authenticate Middleware', () => {
    it('harus return 401 tanpa token', async () => {
      const { authenticate } = await import('../src/middleware/auth.js');

      const req = { headers: {} };
      const res = {};
      let errorCaught = null;

      const next = (err) => {
        errorCaught = err;
      };

      await authenticate(req, res, next);

      assert.ok(errorCaught);
      assert.strictEqual(errorCaught.statusCode, 401);
      assert.ok(errorCaught.message.includes('Token tidak ditemukan'));
    });

    it('harus return 401 dengan format token salah', async () => {
      const { authenticate } = await import('../src/middleware/auth.js');

      const req = { headers: { authorization: 'InvalidFormat token123' } };
      const res = {};
      let errorCaught = null;

      const next = (err) => {
        errorCaught = err;
      };

      await authenticate(req, res, next);

      assert.ok(errorCaught);
      assert.strictEqual(errorCaught.statusCode, 401);
    });

    it('harus return 401 dengan token tidak valid', async () => {
      const { authenticate } = await import('../src/middleware/auth.js');

      const req = { headers: { authorization: 'Bearer invalid.token.here' } };
      const res = {};
      let errorCaught = null;

      const next = (err) => {
        errorCaught = err;
      };

      await authenticate(req, res, next);

      assert.ok(errorCaught);
      assert.strictEqual(errorCaught.statusCode, 401);
      assert.ok(
        errorCaught.message.includes('Token tidak valid') ||
        errorCaught.message.includes('Token sudah kadaluarsa')
      );
    });
  });

  describe('Authorize Middleware', () => {
    it('harus return 401 jika tidak ada user di request', async () => {
      const { authorize } = await import('../src/middleware/auth.js');

      const req = {};
      const res = {};
      let errorCaught = null;

      const next = (err) => {
        errorCaught = err;
      };

      const middleware = authorize('leader');
      middleware(req, res, next);

      assert.ok(errorCaught);
      assert.strictEqual(errorCaught.statusCode, 401);
    });

    it('harus return 403 jika role tidak diizinkan', async () => {
      const { authorize } = await import('../src/middleware/auth.js');

      const req = { user: { id_user: 1, role: 'host' } };
      const res = {};
      let errorCaught = null;

      const next = (err) => {
        errorCaught = err;
      };

      const middleware = authorize('leader', 'admin_operasional');
      middleware(req, res, next);

      assert.ok(errorCaught);
      assert.strictEqual(errorCaught.statusCode, 403);
    });

    it('harus lanjut ke next jika role diizinkan', async () => {
      const { authorize } = await import('../src/middleware/auth.js');

      const req = { user: { id_user: 1, role: 'leader' } };
      const res = {};
      let nextCalled = false;

      const next = (err) => {
        if (!err) nextCalled = true;
      };

      const middleware = authorize('leader', 'admin_operasional');
      middleware(req, res, next);

      assert.strictEqual(nextCalled, true);
    });
  });
});

describe('Auth Route Schemas', () => {
  it('loginSchema harus tolak email tidak valid', async () => {
    const { loginSchema } = await import('../src/utils/schemas/auth.js');

    const result = loginSchema.safeParse({ email: 'bukan-email', password: 'password' });
    assert.strictEqual(result.success, false);
  });

  it('loginSchema harus tolak password kosong', async () => {
    const { loginSchema } = await import('../src/utils/schemas/auth.js');

    const result = loginSchema.safeParse({ email: 'test@test.com', password: '' });
    assert.strictEqual(result.success, false);
  });

  it('loginSchema harus terima data valid', async () => {
    const { loginSchema } = await import('../src/utils/schemas/auth.js');

    const result = loginSchema.safeParse({ email: 'test@test.com', password: 'password123' });
    assert.strictEqual(result.success, true);
  });

  it('changePasswordSchema harus tolak password < 8 karakter', async () => {
    const { changePasswordSchema } = await import('../src/utils/schemas/auth.js');

    const result = changePasswordSchema.safeParse({
      password_lama: 'oldpass',
      password_baru: 'short'
    });
    assert.strictEqual(result.success, false);
  });

  it('changePasswordSchema harus terima password >= 8 karakter', async () => {
    const { changePasswordSchema } = await import('../src/utils/schemas/auth.js');

    const result = changePasswordSchema.safeParse({
      password_lama: 'oldpass123',
      password_baru: 'newpass123'
    });
    assert.strictEqual(result.success, true);
  });
});

describe('JWT Token Generation', () => {
  it('generateToken harus menghasilkan string token', async () => {
    const { generateToken } = await import('../src/middleware/auth.js');

    const user = { id_user: 1, role: 'leader' };
    const token = generateToken(user);

    assert.ok(typeof token === 'string');
    assert.ok(token.split('.').length === 3); // JWT format: header.payload.signature
  });
});
