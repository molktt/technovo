// Audit selisih data: file ekspor Shopee/TikTok (Okt 2025 - Okt 2026) vs database.
//
// Jalankan: node scripts/audit-pesanan.mjs
//
// Script ini hanya membaca (tidak menambah atau mengubah transaksi).
// Perhitungannya memakai aturan yang sama dengan impor:
//   - status/batal  -> tidak diimpor
//   - seluruh barang diretur (qty 0) -> tidak diimpor
//   - belum dibayar / belum selesai -> tidak diimpor
//   - retur sebagian -> tetap diimpor karena qty sudah dikurangi barang yang diretur
import ExcelJS from 'exceljs';
import { query, closePool } from '../src/config/db.js';
import { getProfile } from '../src/services/marketplace/registry.js';
import { cellValue } from '../src/services/marketplace/normalize.js';
import { alasanKriteria } from '../src/services/marketplace/kriteria.js';

const FILES = [
  { profil: 'shopee', label: 'Shopee', path: 'C:/Users/User/Downloads/Pesanan_Shopee_Okt2025-Okt2026 (1).xlsx' },
  { profil: 'tiktok', label: 'TikTok Shop', path: 'C:/Users/User/Downloads/Pesanan_TikTok_Okt2025-Okt2026.xlsx' },
];

/**
 * Baca file ekspor dan kelompokkan baris per nomor pesanan.
 */
async function bacaFile({ profil, path }) {
  const profile = getProfile(profil);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path);
  const ws = wb.getWorksheet(profile.sheet);
  const head = ws.getRow(profile.headerRow);
  const colByName = new Map();
  for (let c = 1; c <= head.actualCellCount; c++) {
    const v = String(cellValue(head.getCell(c)) ?? '').trim();
    if (profile.headers.includes(v)) colByName.set(v, c);
  }

  const groups = new Map();
  let barisDibaca = 0;
  let barisDilewati = 0;
  for (let n = profile.headerRow + 1; n <= ws.actualRowCount; n++) {
    const excelRow = ws.getRow(n);
    const raw = {};
    for (const name of profile.headers) if (colByName.has(name)) raw[name] = cellValue(excelRow.getCell(colByName.get(name)));
    if (profil === 'tiktok') {
      const id = String(raw['Order ID'] ?? '').trim();
      if (!/^\d{15,}$/.test(id)) { barisDilewati++; continue; }
    }
    const c = profile.parseRow(raw, { format_tanggal: 'dmy' });
    if (c.qty <= 0 && !/return|refund|retur|pengembalian/i.test(`${c.status_marketplace || ''} ${c.jenis_retur || ''}`)) { barisDilewati++; continue; }
    if (!c.no_pesanan || !c.nama_pelanggan || !c.tanggal_pesanan) { barisDilewati++; continue; }
    barisDibaca++;
    if (!groups.has(c.no_pesanan)) groups.set(c.no_pesanan, []);
    groups.get(c.no_pesanan).push({ ...c, raw });
  }

  const pesanan = [];
  for (const [no, items] of groups) {
    const first = items[0];
    const qty = items.reduce((s, x) => s + (Number(x.qty) || 0), 0);
    const alasan = alasanKriteria({ ...first, qty }, 'selesai', []);
    pesanan.push({
      no,
      bulan: first.tanggal_pesanan.slice(0, 7),
      tanggal: first.tanggal_pesanan,
      status: first.status_marketplace,
      jenis_retur: first.jenis_retur,
      qty,
      alasan,
      items,
      retur_some: /return|refund|retur|pengembalian/i.test(`${first.status_marketplace || ''} ${first.jenis_retur || ''}`),
    });
  }
  return { pesanan, barisDibaca, barisDilewati };
}

/**
 * Nilai pesanan dari file ekspor memakai basis harga tertentu.
 * @param {Array} items - Baris-baris pesanan
 * @param {string} basis - 'harga_awal' atau 'setelah_diskon' atau 'setelah_semua_diskon'
 * @returns {number}
 */
function nilaiDenganBasis(items, basis) {
  let total = 0;
  for (const item of items) {
    const qty = Number(item.qty) || 0;
    const raw = item.raw || {};
    let harga = Number(item.harga_satuan) || 0;
    if (basis === 'setelah_diskon') {
      harga = angka(raw['Harga Setelah Diskon']) ?? angka(raw['Harga Awal']) ?? harga;
    } else if (basis === 'setelah_diskon_penjual') {
      harga = qty ? Math.round(((angka(raw['SKU Subtotal Before Discount']) || 0) - (angka(raw['SKU Seller Discount']) || 0)) / qty) : 0;
    } else if (basis === 'setelah_semua_diskon') {
      harga = qty ? Math.round((angka(raw['SKU Subtotal After Discount']) || 0) / qty) : 0;
    }
    total += harga * qty;
  }
  return total;
}

/**
 * Ubah nilai sel dari file ekspor menjadi angka
 * @param {*} nilai
 * @returns {number|null}
 */
function angka(nilai) {
  if (nilai === null || nilai === undefined || nilai === '') return null;
  if (typeof nilai === 'number') return nilai;
  const bersih = String(nilai).replace(/[^\d.,-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
  const hasil = Number(bersih);
  return Number.isFinite(hasil) ? hasil : null;
}

function kosong() {
  return {
    total: 0, dibatalkan: 0, seluruhnya_retur: 0, belum_bayar: 0, belum_selesai: 0,
    lain: 0, retur_some: 0, di_db: 0, belum_di_db: 0,
  };
}

async function main() {
  const db = await query(`
    SELECT p.no_pesanan, DATE_FORMAT(p.tanggal_pesanan,'%Y-%m') bulan, pl.nama_platform,
           p.total_harga, p.tanggal_pesanan
    FROM pesanan p JOIN platform pl ON pl.id_platform = p.id_platform
  `);
  const dbMap = new Map(db.map(r => [r.no_pesanan, r]));

  const perBulan = new Map();
  const ringkas = new Map();
  // Tiap file dibaca sekali saja, hasilnya dipakai untuk semua bagian
  const isiFile = new Map();

  for (const file of FILES) {
    const { pesanan, barisDibaca, barisDilewati } = await bacaFile(file);
    isiFile.set(file.label, pesanan);
    const r = ringkas.get(file.label) || {
      baris: barisDibaca, dilewati: barisDilewati, unik: 0, batal: 0, seluruhnya_retur: 0,
      belum_bayar: 0, belum_selesai: 0, lain: 0, retur_some: 0, lolos: 0, lolos_di_db: 0,
      belum_di_db: 0, perBulan: new Map(),
    };
    for (const p of pesanan) {
      r.unik++;
      const key = `${file.label}|${p.bulan}`;
      const t = perBulan.get(key) || kosong();
      t.total++;
      const diDb = dbMap.has(p.no);
      if (p.alasan === 'dibatalkan') { r.batal++; t.dibatalkan++; }
      else if (p.alasan === 'seluruhnya retur') { r.seluruhnya_retur++; t.seluruhnya_retur++; }
      else if (p.alasan === 'belum dibayar') { r.belum_bayar++; t.belum_bayar++; }
      else if (p.alason === 'x') { /* tidak dipakai */ }
      else if (p.alasan === 'belum selesai/diterima') { r.belum_selesai++; t.belum_selesai++; }
      else if (p.alasan) { r.lain++; t.lain++; }
      else {
        r.lolos++;
        if (p.retur_some) r.retur_some++;
        if (diDb) { r.lolos_di_db++; t.di_db++; } else { r.belum_di_db++; t.belum_di_db++; }
      }
      perBulan.set(key, t);
    }
    ringkas.set(file.label, r);
  }

  console.log('===============================================================');
  console.log(' FILE EKSPOR (Okt 2025 - Okt 2026)');
  console.log('===============================================================');
  let unik = 0, batal = 0;
  for (const [label, r] of ringkas) {
    console.log(`\n${label}: baris terbaca ${r.baris}, baris dilewati ${r.dilewati}, pesanan unik ${r.unik}`);
    console.log(`   dibatalkan            : ${r.batal}`);
    console.log(`   seluruhnya retur      : ${r.seluruhnya_retur}`);
    console.log(`   belum dibayar         : ${r.belum_bayar}`);
    console.log(`   belum selesai/diterima: ${r.belum_selesai}`);
    console.log(`   alasan lain           : ${r.lain}`);
    console.log(`   lolos                 : ${r.lolos}  (sudah di DB ${r.lolos_di_db}, belum di DB ${r.belum_di_db})`);
    console.log(`   di antaranya retur sebagian (qty dikurangi barang yang diretur): ${r.retur_some}`);
    unik += r.unik; batal += r.batal;
  }
  console.log(`\nTOTAL pesanan unik di file : ${unik}`);
  console.log(`TOTAL pesanan dibatalkan   : ${batal}`);
  console.log(`TOTAL tanpa pesanan batal  : ${unik - batal}  (angka 6.752 pada laporan)`);

  console.log('\n===============================================================');
  console.log(' PER BULAN: FILE vs DATABASE');
  console.log('===============================================================');
  const dbPerBulan = new Map();
  for (const r of db) {
    const key = `${r.nama_platform}|${r.bulan}`;
    dbPerBulan.set(key, (dbPerBulan.get(key) || 0) + 1);
  }
  const kolom = ['bulan', 'platform', 'file', 'batal', 'retur_penuh', 'belum_bayar', 'belum_selesai', 'lolos', 'lolos_di_db', 'lolos_belum_db', 'db'];
  console.log(kolom.map(k => k.padEnd(15)).join(''));
  const bulanList = [...new Set([...perBulan.keys()].map(k => k.split('|')[1]))].sort();
  for (const bulan of bulanList) {
    for (const platform of ['Shopee', 'TikTok Shop']) {
      const t = perBulan.get(`${platform}|${bulan}`);
      if (!t) continue;
      console.log([
        bulan, platform, t.total, t.dibatalkan, t.seluruhnya_retur, t.belum_bayar,
        t.belum_selesai, t.di_db + t.belum_di_db, t.di_db, t.belum_di_db,
        dbPerBulan.get(`${platform}|${bulan}`) || 0,
      ].map(v => String(v).padEnd(15)).join(''));
    }
  }

  // Batas data TikTok di database
  const batasTikTok = await query(`
    SELECT MIN(p.tanggal_pesanan) mn, MAX(p.tanggal_pesanan) mx, COUNT(*) c
    FROM pesanan p JOIN platform pl ON pl.id_platform = p.id_platform
    WHERE pl.nama_platform = 'TikTok Shop'
  `);
  console.log('\nRentang data TikTok di DB:', batasTikTok[0]);

  console.log('\n===============================================================');
  console.log(' SISI ANALISIS: pesanan DB -> transaksi analisis');
  console.log('===============================================================');
  const tanpaDetail = await query(`
    SELECT pl.nama_platform, COUNT(*) c
    FROM pesanan p JOIN platform pl ON pl.id_platform = p.id_platform
    LEFT JOIN detail_pesanan dp ON dp.id_pesanan = p.id_pesanan
    WHERE dp.id_pesanan IS NULL GROUP BY pl.nama_platform
  `);
  console.log('pesanan tanpa baris detail (retur penuh, total 0):', tanpaDetail);

  // ---- Verifikasi isi database terhadap file ekspor ----
  // Basis harga yang dipakai saat impor ditandai dengan jumlah pesanan yang
  // total_harga-nya sama persis dengan perhitungan dari file.
  console.log('\n===============================================================');
  console.log(' VERIFIKASI ISI: nilai pesanan di DB vs file ekspor');
  console.log('===============================================================');
  for (const file of FILES) {
    const pesananFile = isiFile.get(file.label);
    const dbPlatform = await query(`
      SELECT p.no_pesanan, p.total_harga FROM pesanan p
      JOIN platform pl ON pl.id_platform = p.id_platform
      WHERE pl.nama_platform = ? AND p.total_harga > 0
    `, [file.label]);
    const dbNilai = new Map(dbPlatform.map(r => [r.no_pesanan, Number(r.total_harga)]));
    const daftar = new Map(pesananFile.map(p => [p.no, p]));
    const basisList = file.profil === 'shopee'
      ? ['harga_awal', 'setelah_diskon']
      : ['harga_awal', 'setelah_diskon_penjual', 'setelah_semua_diskon'];
    console.log(`\n${file.label}: pesanan DB dengan total>0 = ${dbNilai.size}`);
    for (const basis of basisList) {
      let cocok = 0;
      let beda = 0;
      const contoh = [];
      for (const [no, p] of daftar) {
        const d = dbNilai.get(no);
        if (d === undefined) continue;
        const nilai = nilaiDenganBasis(p.items, basis);
        if (Math.abs(nilai - d) <= 1) cocok++;
        else {
          beda++;
          if (contoh.length < 3) contoh.push({ no, file: nilai, db: d });
        }
      }
      console.log(`   basis ${basis.padEnd(24)} cocok=${cocok} beda=${beda}`);
      if (contoh.length && cocok === 0) console.table(contoh);
    }
  }

  // ---- Titik potong data per platform ----
  // Data di database bisa berhenti pada suatu tanggal. Bagian ini memeriksa
  // apakah seluruh pesanan di file sebelum tanggal itu sudah ada di database.
  console.log('\n===============================================================');
  console.log(' TITIK POTONG DATA PER PLATFORM');
  console.log('===============================================================');
  for (const file of FILES) {
    const pesananFile = isiFile.get(file.label);
    const batas = await query(`
      SELECT MIN(p.tanggal_pesanan) mn, MAX(p.tanggal_pesanan) mx
      FROM pesanan p JOIN platform pl ON pl.id_platform = p.id_platform
      WHERE pl.nama_platform = ?
    `, [file.label]);
    const batasAkhir = batas[0].mx;
    let sebelum = 0;
    let sebelumTidakAda = 0;
    let sesudah = 0;
    let sesudahAda = 0;
    const contohTidakAda = [];
    for (const p of pesananFile) {
      const diDb = dbMap.has(p.no);
      if (p.tanggal <= batasAkhir) {
        sebelum++;
        if (!diDb) {
          sebelumTidakAda++;
          if (contohTidakAda.length < 5) contohTidakAda.push({ no: p.no, tanggal: p.tanggal, alasan: p.alasan, status: p.status });
        }
      } else {
        sesudah++;
        if (diDb) sesudahAda++;
      }
    }
    console.log(`\n${file.label}: rentang data DB ${batas[0].mn} s.d. ${batasAkhir}`);
    console.log(`   pesanan file sebelum batas  : ${sebelum} (tidak ada di DB: ${sebelumTidakAda})`);
    console.log(`   pesanan file sesudah batas : ${sesudah} (ada di DB: ${sesudahAda})`);
    if (contohTidakAda.length) console.table(contohTidakAda);
  }

  await closePool();
}

main().catch((e) => { console.error(e); process.exit(1); });
