// Skrip verifikasi hak akses (Tahap F2)
// Menguji GET /analisis/penjualan untuk leader (200), admin & host (403).
// Akun diambil dari ../backend/scripts/users.local.json (file lokal, tidak di-commit).
// Jalankan: node scripts/verify-roles-f2.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import axios from 'axios';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FILE_AKUN = path.resolve(__dirname, '../../backend/scripts/users.local.json');
const BASE = process.env.VITE_API_URL || 'http://localhost:4001/api';

function bacaAkun() {
  if (!fs.existsSync(FILE_AKUN)) {
    throw new Error(
      `File kredensial tidak ditemukan: ${FILE_AKUN}\nBuat dulu di backend/scripts/users.local.json (lihat users.example.json).`
    );
  }

  const daftar = JSON.parse(fs.readFileSync(FILE_AKUN, 'utf8'));
  const ambil = (role) => daftar.find((a) => a.role === role);
  const akun = [ambil('leader'), ambil('admin_operasional'), ambil('host')];

  const kurang = akun.filter((a) => !a);
  if (kurang.length > 0) {
    throw new Error('Daftar akun pada file lokal belum lengkap (butuh leader, admin_operasional, host).');
  }
  if (akun.some((a) => !a.password || a.password === 'GANTI_DI_FILE_LOKAL')) {
    throw new Error('Password pada file lokal belum diisi (masih placeholder).');
  }

  return [
    { label: 'leader', email: akun[0].email, password: akun[0].password, expect: 200 },
    { label: 'admin ', email: akun[1].email, password: akun[1].password, expect: 403 },
    { label: 'host  ', email: akun[2].email, password: akun[2].password, expect: 403 },
  ];
}

const client = axios.create({ baseURL: BASE });

async function main() {
  const AKUN = bacaAkun();

  console.log('Role | endpoint                            | status | hasil');
  console.log('-----|-------------------------------------|--------|------');
  let gagal = 0;

  for (const akun of AKUN) {
    let token;
    try {
      const login = await client.post('/auth/login', { email: akun.email, password: akun.password });
      token = login.data?.data?.token || login.data?.token;
    } catch (e) {
      console.log(`${akun.label} | login                               | ${e.response?.status ?? '-'}    | GAGAL LOGIN`);
      gagal++;
      continue;
    }

    for (const dims of ['ringkasan', 'produk', 'platform', 'kategori']) {
      const url = `/analisis/penjualan?dimensi=${dims}&hari=30`;
      let status;
      try {
        const res = await client.get(url, { headers: { Authorization: `Bearer ${token}` } });
        status = res.status;
      } catch (e) {
        status = e.response?.status ?? 'ERR';
      }
      const ok = status === akun.expect;
      if (!ok) gagal++;
      console.log(
        `${akun.label} | /analisis/penjualan (${dims})`.padEnd(54) +
        `| ${String(status).padEnd(6)} | ${ok ? 'OK' : 'GAGAL (harapan ' + akun.expect + ')'}`
      );
    }
  }

  console.log(gagal === 0 ? '\nSemua sesuai harapan.' : `\n${gagal} pemeriksaan gagal.`);
  process.exit(gagal === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('ERROR:', e.response?.status || '', JSON.stringify(e.response?.data || e.message).slice(0, 300));
  process.exit(1);
});
