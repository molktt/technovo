// Konfigurasi koneksi database MySQL
import mysql from 'mysql2/promise';
import env from './env.js';

// Pool koneksi database
const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  timezone: env.DB_TIMEZONE,
  dateStrings: true,
  decimalNumbers: true,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

/**
 * Eksekusi query dengan placeholder
 * @param {string} sql - Query SQL
 * @param {Array} params - Parameter untuk placeholder
 * @returns {Promise<Array>} Hasil query
 */
export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Eksekusi query dan kembalikan hasil mentah (ResultSetHeader untuk INSERT/UPDATE)
 * @param {string} sql - Query SQL
 * @param {Array} params - Parameter untuk placeholder
 * @returns {Promise<Object>} Hasil mentah dari driver
 */
export async function execute(sql, params = []) {
  const [result] = await pool.execute(sql, params);
  return result;
}

/**
 * Eksekusi query pada koneksi tertentu (dipakai di dalam transaksi)
 * @param {Object} connection - Koneksi mysql2 dari withTransaction
 * @param {string} sql - Query SQL
 * @param {Array} params - Parameter untuk placeholder
 * @returns {Promise<Array>} Hasil query
 */
export async function queryOn(connection, sql, params = []) {
  const [rows] = await connection.execute(sql, params);
  return rows;
}

/**
 * Eksekusi query pada koneksi tertentu dan kembalikan hasil mentah
 * @param {Object} connection - Koneksi mysql2 dari withTransaction
 * @param {string} sql - Query SQL
 * @param {Array} params - Parameter untuk placeholder
 * @returns {Promise<Object>} Hasil mentah dari driver
 */
export async function executeOn(connection, sql, params = []) {
  const [result] = await connection.execute(sql, params);
  return result;
}

/**
 * Eksekusi query dan kembalikan hanya baris pertama
 * @param {string} sql - Query SQL
 * @param {Array} params - Parameter untuk placeholder
 * @returns {Promise<Object|null>} Satu baris atau null
 */
export async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Jalankan transaksi dengan callback
 * @param {Function} callback - Fungsi yang menerima connection
 * @returns {Promise<any>} Hasil dari callback
 */
export async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Test koneksi database
 * @returns {Promise<boolean>}
 */
export async function testConnection() {
  try {
    const [rows] = await pool.execute('SELECT 1 as test');
    return rows[0].test === 1;
  } catch (error) {
    console.error('Koneksi database gagal:', error.message);
    return false;
  }
}

/**
 * Tutup pool koneksi
 */
export async function closePool() {
  await pool.end();
}

export default pool;
