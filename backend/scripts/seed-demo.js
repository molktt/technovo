/**
 * Seed Demo - Generate data sintetis untuk testing analisis
 * Hanya berjalan jika DB_NAME=technovo dan meminta konfirmasi
 */

import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import readline from 'readline';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Validasi environment
if (process.env.DB_NAME !== 'technovo') {
  console.error('❌ Script ini hanya berjalan untuk DB_NAME=technovo');
  console.error('   DB_NAME saat ini:', process.env.DB_NAME);
  process.exit(1);
}

// Konfigurasi
const DB_CONFIG = {
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  timezone: process.env.DB_TIMEZONE,
};

const JUMLAH_PELANGGAN = 300;
const JUMLAH_TRANSAKSI = 3000;
const JUMLAH_SESI_LIVE = 50;
const PERIODE_BULAN = 6;

// Seed data
const PLATFORM = [
  { id: 1, nama: 'Tokopedia', jenis: 'marketplace' },
  { id: 2, nama: 'Shopee', jenis: 'marketplace' },
  { id: 3, nama: 'TikTok Shop', jenis: 'keduanya' },
];

const KATEGORI = [
  { id: 1, nama: 'Laptop' },
  { id: 2, nama: 'Aksesoris Laptop' },
  { id: 3, nama: 'Tas Laptop' },
  { id: 4, nama: 'Mouse & Keyboard' },
];

const PRODUK = [
  // Laptop
  { id: 1, kode: 'LAP001', nama: 'Laptop ASUS VivoBook 15', kategori: 1, harga: 8500000 },
  { id: 2, kode: 'LAP002', nama: 'Laptop Acer Aspire 5', kategori: 1, harga: 9200000 },
  { id: 3, kode: 'LAP003', nama: 'Laptop Lenovo IdeaPad 3', kategori: 1, harga: 7800000 },
  { id: 4, kode: 'LAP004', nama: 'Laptop HP Pavilion 15', kategori: 1, harga: 10500000 },
  { id: 5, kode: 'LAP005', nama: 'MacBook Air M1', kategori: 1, harga: 15500000 },
  // Aksesoris
  { id: 6, kode: 'ACC001', nama: 'Charger Laptop Universal', kategori: 2, harga: 250000 },
  { id: 7, kode: 'ACC002', nama: 'Kabel HDMI 1.5m', kategori: 2, harga: 85000 },
  { id: 8, kode: 'ACC003', nama: 'Adapter USB-C Hub', kategori: 2, harga: 350000 },
  { id: 9, kode: 'ACC004', nama: 'cooling pad', kategori: 2, harga: 180000 },
  { id: 10, kode: 'ACC005', nama: 'Screen Protector', kategori: 2, harga: 75000 },
  // Tas
  { id: 11, kode: 'BAG001', nama: 'Tas Laptop 15.6 inch', kategori: 3, harga: 350000 },
  { id: 12, kode: 'BAG002', nama: 'Tas Laptop Sleeve', kategori: 3, harga: 150000 },
  { id: 13, kode: 'BAG003', nama: 'Backpack Laptop', kategori: 3, harga: 450000 },
  // Mouse & Keyboard
  { id: 14, kode: 'PER001', nama: 'Mouse Wireless Logitech', kategori: 4, harga: 280000 },
  { id: 15, kode: 'PER002', nama: 'Keyboard Mechanical RGB', kategori: 4, harga: 650000 },
  { id: 16, kode: 'PER003', nama: 'Mouse + Keyboard Combo', kategori: 4, harga: 380000 },
  { id: 17, kode: 'PER004', nama: 'Mouse Gaming', kategori: 4, harga: 450000 },
  { id: 18, kode: 'PER005', nama: 'Keyboard Gaming', kategori: 4, harga: 850000 },
];

// Pola beli bersama (produk yang sering dibeli bersamaan)
const BUNDLES = [
  [1, 11, 14],  // Laptop + Tas + Mouse
  [2, 11, 16],  // Laptop + Tas + Combo
  [3, 12, 14],  // Laptop + Sleeve + Mouse
  [4, 13, 15],  // Laptop + Backpack + Keyboard
  [5, 12, 6],   // MacBook + Sleeve + Charger
  [14, 15],     // Mouse + Keyboard terpisah
  [6, 7, 8],    // Charger + HDMI + Adapter
];

// Fungsi bantuan
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min, max) {
  return Math.random() * (max - min) + min;
}

function randomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle(arr) {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Generate nama Indonesia
const NAMA_DEPAN = ['Budi', 'Siti', 'Ahmad', 'Dewi', 'Joko', 'Rini', 'Bambang', 'Kartika', 'Hendra', 'Lina', 'Fajar', 'Nadia', 'Rizky', 'Anisa', 'Dian', 'Bagus', 'Putri', 'Wahyu', 'Sari', 'Agus'];
const NAMA_BELAKANG = ['Santoso', 'Wati', 'Pratama', 'Kusuma', 'Hidayat', 'Rahayu', 'Setiawan', 'Andini', 'Susanto', 'Utami', 'Saputra', 'Ningsih', 'Wijaya', 'Permata', 'Kurniawan', 'Safitri', 'Maulana', 'Oktaviani', 'Hakim', 'Nuraini'];
const KOTA = ['Jakarta', 'Bandung', 'Surabaya', 'Medan', 'Semarang', 'Makassar', 'Palembang', 'Tangerang', 'Depok', 'Bekasi', 'Bogor', 'Yogyakarta', 'Solo', 'Malang', 'Denpasar'];

function generateNama() {
  return `${pickRandom(NAMA_DEPAN)} ${pickRandom(NAMA_BELAKANG)}`;
}

function generateNoHP() {
  const prefixes = ['0812', '0813', '0821', '0822', '0852', '0853', '0877', '0878', '0895', '0896'];
  return `${pickRandom(prefixes)}${randomInt(10000000, 99999999)}`;
}

// Buat koneksi database
let connection;

async function connectDB() {
  connection = await mysql.createConnection(DB_CONFIG);
  console.log('✅ Terhubung ke database');
}

async function closeDB() {
  if (connection) await connection.end();
}

async function tanya(prompt) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise(resolve => {
    rl.question(prompt, answer => {
      rl.close();
      resolve(answer.toLowerCase());
    });
  });
}

async function hapusDataExisting() {
  console.log('🗑️  Menghapus data existing...');

  const tables = [
    'segmentasi_rfm',
    'aturan_asosiasi',
    'rekomendasi',
    'analisis_run',
    'detail_pesanan',
    'pesanan',
    'pelanggan',
    'laporan_live',
    'jadwal_live',
    'bonus_host',
    'notifikasi',
    'log_aktivitas',
    'riwayat_stok',
  ];

  // Disable foreign key temporarily
  await connection.execute('SET FOREIGN_KEY_CHECKS = 0');

  for (const table of tables) {
    try {
      await connection.execute(`DELETE FROM ${table}`);
      console.log(`   - ${table}: ✓`);
    } catch (err) {
      // Table might not exist or be empty
    }
  }

  await connection.execute('SET FOREIGN_KEY_CHECKS = 1');
  console.log('✅ Data existing dihapus\n');
}

async function seedPlatformKategoriProduk() {
  console.log('📦 Seed platform, kategori, dan produk...');

  // Platform
  for (const p of PLATFORM) {
    await connection.execute(
      'INSERT INTO platform (id_platform, nama_platform, jenis, status) VALUES (?, ?, ?, ?)',
      [p.id, p.nama, p.jenis, 'aktif']
    );
  }

  // Kategori
  for (const k of KATEGORI) {
    await connection.execute(
      'INSERT INTO kategori_produk (id_kategori, nama_kategori) VALUES (?, ?)',
      [k.id, k.nama]
    );
  }

  // Kondisi
  await connection.execute('INSERT INTO kondisi_produk (nama_kondisi) VALUES (?)', ['BARU']);
  const [kondisi] = await connection.query('SELECT LAST_INSERT_ID() as id');
  const idKondisi = kondisi[0].id;

  // Produk
  for (const p of PRODUK) {
    await connection.execute(
      `INSERT INTO produk (kode_sku, nama_produk, id_kategori, id_kondisi, harga_jual, stok, stok_minimum, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [p.kode, p.nama, p.kategori, idKondisi, p.harga, randomInt(20, 100), 5, 'aktif']
    );
  }

  console.log('   - Platform: 3');
  console.log('   - Kategori: 4');
  console.log('   - Produk: 18');
  console.log('✅ Seed selesai\n');
}

async function seedPelanggan() {
  console.log('👥 Generate data pelanggan...');

  const insertedIds = [];
  for (let i = 0; i < JUMLAH_PELANGGAN; i++) {
    const nama = generateNama();
    const noHP = generateNoHP();
    const email = `pelanggan${i + 1}@test.com`;
    const kota = pickRandom(KOTA);

    const [result] = await connection.execute(
      'INSERT INTO pelanggan (nama, no_hp, email, kota) VALUES (?, ?, ?, ?)',
      [nama, noHP, email, kota]
    );
    insertedIds.push(result.insertId);
  }

  console.log(`   - ${JUMLAH_PELANGGAN} pelanggan`);
  console.log('✅ Selesai\n');

  return insertedIds;
}

/**
 * Ambil id_user petugas aktif untuk mencatat pesanan.
 * Prioritas: admin_operasional, lalu leader, lalu user aktif mana pun.
 * Akun pengguna dibuat oleh scripts/seed-users.js, bukan oleh script ini.
 */
async function ambilUserPetugas() {
  const [rows] = await connection.query(
    `SELECT id_user FROM users
     WHERE status = 'aktif' AND role IN ('admin_operasional', 'leader')
     ORDER BY FIELD(role, 'admin_operasional', 'leader'), id_user
     LIMIT 1`
  );
  return rows.length > 0 ? rows[0].id_user : null;
}

/**
 * Ambil daftar host aktif untuk penjadwalan live.
 */
async function ambilHostAktif() {
  const [rows] = await connection.query(
    "SELECT id_user FROM users WHERE role = 'host' AND status = 'aktif' ORDER BY id_user"
  );
  return rows.map((r) => r.id_user);
}

async function seedTransaksi(pelangganIds) {
  console.log('🛒 Generate data transaksi...');

  // Petugas pencatat pesanan diambil dari akun yang sudah ada di tabel users
  const idPetugas = await ambilUserPetugas();
  if (!idPetugas) {
    throw new Error(
      'Tidak ada akun petugas (admin_operasional/leader) yang aktif. Jalankan npm run seed:users lebih dulu.'
    );
  }

  const endDate = new Date();
  const startDate = new Date(endDate);
  startDate.setMonth(startDate.getMonth() - PERIODE_BULAN);

  // Kategori pelanggan
  const loyal = pelangganIds.slice(0, 90);      // 30% - loyal
  const regular = pelangganIds.slice(90, 210);   // 40% - regular
  const occasional = pelangganIds.slice(210, 270); // 20% - occasional
  const once = pelangganIds.slice(270, 300);      // 10% - once

  // Distribusi transaksi berdasarkan segmentasi
  const segmentasi = [];
  for (const id of loyal) segmentasi.push({ id, minTrx: 8, maxTrx: 15, minNilai: 5000000, maxNilai: 20000000 });
  for (const id of regular) segmentasi.push({ id, minTrx: 3, maxTrx: 7, minNilai: 2000000, maxNilai: 8000000 });
  for (const id of occasional) segmentasi.push({ id, minTrx: 1, maxTrx: 2, minNilai: 1000000, maxNilai: 5000000 });
  for (const id of once) segmentasi.push({ id, minTrx: 1, maxTrx: 1, minNilai: 500000, maxNilai: 3000000 });

  // Acak segmentasi
  shuffle(segmentasi);

  let totalTransaksi = 0;
  let totalItem = 0;

  for (const seg of segmentasi) {
    const jumlahTrx = randomInt(seg.minTrx, seg.maxTrx);

    for (let t = 0; t < jumlahTrx; t++) {
      if (totalTransaksi >= JUMLAH_TRANSAKSI) break;

      const tanggal = randomDate(startDate, endDate);
      const platform = pickRandom(PLATFORM);

      // Pilih bundle atau produk random
      let items;
      if (Math.random() < 0.6) {
        // Pakai bundle pattern
        const bundle = pickRandom(BUNDLES);
        items = [...bundle];
        // Tambah item random kadang-kadang
        if (Math.random() < 0.3) {
          items.push(pickRandom(PRODUK).id);
        }
      } else {
        // Produk random
        const numItems = randomInt(1, 3);
        items = [];
        for (let i = 0; i < numItems; i++) {
          const prod = pickRandom(PRODUK);
          if (!items.includes(prod.id)) items.push(prod.id);
        }
      }

      // Hitung total
      let totalHarga = 0;
      const qtyItems = [];
      for (const idProd of items) {
        const prod = PRODUK.find(p => p.id === idProd);
        const qty = randomInt(1, 2);
        qtyItems.push({ id: idProd, qty });
        totalHarga += prod.harga * qty;
      }

      // Tambah sedikit variasi
      totalHarga = Math.round(totalHarga * randomFloat(0.9, 1.1));

      // Insert pesanan
      const noPesanan = `ORD-${tanggal.toISOString().slice(0, 10).replace(/-/g, '')}-${String(totalTransaksi + 1).padStart(6, '0')}`;

      const [pelanggan] = await connection.query(
        'SELECT id_pelanggan FROM pelanggan WHERE id_pelanggan = ?',
        [seg.id]
      );

      if (pelanggan.length === 0) continue;

      try {
        const [pesananResult] = await connection.execute(
          `INSERT INTO pesanan (no_pesanan, id_pelanggan, id_platform, id_user, tanggal_pesanan, total_item, total_harga, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'selesai')`,
          [noPesanan, seg.id, platform.id, idPetugas, tanggal, items.length, totalHarga]
        );
        const idPesanan = pesananResult.insertId;

        // Insert detail
        for (const item of qtyItems) {
          const prod = PRODUK.find(p => p.id === item.id);
          const subtotal = prod.harga * item.qty;
          await connection.execute(
            'INSERT INTO detail_pesanan (id_pesanan, id_produk, qty, harga_satuan, subtotal) VALUES (?, ?, ?, ?, ?)',
            [idPesanan, item.id, item.qty, prod.harga, subtotal]
          );
        }

        totalTransaksi++;
        totalItem += items.length;
      } catch (err) {
        // Skip duplicate
      }
    }

    if (totalTransaksi >= JUMLAH_TRANSAKSI) break;
  }

  // Tambah outlier transactions (5-10 transaksi dengan nilai sangat tinggi)
  console.log('   - Menambah outlier transactions...');
  for (let i = 0; i < 8; i++) {
    const tanggal = randomDate(startDate, endDate);
    const platform = pickRandom(PLATFORM);
    const pelangganId = pickRandom(pelangganIds);
    const noPesanan = `OUT-${tanggal.toISOString().slice(0, 10).replace(/-/g, '')}-${String(i + 1).padStart(4, '0')}`;
    const totalHarga = randomInt(50000000, 150000000);

    try {
      await connection.execute(
        `INSERT INTO pesanan (no_pesanan, id_pelanggan, id_platform, id_user, tanggal_pesanan, total_item, total_harga, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'selesai')`,
        [noPesanan, pelangganId, platform.id, idPetugas, tanggal, randomInt(3, 8), totalHarga]
      );
    } catch (err) {
      // Skip
    }
  }

  console.log(`   - ${totalTransaksi + 8} transaksi`);
  console.log(`   - ${totalItem} item`);
  console.log('✅ Selesai\n');
}

// Akun pengguna tidak dibuat oleh script ini.
// Gunakan `npm run seed:users` (kredensial dari scripts/users.local.json).

async function seedLiveShopping() {
  console.log('📺 Generate data live shopping...');

  const endDate = new Date();
  const startDate = new Date(endDate);
  startDate.setMonth(startDate.getMonth() - PERIODE_BULAN);

  // Ambil host aktif dari tabel users (akun dibuat oleh scripts/seed-users.js)
  const hostIds = await ambilHostAktif();
  if (hostIds.length === 0) {
    throw new Error(
      'Tidak ada host aktif di tabel users. Jalankan npm run seed:users lebih dulu.'
    );
  }

  // Ambil platform live
  const [platforms] = await connection.query("SELECT id_platform FROM platform WHERE jenis IN ('live', 'keduanya')");

  for (let i = 0; i < JUMLAH_SESI_LIVE; i++) {
    const hostId = pickRandom(hostIds);
    const platformId = pickRandom(platforms).id_platform;
    const tanggal = randomDate(startDate, endDate);

    // Jam kerja
    const jamMulai = `${String(randomInt(9, 20)).padStart(2, '0')}:${pickRandom(['00', '30'])}`;
    const jamSelesai = `${String(randomInt(parseInt(jamMulai.split(':')[0]) + 1, 23)).padStart(2, '0')}:${pickRandom(['00', '30'])}`;

    const judul = pickRandom([
      'Flash Sale Laptop',
      'Promo Spesial Akhir Bulan',
      'Live Shopping Gadget',
      'Tech Deals Live',
      'Diskon Laptop Gede-gedean',
      'Review + Promo Produk Baru',
      'Bundling Hemat',
    ]);

    // Insert jadwal
    const [jadwalResult] = await connection.execute(
      `INSERT INTO jadwal_live (id_host, id_platform, judul, tanggal, jam_mulai, jam_selesai, status)
       VALUES (?, ?, ?, ?, ?, ?, 'selesai')`,
      [hostId, platformId, judul, tanggal, jamMulai, jamSelesai]
    );
    const idJadwal = jadwalResult.insertId;

    // Generate metrics
    const views = randomInt(500, 2000);
    const likes = Math.round(views * randomFloat(0.1, 0.2));
    const comments = Math.round(views * randomFloat(0.02, 0.08));
    const shares = Math.round(views * randomFloat(0.005, 0.03));
    const produkTerjual = randomInt(5, 30);
    const totalPenjualan = randomInt(5000000, 30000000);

    await connection.execute(
      `INSERT INTO laporan_live (id_jadwal, views, likes, comments, shares, produk_terjual, total_penjualan)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [idJadwal, views, likes, comments, shares, produkTerjual, totalPenjualan]
    );
  }

  console.log(`   - ${JUMLAH_SESI_LIVE} sesi live`);
  console.log('✅ Selesai\n');
}

async function seedKonfigurasiBonus() {
  console.log('💰 Seed konfigurasi bonus...');

  await connection.execute(
    `INSERT INTO konfigurasi_bonus (nama_konfigurasi, tipe_bonus, nilai, min_penjualan, berlaku_mulai, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    ['Bonus 2% dari 10jt', 'persentase', 2, 10000000, new Date().toISOString().slice(0, 10), 'aktif']
  );

  await connection.execute(
    `INSERT INTO konfigurasi_bonus (nama_konfigurasi, tipe_bonus, nilai, min_penjualan, berlaku_mulai, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    ['Bonus 3% dari 50jt', 'persentase', 3, 50000000, new Date().toISOString().slice(0, 10), 'aktif']
  );

  await connection.execute(
    `INSERT INTO konfigurasi_bonus (nama_konfigurasi, tipe_bonus, nilai, min_penjualan, berlaku_mulai, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    ['Bonus 5% dari 100jt', 'persentase', 5, 100000000, new Date().toISOString().slice(0, 10), 'aktif']
  );

  console.log('   - 3 konfigurasi bonus');
  console.log('✅ Selesai\n');
}

async function showSummary() {
  console.log('📊 Ringkasan Data Demo:\n');

  const [pelanggan] = await connection.query('SELECT COUNT(*) as count FROM pelanggan');
  const [pesanan] = await connection.query('SELECT COUNT(*) as count FROM pesanan WHERE status != "dibatalkan"');
  const [produk] = await connection.query('SELECT COUNT(*) as count FROM produk');
  const [live] = await connection.query('SELECT COUNT(*) as count FROM jadwal_live');
  const [bonus] = await connection.query('SELECT COUNT(*) as count FROM konfigurasi_bonus');

  console.log('┌─────────────────────────────────────┐');
  console.log('│          DATA YANG DIBUAT            │');
  console.log('├─────────────────────────────────────┤');
  console.log(`│ Pelanggan      : ${String(pelanggan[0].count).padStart(15)} │`);
  console.log(`│ Pesanan        : ${String(pesanan[0].count).padStart(15)} │`);
  console.log(`│ Produk         : ${String(produk[0].count).padStart(15)} │`);
  console.log(`│ Live Sessions  : ${String(live[0].count).padStart(15)} │`);
  console.log(`│ Bonus Config   : ${String(bonus[0].count).padStart(15)} │`);
  console.log('└─────────────────────────────────────┘\n');
}

// Main
async function main() {
  console.log('╔══════════════════════════════════════════╗');
  console.log('║   SEED DEMO - Data untuk Testing        ║');
  console.log('║   Analisis RFM dan Apriori              ║');
  console.log('╚══════════════════════════════════════════╝\n');

  try {
    await connectDB();

    // Tanya konfirmasi
    console.log('⚠️  PERINGATAN: Script ini akan menghapus SEMUA data di database!\n');
    const konfirmasi1 = await tanya('Ketik "ya" untuk melanjutkan: ');

    if (konfirmasi1 !== 'ya') {
      console.log('❌ Dibatalkan oleh pengguna');
      await closeDB();
      process.exit(0);
    }

    const konfirmasi2 = await tanya('⚠️  Yakin? Ketik "ya semua" untuk konfirmasi: ');

    if (konfirmasi2 !== 'ya semua') {
      console.log('❌ Dibatalkan oleh pengguna');
      await closeDB();
      process.exit(0);
    }

    console.log('\n🚀 Memulai seed data...\n');

    await hapusDataExisting();
    await seedPlatformKategoriProduk();
    // Akun pengguna tidak disentuh: buat/kelola lewat `npm run seed:users`

    // Seed customers
    const pelangganIds = await seedPelanggan();

    // Seed transactions
    await seedTransaksi(pelangganIds);

    // Seed live shopping
    await seedLiveShopping();

    // Seed bonus config
    await seedKonfigurasiBonus();

    // Show summary
    await showSummary();

    console.log('✅ Seed demo selesai!\n');
    console.log('📝 Langkah selanjutnya:');
    console.log('   1. Login dengan akun leader yang sudah terdaftar di tabel users');
    console.log('   2. Jalankan POST /api/analisis/run');
    console.log('   3. Lihat hasil di /api/analisis/runs/:id');

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await closeDB();
  }
}

main();
