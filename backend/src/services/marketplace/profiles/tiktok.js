import { parseAngka, parseMarketplaceDate } from '../normalize.js';

export const tiktokHeaders = ['Order ID','Order Status','Order Substatus','Cancelation/Return Type','Normal or Pre-order','SKU ID','Seller SKU','Product Name','Variation','Quantity','Sku Quantity of return','SKU Unit Original Price','SKU Subtotal Before Discount','SKU Platform Discount','SKU Seller Discount','SKU Subtotal After Discount','Shipping Fee After Discount','Original Shipping Fee','Shipping Fee Seller Discount','Shipping Fee Platform Discount','Distance Shipping Fee','Distance Fee','Order Refund Amount','Payment platform discount','Buyer Service Fee','Handling Fee','Shipping Insurance','Item Insurance','Order Amount','Created Time','Paid Time','RTS Time','Shipped Time','Delivered Time','Cancelled Time','Cancel By','Cancel Reason','Fulfillment Type','Warehouse Name','Tracking ID','Delivery Option','Shipping Provider Name','Buyer Message','Buyer Username','Recipient','Phone #','Zipcode','Country','Province','Regency and City','Districts','Villages','Detail Address','Additional address information','Payment Method','Weight(kg)','Product Category','Package ID','Purchase Channel','Seller Note','Checked Status','Checked Marked by','Tokopedia Invoice Number','Order Channel','Creator Handle'];
const allowed = ['Order ID','Order Status','Cancelation/Return Type','Seller SKU','Product Name','Variation','Quantity','Sku Quantity of return','SKU Unit Original Price','SKU Subtotal Before Discount','SKU Seller Discount','SKU Subtotal After Discount','Created Time','Delivered Time','Cancelled Time','Buyer Username','Phone #','Regency and City','Tokopedia Invoice Number'];

export function isValidTiktokOrderId(value, cell) {
  const raw = String(value ?? '').trim();
  if (typeof value === 'number' || /e[+-]?\d/i.test(raw)) throw new Error('Order ID TikTok terbaca sebagai angka atau notasi ilmiah. Unduh ulang file asli dan jangan membukanya/menyimpannya melalui Excel.');
  if (/^\d+$/.test(raw) && raw.length < 15) throw new Error('Order ID TikTok memiliki kurang dari 15 digit. Unduh ulang file asli tanpa menyimpannya melalui Excel.');
  return /^\d{15,}$/.test(raw);
}

export function parseTiktokRow(r, opts = {}) {
  const quantity = parseAngka(r['Quantity']) || 0;
  const returned = parseAngka(r['Sku Quantity of return']) || 0;
  const qty = quantity - returned;
  const base = opts.basis_harga || 'harga_awal';
  let price = parseAngka(r['SKU Unit Original Price']);
  if (base === 'setelah_diskon_penjual') price = quantity ? Math.round(((parseAngka(r['SKU Subtotal Before Discount']) || 0) - (parseAngka(r['SKU Seller Discount']) || 0)) / quantity) : null;
  if (base === 'setelah_semua_diskon') price = quantity ? Math.round((parseAngka(r['SKU Subtotal After Discount']) || 0) / quantity) : null;
  return { no_pesanan: String(r['Order ID']).trim(), tanggal_pesanan: parseMarketplaceDate(r['Created Time'], opts.format_tanggal || 'dmy'), nama_pelanggan: String(r['Buyer Username'] || '').trim(), nama_platform: opts.pisahkan_tokopedia && r['Tokopedia Invoice Number'] ? 'Tokopedia' : 'TikTok Shop', kode_sku: String(r['Seller SKU'] ?? '').trim(), qty, harga_satuan: price, no_hp: opts.gunakan_no_hp ? r['Phone #'] : null, kota: r['Regency and City'] || null, status_marketplace: r['Order Status'], jenis_retur: r['Cancelation/Return Type'] || (returned > 0 ? 'Retur' : null), waktu_selesai: r['Delivered Time'], waktu_batal: r['Cancelled Time'] };
}

export default { id: 'tiktok', label: 'TikTok Shop', platform: 'TikTok Shop', sheet: 'OrderSKUList', headerRow: 1, headers: allowed, parseRow: parseTiktokRow };
