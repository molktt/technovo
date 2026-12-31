// Skrip verifikasi API Analisis Penjualan (Tahap F2)
// Jalankan: node scripts/verify-analisis-f2.js
// Login sebagai leader, lalu periksa keempat dimensi + export.
import axios from 'axios';

const BASE = process.env.VITE_API_URL || 'http://localhost:4001/api';
const EMAIL = process.env.VERIFY_EMAIL;
const PASSWORD = process.env.VERIFY_PASSWORD;

if (!EMAIL || !PASSWORD) {
  console.error('Set VERIFY_EMAIL dan VERIFY_PASSWORD sebelum menjalankan.');
  process.exit(1);
}

const client = axios.create({ baseURL: BASE });

function ringkas(obj) {
  return JSON.stringify(obj).slice(0, 400);
}

async function main() {
  // 1. Login
  const login = await client.post('/auth/login', { email: EMAIL, password: PASSWORD });
  const token = login.data?.data?.token || login.data?.token;
  console.log('LOGIN  :', login.data?.data?.user?.role, '| token ada:', !!token);
  client.defaults.headers.common.Authorization = `Bearer ${token}`;

  // 2. Empat dimensi
  const dims = [
    ['ringkasan', ''],
    ['produk', '?dimensi=produk&hari=30'],
    ['platform', '?dimensi=platform&hari=30'],
    ['kategori', '?dimensi=kategori&hari=30'],
  ];
  for (const [label, qs] of dims) {
    const url = label === 'ringkasan' ? '/analisis/penjualan?dimensi=ringkasan' : `/analisis/penjualan${qs}`;
    const res = await client.get(url);
    const d = res.data?.data;
    if (label === 'ringkasan') {
      console.log(`\n[${label}] tren_bulanan:`);
      (d.tren_bulanan || []).forEach((t) => console.log('   ', JSON.stringify(t)));
      console.log(`[${label}] perbandingan_mingguan:`);
      (d.perbandingan_mingguan || []).forEach((m) => console.log('   ', JSON.stringify(m)));
      console.log(`[${label}] ringkasan:`, ringkas(d.ringkasan));
    } else {
      console.log(`\n[${label}] jumlah baris: ${Array.isArray(d) ? d.length : 'BUKAN ARRAY'}`);
      if (Array.isArray(d)) d.slice(0, 3).forEach((r) => console.log('   ', JSON.stringify(r)));
    }
  }

  // 3. Export (blob)
  const today = new Date();
  const dari = new Date(today);
  dari.setDate(dari.getDate() - 29);
  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  for (const ep of ['export/marketplace', 'export/live']) {
    try {
      const res = await client.get(`/${ep}`, {
        params: { dari: fmt(dari), sampai: fmt(today) },
        responseType: 'arraybuffer',
      });
      const cd = res.headers['content-disposition'];
      const size = res.data?.byteLength ?? res.data?.length ?? 0;
      console.log(`\n[${ep}] status ${res.status} | bytes ${size} | content-disposition: ${cd}`);
      console.log(`         signature xlsx: ${String(res.data.slice(0, 2)).slice(0, 2) === 'PK' ? 'OK (PK zip)' : 'BUKAN xlsx'}`);
    } catch (e) {
      console.log(`\n[${ep}] GAGAL`, e.response?.status, ringkas(e.response?.data || e.message));
    }
  }
}

main().catch((e) => {
  console.error('ERROR:', e.response?.status || '', ringkas(e.response?.data || e.message));
  process.exit(1);
});
