// Pemetaan jenis produk untuk analisis Apriori pada level jenis.
//
// Level "produk" memakai SKU sebagai item, level "jenis" memakai kelompok
// jenis produk sehingga semua varian laptop menjadi satu item "Laptop"
// dan aksesoris memakai jenisnya masing-masing.
//
// Sumber data: master produk Teknovo (Daftar_Produk_Harga_Pas.xlsx, kolom
// "Grup Produk"). Daftar di bawah disimpan sebagai konstanta supaya analisis
// tidak bergantung pada berkas master yang ada di luar repositori.
//
// Fungsi di berkas ini murni (tanpa akses database) agar bisa diuji.

// Nama jenis untuk seluruh varian laptop
export const JENIS_LAPTOP = 'Laptop';

// Level analisis Apriori yang tersedia
export const DAFTAR_LEVEL = ['produk', 'jenis'];

// Kelompok jenis produk per SKU.
// Key = jenis produk, value = daftar kode_sku produk dengan jenis tersebut.
const KELOMPOK_JENIS = {
  Laptop: [
    'PRD-001', 'PRD-002', 'PRD-003', 'PRD-004', 'PRD-005', 'PRD-006', 'PRD-007',
    'PRD-008', 'PRD-009', 'PRD-010', 'PRD-011', 'PRD-012', 'PRD-013', 'PRD-014',
    'PRD-018', 'PRD-019', 'PRD-020', 'PRD-021', 'PRD-022', 'PRD-023', 'PRD-024',
    'PRD-025', 'PRD-026', 'PRD-027', 'PRD-028', 'PRD-029', 'PRD-030', 'PRD-031',
    'PRD-032', 'PRD-033', 'PRD-034', 'PRD-036', 'PRD-037', 'PRD-038', 'PRD-039',
    'PRD-040', 'PRD-041', 'PRD-042', 'PRD-043', 'PRD-044', 'PRD-045', 'PRD-046',
    'PRD-047', 'PRD-048', 'PRD-049', 'PRD-050', 'PRD-051', 'PRD-052', 'PRD-053',
    'PRD-054', 'PRD-055', 'PRD-056', 'PRD-057', 'PRD-058', 'PRD-059', 'PRD-060',
  ],
  Chromebook: ['PRD-015', 'PRD-016', 'PRD-017', 'PRD-035'],
  'Mouse Kabel': ['PRD-061', 'PRD-062'],
  'Mouse Wireless': ['PRD-063', 'PRD-064'],
  'Mouse Bluetooth': ['PRD-065', 'PRD-066'],
  'Case Laptop': ['PRD-067', 'PRD-068'],
  'Sticker Keyboard': ['PRD-069', 'PRD-070'],
  'Tas Laptop Sling Bag': ['PRD-071', 'PRD-072'],
  'Tas Ransel': ['PRD-073', 'PRD-074'],
  RAM: ['PRD-075', 'PRD-076'],
  SSD: ['PRD-077', 'PRD-078'],
  HDD: ['PRD-079', 'PRD-080'],
  'Kabel Adaptor': ['PRD-081', 'PRD-082'],
  'WiFi Dongle': ['PRD-083', 'PRD-084'],
  Headphone: ['PRD-085', 'PRD-086'],
  Earphone: ['PRD-087', 'PRD-088'],
  'Keyboard Kabel Biasa': ['PRD-089', 'PRD-090'],
  'Keyboard Kabel RGB': ['PRD-091', 'PRD-092'],
  'Keyboard Wireless': ['PRD-093', 'PRD-094'],
  'Keyboard Bluetooth': ['PRD-095', 'PRD-096'],
  Printer: ['PRD-097', 'PRD-098'],
  'Speaker Kabel': ['PRD-099', 'PRD-100'],
  'HDD Eksternal': ['PRD-101', 'PRD-102'],
  'SSD Eksternal': ['PRD-103', 'PRD-104'],
  Flashdisk: ['PRD-105', 'PRD-106'],
  'Cooling Pad': ['PRD-107', 'PRD-108'],
  'Screen Protector': ['PRD-109', 'PRD-110'],
  'Keyboard Cover': ['PRD-111', 'PRD-112'],
  'Sticker Laptop': ['PRD-113', 'PRD-114'],
  'Mouse Pad': ['PRD-115', 'PRD-116'],
};

// Peta SKU -> jenis produk
const PETA_SKU_JENIS = new Map();
for (const [jenis, daftarSku] of Object.entries(KELOMPOK_JENIS)) {
  for (const sku of daftarSku) PETA_SKU_JENIS.set(sku, jenis);
}

// Aturan cadangan untuk produk yang belum ada di master.
// Dipakai hanya bila kode_sku tidak ditemukan di tabel di atas.
// Urutan penting: aturan khusus aksesoris diperiksa lebih dulu,
// aturan laptop diletakkan paling akhir karena banyak nama aksesoris
// mengandung kata "Laptop" atau nama model laptop.
const ATURAN_CADANGAN = [
  [/chromebook/i, 'Chromebook'],
  [/mouse\s*pad/i, 'Mouse Pad'],
  [/mouse\s*wireless/i, 'Mouse Wireless'],
  [/mouse\s*bluetooth/i, 'Mouse Bluetooth'],
  [/keyboard\s*cover/i, 'Keyboard Cover'],
  [/sticker\s*keyboard/i, 'Sticker Keyboard'],
  [/sticker/i, 'Sticker Laptop'],
  [/screen\s*protector/i, 'Screen Protector'],
  [/case\s*laptop/i, 'Case Laptop'],
  [/sling/i, 'Tas Laptop Sling Bag'],
  [/backpack|ransel/i, 'Tas Ransel'],
  [/adaptor|charger/i, 'Kabel Adaptor'],
  [/dongle|wi\s*fi|tl-?wn|w311/i, 'WiFi Dongle'],
  [/headphone/i, 'Headphone'],
  [/earphone|c100si/i, 'Earphone'],
  [/ddr|\bram\b/i, 'RAM'],
  [/ssd|nvme/i, 'SSD'],
  [/hdd|hard\s*disk/i, 'HDD'],
  [/flashdisk|usb|datatraveler|cruzer/i, 'Flashdisk'],
  [/cooling/i, 'Cooling Pad'],
  [/printer|epson|canon/i, 'Printer'],
  [/speaker/i, 'Speaker Kabel'],
  [/keyboard|\bkb\d/i, 'Keyboard Kabel Biasa'],
  [/mouse/i, 'Mouse Kabel'],
  [/macbook|thinkpad|lifebook|latitude|elitebook|probook|vivobook|aspire|satellite|portege|versapro|\bx13\b|laptop/i, JENIS_LAPTOP],
];

/**
 * Normalisasi kode SKU agar pencocokan tidak sensitif spasi dan huruf besar
 * @param {string} kodeSku
 * @returns {string}
 */
export function normalisasiSku(kodeSku) {
  return String(kodeSku ?? '').trim().replace(/\s+/g, '').toUpperCase();
}

/**
 * Ambil jenis produk dari kode SKU
 * @param {string} kodeSku
 * @returns {string|null} Nama jenis atau null bila tidak ditemukan
 */
export function jenisProduk(kodeSku) {
  const sku = normalisasiSku(kodeSku);
  if (!sku) return null;
  return PETA_SKU_JENIS.get(sku) || null;
}

/**
 * Ambil jenis produk dari nama produk (aturan cadangan)
 * @param {string} namaProduk
 * @returns {string|null} Nama jenis atau null bila tidak dikenali
 */
export function jenisDariNama(namaProduk) {
  const nama = String(namaProduk ?? '').trim();
  if (!nama) return null;
  for (const [pola, jenis] of ATURAN_CADANGAN) {
    if (pola.test(nama)) return jenis;
  }
  return null;
}

/**
 * Ambil jenis produk dari kode SKU, dengan nama produk sebagai cadangan
 * @param {string} kodeSku
 * @param {string} namaProduk
 * @returns {string|null} Nama jenis atau null bila tidak dikenali
 */
export function jenisProdukLengkap(kodeSku, namaProduk) {
  return jenisProduk(kodeSku) || jenisDariNama(namaProduk);
}

/**
 * Daftar jenis produk yang dipakai dalam master
 * @returns {string[]}
 */
export function daftarJenis() {
  return Object.keys(KELOMPOK_JENIS);
}

/**
 * Bangun peta id produk ke jenis produk
 * @param {Array<{id_produk: number, kode_sku: string, nama_produk: string}>} daftarProduk
 * @returns {Map<number, string>}
 */
export function petaJenisProduk(daftarProduk) {
  const peta = new Map();
  for (const p of daftarProduk || []) {
    const jenis = jenisProdukLengkap(p.kode_sku, p.nama_produk);
    if (jenis) peta.set(Number(p.id_produk), jenis);
  }
  return peta;
}

/**
 * Ubah item transaksi pada level produk menjadi level jenis
 * @param {Object[]} transaksi - Array transaksi {id_pesanan, items}
 * @param {Map<number, string>} petaJenis - Peta id_produk ke jenis
 * @returns {Object[]} Transaksi dengan item berupa nama jenis
 */
export function keLevelJenis(transaksi, petaJenis) {
  const hasil = [];
  for (const t of transaksi || []) {
    const items = [...new Set(
      (t.items || [])
        .map(id => petaJenis.get(Number(id)))
        .filter(Boolean),
    )];
    if (items.length === 0) continue;
    hasil.push({ ...t, id_pesanan: t.id_pesanan, items });
  }
  return hasil;
}

export default {
  JENIS_LAPTOP,
  DAFTAR_LEVEL,
  normalisasiSku,
  jenisProduk,
  jenisDariNama,
  jenisProdukLengkap,
  daftarJenis,
  petaJenisProduk,
  keLevelJenis,
};
