// Zod schemas untuk riwayat stok
import { z } from 'zod';

export const ubahStokSchema = z.object({
  id_produk: z.number().int().positive('ID produk tidak valid'),
  tipe: z.enum(['masuk', 'keluar', 'penyesuaian'], {
    errorMap: () => ({ message: 'Tipe harus masuk, keluar, atau penyesuaian' }),
  }),
  jumlah: z.number().int().positive('Jumlah harus positif'),
  keterangan: z.string().max(500).optional(),
});

export default { ubahStokSchema };
