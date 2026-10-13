// Unit test RBAC - tanpa database
import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('RBAC Tests', () => {
  describe('HttpError', () => {
    it('should create unauthorized error', async () => {
      const { HttpError } = await import('../src/utils/httpError.js');

      const err = HttpError.unauthorized('Test unauthorized');
      assert.strictEqual(err.statusCode, 401);
      assert.strictEqual(err.message, 'Test unauthorized');
      assert.strictEqual(err.name, 'HttpError');
    });

    it('should create forbidden error', async () => {
      const { HttpError } = await import('../src/utils/httpError.js');

      const err = HttpError.forbidden('Test forbidden');
      assert.strictEqual(err.statusCode, 403);
      assert.strictEqual(err.message, 'Test forbidden');
    });

    it('should create conflict error', async () => {
      const { HttpError } = await import('../src/utils/httpError.js');

      const err = HttpError.conflict('Data conflict');
      assert.strictEqual(err.statusCode, 409);
      assert.strictEqual(err.message, 'Data conflict');
    });

    it('should create notFound error', async () => {
      const { HttpError } = await import('../src/utils/httpError.js');

      const err = HttpError.notFound('User');
      assert.strictEqual(err.statusCode, 404);
      assert.strictEqual(err.message, 'User tidak ditemukan');
    });

    it('should create badRequest error with details', async () => {
      const { HttpError } = await import('../src/utils/httpError.js');

      const err = HttpError.badRequest('Validation failed', [{ field: 'email', message: 'required' }]);
      assert.strictEqual(err.statusCode, 400);
      assert.strictEqual(err.message, 'Validation failed');
      assert.deepStrictEqual(err.details, [{ field: 'email', message: 'required' }]);
    });
  });

  describe('Dashboard Paths', () => {
    it('should have correct paths for all roles', async () => {
      const { DASHBOARD_PATHS } = await import('../src/middleware/auth.js');

      assert.strictEqual(DASHBOARD_PATHS.leader, '/dashboard/leader');
      assert.strictEqual(DASHBOARD_PATHS.admin_operasional, '/dashboard/admin');
      assert.strictEqual(DASHBOARD_PATHS.host, '/dashboard/host');
    });
  });

  describe('Auth Schemas', () => {
    it('should validate login schema', async () => {
      const { loginSchema } = await import('../src/utils/schemas/auth.js');

      // Valid data
      const valid = loginSchema.safeParse({ email: 'test@test.com', password: 'password123' });
      assert.strictEqual(valid.success, true);

      // Invalid email
      const invalidEmail = loginSchema.safeParse({ email: 'invalid', password: 'password' });
      assert.strictEqual(invalidEmail.success, false);

      // Missing password
      const missingPwd = loginSchema.safeParse({ email: 'test@test.com' });
      assert.strictEqual(missingPwd.success, false);
    });

    it('should validate change password with 8 char minimum', async () => {
      const { changePasswordSchema } = await import('../src/utils/schemas/auth.js');

      // Valid - 8 chars
      const valid8 = changePasswordSchema.safeParse({ password_lama: 'oldpass', password_baru: 'newpass!' });
      assert.strictEqual(valid8.success, true);

      // Invalid - less than 8 chars
      const invalidShort = changePasswordSchema.safeParse({ password_lama: 'oldpass', password_baru: 'short' });
      assert.strictEqual(invalidShort.success, false);
      assert.strictEqual(invalidShort.error.errors[0].message, 'Password minimal 8 karakter');
    });
  });

  describe('User Schemas', () => {
    it('should validate create user with 8 char password', async () => {
      const { createUserSchema } = await import('../src/utils/schemas/user.js');

      // Valid
      const valid = createUserSchema.safeParse({
        nama: 'Test User',
        email: 'test@test.com',
        password: 'password123',
        role: 'admin_operasional',
      });
      assert.strictEqual(valid.success, true);

      // Invalid - less than 8 chars
      const invalidShort = createUserSchema.safeParse({
        nama: 'Test User',
        email: 'test@test.com',
        password: 'short',
        role: 'host',
      });
      assert.strictEqual(invalidShort.success, false);
      assert.strictEqual(invalidShort.error.errors[0].message, 'Password minimal 8 karakter');

      // Invalid role
      const invalidRole = createUserSchema.safeParse({
        nama: 'Test User',
        email: 'test@test.com',
        password: 'password123',
        role: 'invalid_role',
      });
      assert.strictEqual(invalidRole.success, false);
    });

    it('should validate update user schema', async () => {
      const { updateUserSchema } = await import('../src/utils/schemas/user.js');

      // Valid - single field
      const validStatus = updateUserSchema.safeParse({ status: 'nonaktif' });
      assert.strictEqual(validStatus.success, true);

      // Valid - multiple fields
      const validMulti = updateUserSchema.safeParse({ nama: 'New Name', role: 'host' });
      assert.strictEqual(validMulti.success, true);

      // Invalid - empty
      const invalidEmpty = updateUserSchema.safeParse({});
      assert.strictEqual(invalidEmpty.success, false);

      // Invalid role value
      const invalidRole = updateUserSchema.safeParse({ role: 'superadmin' });
      assert.strictEqual(invalidRole.success, false);

      // Invalid status value
      const invalidStatus = updateUserSchema.safeParse({ status: 'pending' });
      assert.strictEqual(invalidStatus.success, false);
    });
  });

  describe('Pagination', () => {
    it('should parse pagination with defaults', async () => {
      const { parsePagination, paginationMeta } = await import('../src/utils/pagination.js');

      const result = parsePagination({});
      assert.strictEqual(result.page, 1);
      assert.strictEqual(result.limit, 10);
      assert.strictEqual(result.offset, 0);

      const meta = paginationMeta(1, 10, 100);
      assert.strictEqual(meta.total_pages, 10);
    });

    it('should cap limit at 100', async () => {
      const { parsePagination } = await import('../src/utils/pagination.js');

      const result = parsePagination({ limit: '500' });
      assert.strictEqual(result.limit, 100);
    });

    it('should handle negative values', async () => {
      const { parsePagination } = await import('../src/utils/pagination.js');

      const result = parsePagination({ page: '-1', limit: '-5' });
      assert.strictEqual(result.page, 1);
      assert.strictEqual(result.limit, 1);
    });
  });

  describe('Error Handler', () => {
    it('should map MySQL duplicate entry to 409', async () => {
      // Import errorHandler untuk cek mapping
      const errorHandlerModule = await import('../src/middleware/errorHandler.js');
      const { errorHandler } = errorHandlerModule;

      const duplicateError = new Error('Duplicate entry');
      duplicateError.code = 'ER_DUP_ENTRY';
      duplicateError.errno = 1062;

      let responseSent = false;
      const mockRes = {
        status: (code) => {
          assert.strictEqual(code, 409);
          return mockRes;
        },
        json: (body) => {
          assert.strictEqual(body.message, 'Data sudah ada (duplikat)');
          responseSent = true;
          return mockRes;
        },
      };

      errorHandler(duplicateError, {}, mockRes, () => {});
      assert.strictEqual(responseSent, true);
    });

    it('should map MySQL foreign key to 422', async () => {
      const { errorHandler } = await import('../src/middleware/errorHandler.js');

      const fkError = new Error('Foreign key constraint');
      fkError.code = 'ER_NO_REFERENCED_ROW_2';
      fkError.errno = 1452;

      let responseSent = false;
      const mockRes = {
        status: (code) => {
          assert.strictEqual(code, 422);
          return mockRes;
        },
        json: (body) => {
          assert.strictEqual(body.message, 'Data referensi tidak ditemukan');
          responseSent = true;
          return mockRes;
        },
      };

      errorHandler(fkError, {}, mockRes, () => {});
      assert.strictEqual(responseSent, true);
    });
  });
});
