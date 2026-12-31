import { importPesananDariBaris, tandaiPesananNonBonus, hubungkanPesananKeLaporanLive } from '../import.service.js';
import { bacaMarketplace } from './pratinjau.service.js';

export async function importaMarketplace(buffer, options = {}) {
  const preview = await bacaMarketplace(buffer, options);
  if (preview.peringatan_ambiguitas_tanggal && !['dmy', 'mdy'].includes(options.format_tanggal)) {
    throw new Error('Konfirmasi format tanggal TikTok terlebih dahulu (dmy atau mdy).');
  }
  const candidates = preview._orders;
  for (const order of preview._nonBonusOrders || []) await tandaiPesananNonBonus(order.no_pesanan);
  if (options.id_laporan_live) {
    for (const order of preview._alreadyExisting || []) {
      await hubungkanPesananKeLaporanLive(order.no_pesanan, options.id_laporan_live);
    }
  }
  const accepted = [];
  for (const order of candidates) for (const item of order.items) accepted.push({ no_pesanan: order.no_pesanan, tanggal_pesanan: item.tanggal_pesanan, nama_pelanggan: item.nama_pelanggan, nama_platform: item.nama_platform, kode_sku: item.kode_sku, qty: item.qty, no_hp: item.no_hp, kota: item.kota, harga_satuan: item.harga_satuan });
  const name = `Import ${preview.profil.label}`;
  const statusAwal = options.mode_kriteria === 'status' ? 'dikirim' : 'selesai';
  const result = await importPesananDariBaris(accepted, { idUser: options.idUser, potongStok: options.potong_stok === true, status_awal: statusAwal, namaFile: name, gunakanHargaProdukJikaKosong: false, id_laporan_live: options.id_laporan_live || null });
  const skipped = [...preview.baris_dilewati.pesanan];
  for (const sku of preview.sku_tidak_cocok) skipped.push({ no_pesanan: null, alasan: 'SKU tidak cocok', jumlah_baris: sku.jumlah_baris });
  for (const order of preview._alreadyExisting) skipped.push({ no_pesanan: order.no_pesanan, alasan: 'sudah ada', jumlah_baris: order.items.length });
  return { ...result, baris_dilewati: skipped, pesanan_sudah_ada: skipped.filter(x => x.alasan === 'sudah ada').length };
}
