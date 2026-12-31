#!/usr/bin/env node
// Script untuk membuat akun leader pertama
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Parse argumen
const args = process.argv.slice(2);
if (args.length < 3) {
  console.log('Usage: node seed-leader.js "Nama Lengkap" email@contoh.com password');
  console.log('');
  console.log('Contoh: node seed-leader.js "Nama Leader" email@domain-anda password-anda');
  process.exit(1);
}

const [nama, email, password] = args;

// Validasi
if (!email.includes('@')) {
  console.error('Email tidak valid');
  process.exit(1);
}

if (password.length < 6) {
  console.error('Password minimal 6 karakter');
  process.exit(1);
}

async function seed() {
  console.log('=== Seed Akun Leader ===');
  console.log(`Nama: ${nama}`);
  console.log(`Email: ${email}`);
  console.log('');

  // Koneksi database
  const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    timezone: process.env.DB_TIMEZONE,
    dateStrings: true,
  });

  try {
    // Cek apakah email sudah ada
    const [existing] = await pool.execute(
      'SELECT id_user FROM users WHERE email = ?',
      [email]
    );

    if (existing.length > 0) {
      console.error('ERROR: Email sudah terdaftar di database');
      process.exit(1);
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);
    console.log('Password di-hash...');

    // Insert user
    const [result] = await pool.execute(
      `INSERT INTO users (nama, email, password_hash, role, status) VALUES (?, ?, ?, 'leader', 'aktif')`,
      [nama, email, passwordHash]
    );

    console.log('');
    console.log('✓ Akun leader berhasil dibuat!');
    console.log(`  ID: ${result.insertId}`);
    console.log(`  Nama: ${nama}`);
    console.log(`  Email: ${email}`);
    console.log(`  Role: leader`);
    console.log(`  Status: aktif`);
    console.log('');

  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
