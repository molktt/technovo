// CRUD router generik dengan search, filter, paginasi
import { Router } from 'express';
import { query, queryOne } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { paginationMeta, parsePagination, sendSuccess, sendCreated } from '../utils/pagination.js';

/**
 * Buat router CRUD generik
 * @param {Object} config - Konfigurasi tabel
 * @param {string} config.table - Nama tabel
 * @param {string} config.idField - Nama field ID primary key
 * @param {string} config.moduleName - Nama modul untuk log aktivitas
 * @param {Object} config.readColumns - Kolom yang di-select (default: *)
 * @param {Object} config.searchFields - Array field untuk pencarian
 * @param {Object} config.filterFields - Object {field: {type, column}} untuk filter
 * @param {Function} config.validateCreate - Validasi untuk create (optional)
 * @param {Function} config.validateUpdate - Validasi untuk update (optional)
 * @param {Function} config.beforeCreate - Hook sebelum create (optional)
 * @param {Function} config.afterCreate - Hook setelah create (optional)
 * @param {Function} config.beforeUpdate - Hook sebelum update (optional)
 * @param {Function} config.afterUpdate - Hook setelah update (optional)
 * @param {Function} config.beforeDelete - Hook sebelum delete (optional)
 * @param {Function} config.checkDeleteConstraint - Cek constraint sebelum delete (optional)
 * @param {Array} config.methods - Array method yang diaktifkan: ['list', 'detail', 'create', 'update', 'delete']
 * @returns {Router}
 */
export function createCrudRouter(config) {
  const {
    table,
    idField,
    moduleName,
    readColumns = '*',
    searchFields = [],
    filterFields = {},
    validateCreate,
    validateUpdate,
    beforeCreate,
    afterCreate,
    beforeUpdate,
    afterUpdate,
    beforeDelete,
    checkDeleteConstraint,
    methods = ['list', 'detail', 'create', 'update', 'delete'], // Default semua method aktif
  } = config;

  const router = Router();

  // ============================================
  // List - GET /api/{table}
  // Dengan pencarian, filter, dan paginasi
  // ============================================
  if (methods.includes('list')) {
    router.get('/', asyncHandler(async (req, res) => {
      const { page, limit, offset } = parsePagination(req.query);
      const conditions = [];
      const params = [];

      // Pencarian
      if (req.query.search && searchFields.length > 0) {
        const searchCondition = searchFields.map(field => `${field} LIKE ?`).join(' OR ');
        conditions.push(`(${searchCondition})`);
        for (const field of searchFields) {
          params.push(`%${req.query.search}%`);
        }
      }

      // Filter dinamis
      for (const [key, config] of Object.entries(filterFields)) {
        if (req.query[key] !== undefined) {
          const value = req.query[key];
          if (config.type === 'enum') {
            conditions.push(`${config.column || key} = ?`);
            params.push(value);
          } else if (config.type === 'exact') {
            conditions.push(`${config.column || key} = ?`);
            params.push(value);
          } else if (config.type === 'range') {
            if (value.min !== undefined) {
              conditions.push(`${config.column || key} >= ?`);
              params.push(value.min);
            }
            if (value.max !== undefined) {
              conditions.push(`${config.column || key} <= ?`);
              params.push(value.max);
            }
          } else if (config.type === 'date') {
            if (value.from) {
              conditions.push(`${config.column || key} >= ?`);
              params.push(value.from);
            }
            if (value.to) {
              conditions.push(`${config.column || key} <= ?`);
              params.push(value.to);
            }
          }
        }
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      // Hitung total
      const [countResult] = await query(
        `SELECT COUNT(*) as total FROM ${table} ${whereClause}`,
        params
      );
      const total = countResult.total;

      // Query data
      const orderBy = req.query.sort ? `${req.query.sort} ${req.query.order === 'asc' ? 'ASC' : 'DESC'}` : `${idField} DESC`;
      const data = await query(
        `SELECT ${readColumns} FROM ${table} ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      );

      sendSuccess(res, data, paginationMeta(page, limit, total));
    }));
  }

  // ============================================
  // Detail - GET /api/{table}/:id
  // ============================================
  if (methods.includes('detail')) {
    router.get(`/:${idField}`, asyncHandler(async (req, res) => {
      const id = parseInt(req.params[idField]);
      if (isNaN(id)) {
        throw HttpError.badRequest('ID tidak valid');
      }

      const data = await queryOne(
        `SELECT ${readColumns} FROM ${table} WHERE ${idField} = ?`,
        [id]
      );

      if (!data) {
        throw HttpError.notFound(moduleName || table);
      }

      sendSuccess(res, data);
    }));
  }

  // ============================================
  // Create - POST /api/{table}
  // ============================================
  if (methods.includes('create')) {
    router.post('/', asyncHandler(async (req, res) => {
      let data = { ...req.body };

      // Validasi input
      if (validateCreate) {
        const result = validateCreate.safeParse(data);
        if (!result.success) {
          const details = result.error.errors.map(e => ({
            field: e.path.join('.'),
            message: e.message,
          }));
          throw HttpError.badRequest('Validasi gagal', details);
        }
        data = result.data;
      }

      // Hook sebelum create
      if (beforeCreate) {
        data = await beforeCreate(data, req.user);
      }

      // Bangun INSERT query
      const columns = Object.keys(data);
      const placeholders = columns.map(() => '?').join(', ');
      const values = Object.values(data);

      const result = await query(
        `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`,
        values
      );

      const insertId = result.insertId;

      // Hook setelah create
      if (afterCreate) {
        await afterCreate(insertId, data, req.user);
      }

      // Ambil data yang baru dibuat
      const created = await queryOne(
        `SELECT ${readColumns} FROM ${table} WHERE ${idField} = ?`,
        [insertId]
      );

      sendCreated(res, created);
    }));
  }

  // ============================================
  // Update - PUT /api/{table}/:id
  // ============================================
  if (methods.includes('update')) {
    router.put(`/:${idField}`, asyncHandler(async (req, res) => {
      const id = parseInt(req.params[idField]);
      if (isNaN(id)) {
        throw HttpError.badRequest('ID tidak valid');
      }

      let data = { ...req.body };

      // Validasi input
      if (validateUpdate) {
        const result = validateUpdate.safeParse(data);
        if (!result.success) {
          const details = result.error.errors.map(e => ({
            field: e.path.join('.'),
            message: e.message,
          }));
          throw HttpError.badRequest('Validasi gagal', details);
        }
        data = result.data;
      }

      // Cek data ada
      const existing = await queryOne(
        `SELECT ${idField} FROM ${table} WHERE ${idField} = ?`,
        [id]
      );

      if (!existing) {
        throw HttpError.notFound(moduleName || table);
      }

      // Hook sebelum update
      if (beforeUpdate) {
        data = await beforeUpdate(id, data, req.user, existing);
      }

      // Bangun UPDATE query
      const sets = Object.keys(data).map(k => `${k} = ?`).join(', ');
      const values = [...Object.values(data), id];

      await query(
        `UPDATE ${table} SET ${sets} WHERE ${idField} = ?`,
        values
      );

      // Hook setelah update
      if (afterUpdate) {
        await afterUpdate(id, data, req.user);
      }

      // Ambil data terbaru
      const updated = await queryOne(
        `SELECT ${readColumns} FROM ${table} WHERE ${idField} = ?`,
        [id]
      );

      sendSuccess(res, updated);
    }));
  }

  // ============================================
  // Delete - DELETE /api/{table}/:id
  // ============================================
  if (methods.includes('delete')) {
    router.delete(`/:${idField}`, asyncHandler(async (req, res) => {
      const id = parseInt(req.params[idField]);
      if (isNaN(id)) {
        throw HttpError.badRequest('ID tidak valid');
      }

      // Cek data ada
      const existing = await queryOne(
        `SELECT ${idField} FROM ${table} WHERE ${idField} = ?`,
        [id]
      );

      if (!existing) {
        throw HttpError.notFound(moduleName || table);
      }

      // Cek constraint sebelum delete
      if (checkDeleteConstraint) {
        const constraint = await checkDeleteConstraint(id, req.user);
        if (constraint) {
          throw HttpError.conflict(constraint.message, constraint.details);
        }
      }

      // Hook sebelum delete
      if (beforeDelete) {
        await beforeDelete(id, existing, req.user);
      }

      await query(`DELETE FROM ${table} WHERE ${idField} = ?`, [id]);

      res.json({ data: { message: `${moduleName || table} berhasil dihapus` } });
    }));
  }

  return router;
}

export default { createCrudRouter };
