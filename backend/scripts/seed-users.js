#!/usr/bin/env node
/**
 * Seed akun pengguna tetap Technovo (9 akun).
 *
 * Sumber kredensial: scripts/users.local.json (tidak di-commit).
 * Default: dry-run (hanya rencana). Terapkan dengan --yes.
 *
 * Aturan:
 * - Idempotent: akun dicari berdasarkan email. Ada -> perbarui nama/role/status/password_hash.
 *   Tidak ada -> buat baru. Tidak pernah membuat duplikat.
 * - Akun lain (email tidak ada di daftar target) -> status "nonaktif" (tidak dihapus).
 * - Pengalihan data historis ke akun target dilakukan dalam transaksi yang sama.
 * - Password dan hash tidak pernah dicetak.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import pool, { withTransaction, closePool } from '../src/config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const FILE_AKUN = path.resolve(__dirname, 'users.local.json');
const JUMLAH_AKUN = 9;
const KOMPOSISI_ROLE = { leader: 1, admin_operasional: 1, host: 7 };
const MIN_PANJANG_PASSWORD = 8;
const PLACEHOLDER_PASSWORD = 'GANTI_DI_FILE_LOKAL';
const BIAYA_BCRYPT = 10;

// Tabel/kolom yang merujuk ke users. log_aktivitas sengaja TIDAK ada di sini:
// log adalah jejak audit dan tetap milik akun pelakunya.
const TABEL_REFERENSI = [
  { tabel: 'jadwal_live', kolom: 'id_host' },
  { tabel: 'bonus_host', kolom: 'id_host' },
  { tabel: 'pesanan', kolom: 'id_user' },
  { tabel: 'riwayat_stok', kolom: 'id_user' },
  { tabel: 'notifikasi', kolom: 'id_user' },
  { tabel: 'analisis_run', kolom: 'id_user' },
  { tabel: 'riwayat_import', kolom: 'id_user' },
];

// Host tujuan pengalihan riwayat host (pemetaan yang telah disetujui)
const NAMA_HOST_TUJUAN_ALIH = 'Nisa';

/**
 * Validasi daftar akun dari file lokal.
 * @param {Array} daftar - Array objek {nama, email, password, role}
 * @returns {string[]} Daftar pesan kesalahan (kosong bila valid)
 */
export function validasiDaftarAkun(daftar) {
  const errors = [];

  if (!Array.isArray(daftar)) {
    return ['Isi file harus berupa array objek.'];
  }

  if (daftar.length !== JUMLAH_AKUN) {
    errors.push(`Jumlah akun harus ${JUMLAH_AKUN}, ditemukan ${daftar.length}.`);
  }

  const komposisi = { leader: 0, admin_operasional: 0, host: 0 };
  const emailDipakai = new Set();
  const namaDipakai = new Set();

  daftar.forEach((akun, index) => {
    const pos = `akun ke-${index + 1}`;
    if (!akun || typeof akun !== 'object' || Array.isArray(akun)) {
      errors.push(`${pos}: bukan objek yang valid.`);
      return;
    }

    const nama = String(akun.nama ?? '').trim();
    const email = String(akun.email ?? '').trim().toLowerCase();
    const password = String(akun.password ?? '');
    const role = String(akun.role ?? '').trim();

    if (!nama) {
      errors.push(`${pos}: nama wajib diisi.`);
    } else if (namaDipakai.has(nama.toLowerCase())) {
      errors.push(`${pos}: nama ganda, setiap nama harus unik.`);
    } else {
      namaDipakai.add(nama.toLowerCase());
    }

    if (!email) {
      errors.push(`${pos}: email wajib diisi.`);
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push(`${pos}: format email tidak valid.`);
    } else if (emailDipakai.has(email)) {
      errors.push(`${pos}: email ganda, setiap email harus unik.`);
    } else {
      emailDipakai.add(email);
    }

    if (!password) {
      errors.push(`${pos}: password wajib diisi.`);
    } else if (password.length < MIN_PANJANG_PASSWORD) {
      errors.push(`${pos}: password minimal ${MIN_PANJANG_PASSWORD} karakter.`);
    } else if (password === PLACEHOLDER_PASSWORD) {
      errors.push(`${pos}: password masih placeholder, ganti di file lokal.`);
    }

    if (!Object.hasOwn(KOMPOSISI_ROLE, role)) {
      errors.push(`${pos}: role "${role}" tidak dikenal.`);
    } else {
      komposisi[role] += 1;
    }
  });

  for (const [role, jumlah] of Object.entries(KOMPOSISI_ROLE)) {
    if (komposisi[role] !== jumlah) {
      errors.push(`Komposisi role ${role} harus ${jumlah}, ditemukan ${komposisi[role]}.`);
    }
  }

  return errors;
}

/**
 * Samarkan email agar tidak tampil penuh di terminal/log.
 * @param {string} email
 * @returns {string}
 */
export function samarEmail(email) {
  const [local, domain] = String(email).split('@');
  if (!domain) return '***';
  return `${local.charAt(0)}***@${domain}`;
}

/**
 * Susun rencana perubahan akun tanpa mengubah apa pun.
 * @param {object} eksekutor - pool atau connection mysql2
 * @param {Array} daftar - Daftar akun target
 * @returns {Promise<object>} Rencana perubahan
 */
async function susunRencana(eksekutor, daftar) {
  const [users] = await eksekutor.execute(
    'SELECT id_user, nama, email, role, status FROM users ORDER BY id_user'
  );

  const emailTarget = new Set(daftar.map((a) => String(a.email).trim().toLowerCase()));
  const byEmail = new Map(users.map((u) => [String(u.email).toLowerCase(), u]));

  const rencana = { buat: [], perbarui: [], nonaktifkan: [], alihkan: [] };

  // Akun target
  for (const akun of daftar) {
    const email = String(akun.email).trim().toLowerCase();
    const ada = byEmail.get(email);
    if (ada) {
      const perubahan = [];
      if (ada.nama !== akun.nama) perubahan.push('nama');
      if (ada.role !== akun.role) perubahan.push('role');
      if (ada.status !== 'aktif') perubahan.push('status');
      perubahan.push('password');
      rencana.perbarui.push({
        id_user: ada.id_user,
        nama: akun.nama,
        email,
        role: akun.role,
        perubahan,
      });
    } else {
      rencana.buat.push({ nama: akun.nama, email, role: akun.role });
    }
  }

  // Akun lama: email tidak ada di daftar target
  const akunLama = users.filter((u) => !emailTarget.has(String(u.email).toLowerCase()));

  // Akun tujuan pengalihan berdasarkan role akun lama
  const targetLeader = daftar.find((a) => a.role === 'leader');
  const targetAdmin = daftar.find((a) => a.role === 'admin_operasional');
  const targetHost =
    daftar.find((a) => a.role === 'host' && a.nama === NAMA_HOST_TUJUAN_ALIH) ||
    daftar.find((a) => a.role === 'host');

  const tujuanPerRole = {
    leader: targetLeader,
    admin_operasional: targetAdmin,
    host: targetHost,
  };

  for (const lama of akunLama) {
    if (lama.status === 'aktif') {
      rencana.nonaktifkan.push({
        id_user: lama.id_user,
        nama: lama.nama,
        email: lama.email,
        role: lama.role,
      });
    }

    const target = tujuanPerRole[lama.role];
    if (!target) continue;

    for (const { tabel, kolom } of TABEL_REFERENSI) {
      const [rows] = await eksekutor.execute(
        `SELECT COUNT(*) AS jml FROM \`${tabel}\` WHERE \`${kolom}\` = ?`,
        [lama.id_user]
      );
      const jml = Number(rows[0].jml);
      if (jml > 0) {
        rencana.alihkan.push({
          tabel,
          kolom,
          dari_id: lama.id_user,
          dari_nama: lama.nama,
          ke_nama: target.nama,
          ke_email: String(target.email).trim().toLowerCase(),
          jumlah: jml,
        });
      }
    }
  }

  return rencana;
}

/**
 * Terapkan rencana dalam satu transaksi.
 * @param {Array} daftar - Daftar akun target
 */
async function terapkanRencana(daftar) {
  await withTransaction(async (connection) => {
    // 1. Upsert akun target
    for (const akun of daftar) {
      const email = String(akun.email).trim().toLowerCase();
      const hash = await bcrypt.hash(String(akun.password), BIAYA_BCRYPT);
      const [rows] = await connection.execute(
        'SELECT id_user FROM users WHERE email = ?',
        [email]
      );

      if (rows.length > 0) {
        await connection.execute(
          'UPDATE users SET nama = ?, role = ?, status = ?, password_hash = ? WHERE email = ?',
          [akun.nama, akun.role, 'aktif', hash, email]
        );
      } else {
        await connection.execute(
          'INSERT INTO users (nama, email, password_hash, role, status) VALUES (?, ?, ?, ?, ?)',
          [akun.nama, email, hash, akun.role, 'aktif']
        );
      }
    }

    // 2. Pengalihan data historis
    const [users] = await connection.execute(
      'SELECT id_user, nama, email, role, status FROM users'
    );
    const byEmail = new Map(users.map((u) => [String(u.email).toLowerCase(), u]));
    const emailTarget = new Set(daftar.map((a) => String(a.email).trim().toLowerCase()));

    const targetLeader = daftar.find((a) => a.role === 'leader');
    const targetAdmin = daftar.find((a) => a.role === 'admin_operasional');
    const targetHost =
      daftar.find((a) => a.role === 'host' && a.nama === NAMA_HOST_TUJUAN_ALIH) ||
      daftar.find((a) => a.role === 'host');
    const tujuanPerRole = {
      leader: targetLeader,
      admin_operasional: targetAdmin,
      host: targetHost,
    };

    const akunLama = users.filter((u) => !emailTarget.has(String(u.email).toLowerCase()));

    for (const lama of akunLama) {
      const target = tujuanPerRole[lama.role];
      if (!target) continue;
      const barisTarget = byEmail.get(String(target.email).trim().toLowerCase());
      if (!barisTarget) continue;

      for (const { tabel, kolom } of TABEL_REFERENSI) {
        await connection.execute(
          `UPDATE \`${tabel}\` SET \`${kolom}\` = ? WHERE \`${kolom}\` = ?`,
          [barisTarget.id_user, lama.id_user]
        );
      }
    }

    // 3. Nonaktifkan akun lama
    for (const lama of akunLama) {
      await connection.execute(
        "UPDATE users SET status = 'nonaktif' WHERE id_user = ? AND status = 'aktif'",
        [lama.id_user]
      );
    }
  });
}

/**
 * Cetak rencana perubahan ke terminal.
 * @param {object} rencana
 */
function cetakRencana(rencana) {
  console.log('\n=== RENCANA PENETAPAN AKUN ===\n');

  for (const a of rencana.buat) {
    console.log(`[BUAT]        ${a.nama} | ${a.role} | ${samarEmail(a.email)}`);
  }
  for (const a of rencana.perbarui) {
    console.log(
      `[PERBARUI]    ${a.nama} | ${a.role} | ${samarEmail(a.email)} | ubah: ${a.perubahan.join(', ')}`
    );
  }
  for (const a of rencana.nonaktifkan) {
    console.log(
      `[NONAKTIFKAN] ${a.nama} | ${a.role} | ${samarEmail(a.email)} | id=${a.id_user}`
    );
  }
  for (const a of rencana.alihkan) {
    console.log(
      `[ALIHKAN]     ${a.tabel}.${a.kolom}: id ${a.dari_id} (${a.dari_nama}) -> ${a.ke_nama} | ${a.jumlah} baris`
    );
  }

  const totalAlih = rencana.alihkan.reduce((n, a) => n + a.jumlah, 0);
  console.log('\n--- Ringkasan ---');
  console.log(`Buat        : ${rencana.buat.length}`);
  console.log(`Perbarui    : ${rencana.perbarui.length}`);
  console.log(`Nonaktifkan : ${rencana.nonaktifkan.length}`);
  console.log(`Alihkan     : ${rencana.alihkan.length} perpindahan, ${totalAlih} baris`);
}

/**
 * Alur utama.
 */
async function main() {
  const args = process.argv.slice(2);
  const dryRun = !args.includes('--yes');

  if (!fs.existsSync(FILE_AKUN)) {
    console.error(`ERROR: File kredensial tidak ditemukan: ${FILE_AKUN}`);
    console.error('Salin scripts/users.example.json menjadi scripts/users.local.json lalu isi passwordnya.');
    process.exit(1);
  }

  let daftar;
  try {
    daftar = JSON.parse(fs.readFileSync(FILE_AKUN, 'utf8'));
  } catch (error) {
    console.error(`ERROR: File kredensial bukan JSON yang valid: ${error.message}`);
    process.exit(1);
  }

  const errors = validasiDaftarAkun(daftar);
  if (errors.length > 0) {
    console.error('ERROR: Daftar akun tidak valid:');
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  const rencana = await susunRencana(pool, daftar);
  cetakRencana(rencana);

  if (dryRun) {
    console.log('\nMode dry-run: tidak ada perubahan yang dilakukan.');
    console.log('Jalankan ulang dengan --yes untuk menerapkan: npm run seed:users -- --yes');
    await closePool();
    return;
  }

  console.log('\nMenerapkan rencana dalam satu transaksi...');
  await terapkanRencana(daftar);
  await closePool();
  console.log('\nSelesai. Akun target aktif dan akun lama dinonaktifkan.');
}

// Jalankan hanya saat file ini dipanggil langsung (bukan di-import oleh test)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(async (error) => {
    console.error('ERROR:', error.message);
    try {
      await closePool();
    } catch {
      // abaikan
    }
    process.exit(1);
  });
}

export { TABEL_REFERENSI, NAMA_HOST_TUJUAN_ALIH, susunRencana };
