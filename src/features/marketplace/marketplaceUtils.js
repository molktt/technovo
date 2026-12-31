export const ORDER_STATUSES = ['baru', 'diproses', 'dikirim', 'selesai', 'dibatalkan'];
export const STATUS_TRANSITIONS = {
  baru: ['diproses', 'dibatalkan'],
  diproses: ['dikirim', 'dibatalkan'],
  dikirim: ['selesai', 'dibatalkan'],
  selesai: [],
  dibatalkan: [],
};

export function availableOrderTransitions(status, transitions = STATUS_TRANSITIONS) {
  return transitions[status] || [];
}

export function calculateOrderTotal(items = []) {
  return items.reduce((total, item) => total + Math.max(0, Number(item.qty) || 0) * Math.max(0, Number(item.harga_satuan) || 0), 0);
}

export function aggregateStockUnits(pages = []) {
  return pages.flatMap((page) => page?.data || []).reduce((sum, product) => sum + (Number(product.stok) || 0), 0);
}

export function mapOrderPayload(order) {
  return {
    id_pelanggan: Number(order.id_pelanggan),
    id_platform: Number(order.id_platform),
    tanggal_pesanan: order.tanggal_pesanan,
    items: (order.items || []).map((item) => ({
      id_produk: Number(item.id_produk),
      qty: Number(item.qty),
      ...(item.harga_satuan !== '' && item.harga_satuan != null ? { harga_satuan: Number(item.harga_satuan) } : {}),
    })),
  };
}
