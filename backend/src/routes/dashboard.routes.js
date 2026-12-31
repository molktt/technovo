// Routes dashboard - ringkasan statistik untuk setiap role
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { query, queryOne } from '../config/db.js';
import {
  trenBulanan,
  perbandinganMingguan,
  produkTerlaris,
  performaLive,
  getRingkasanStatistik,
} from '../services/statistik.service.js';
import { getRingkasanBonus } from '../services/bonus.service.js';
import { getSesiBelumDilaporkan } from '../services/laporanLive.service.js';
import { getNotifikasiUser } from '../services/notifikasi.service.js';
import { z } from 'zod';

const router = Router();

const querySchema = z.object({
  hari: z.coerce.number().int().positive().optional(),
  dari: z.string().optional(),
  sampai: z.string().optional(),
});

/**
 * Parse rentang tanggal dari parameter
 * @param {Object} query - Query parameters
 * @returns {Object} { dari, sampai }
 */
function parseRentangTanggal(query) {
  const { hari, dari, sampai } = query;

  if (hari) {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - hari + 1);
    return {
      dari: start.toISOString().slice(0, 10),
      sampai: end.toISOString().slice(0, 10),
    };
  }

  return { dari, sampai };
}

/**
 * GET /api/dashboard/leader
 * Dashboard untuk leader
 */
router.get('/leader', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const valid = querySchema.safeParse(req.query);
  if (!valid.success) {
    return res.status(400).json({ message: 'Validasi gagal' });
  }

  const { dari, sampai } = parseRentangTanggal(valid.data);

  // Ringkasan statistik
  const ringkasan = await getRingkasanStatistik({ dari, sampai });

  // Grafik 7 bulan (selalu 7 bulan terakhir, terpisah dari filter periode)
  const grafik7Bulan = await trenBulanan(7);

  // 5 produk terlaris
  const produkLaris = await produkTerlaris({ dari, sampai, limit: 5, includeLive: true });

  // Performa live
  const perfLive = await performaLive({ dari, sampai });

  // 5 notifikasi terbaru
  const notifikasi = await getNotifikasiUser(req.user.id_user, { page: 1, limit: 5 });
  const notifikasiMeta = notifikasi.meta;
  const notifikasiData = notifikasi.data;

  res.json({
    data: {
      ringkasan: {
        total_penjualan: ringkasan.marketplace.total_penjualan + ringkasan.live.total_penjualan,
        marketplace: ringkasan.marketplace,
        live: ringkasan.live,
        estimasi_bonus: ringkasan.estimasi_bonus,
      },
      grafik_7_bulan: grafik7Bulan,
      produk_terlaris: produkLaris,
      performa_live: {
        views: perfLive.per_platform.reduce((sum, p) => sum + Number(p.total_views || 0), 0),
        likes: perfLive.per_platform.reduce((sum, p) => sum + Number(p.total_likes || 0), 0),
        comments: perfLive.per_platform.reduce((sum, p) => sum + Number(p.total_comments || 0), 0),
        shares: perfLive.per_platform.reduce((sum, p) => sum + Number(p.total_shares || 0), 0),
        sesi_terbaik: perfLive.slot_terbaik[0] || null,
        detail: perfLive,
      },
      penjualan_per_platform: perfLive.per_platform,
      penjualan_per_jam: perfLive.per_jam,
      notifikasi_terbaru: notifikasiData,
    },
    meta: {
      notifikasi_belum_dibaca: notifikasiMeta.belum_dibaca,
    },
  });
}));

/**
 * GET /api/dashboard/admin
 * Dashboard untuk admin
 */
router.get('/admin', authenticate, authorize('admin_operasional'), asyncHandler(async (req, res) => {
  const valid = querySchema.safeParse(req.query);
  if (!valid.success) {
    return res.status(400).json({ message: 'Validasi gagal' });
  }

  const { dari, sampai } = parseRentangTanggal(valid.data);

  // Marketplace stats
  let mpConditions = ['status != ?'];
  const mpParams = ['dibatalkan'];

  if (dari) {
    mpConditions.push('DATE(tanggal_pesanan) >= ?');
    mpParams.push(dari);
  }
  if (sampai) {
    mpConditions.push('DATE(tanggal_pesanan) <= ?');
    mpParams.push(sampai);
  }

  const [mpResult] = await query(`
    SELECT COALESCE(SUM(total_harga), 0) as total_penjualan,
           COUNT(*) as jumlah_pesanan
    FROM pesanan
    WHERE ${mpConditions.join(' AND ')}
  `, mpParams);

  // Pesanan per status
  const statusConditions = ['1=1'];
  const statusParams = [];
  if (dari) { statusConditions.push('DATE(tanggal_pesanan) >= ?'); statusParams.push(dari); }
  if (sampai) { statusConditions.push('DATE(tanggal_pesanan) <= ?'); statusParams.push(sampai); }
  const pesananPerStatus = await query(`
    SELECT status, COUNT(*) as jumlah
    FROM pesanan
    WHERE ${statusConditions.join(' AND ')}
    GROUP BY status
  `, statusParams);

  // Ringkasan stok
  const [stokHabis] = await query('SELECT COUNT(*) as count FROM produk WHERE stok = 0 AND status = ?', ['aktif']);
  const [stokMenipis] = await query(
    'SELECT COUNT(*) as count FROM produk WHERE stok > 0 AND stok <= stok_minimum AND status = ?',
    ['aktif']
  );
  const [totalProduk] = await query('SELECT COUNT(*) as count FROM produk WHERE status = ?', ['aktif']);

  // Produk terlaris
  const produkLaris = await produkTerlaris({ dari, sampai, limit: 5 });

  // Grafik marketplace (perbandingan mingguan)
  const grafikMarketplace = await perbandinganMingguan();

  // Notifikasi
  const notifikasi = await getNotifikasiUser(req.user.id_user, { page: 1, limit: 5 });
  const notifikasiMeta = notifikasi.meta;
  const notifikasiData = notifikasi.data;

  res.json({
    data: {
      marketplace: {
        total_penjualan: Number(mpResult.total_penjualan),
        jumlah_pesanan: Number(mpResult.jumlah_pesanan),
      },
      pesanan_per_status: pesananPerStatus.reduce((acc, p) => {
        acc[p.status] = Number(p.jumlah);
        return acc;
      }, {}),
      stok: {
        total_produk: Number(totalProduk.count),
        habis: Number(stokHabis.count),
        menipis: Number(stokMenipis.count),
      },
      produk_terlaris: produkLaris,
      grafik_marketplace: grafikMarketplace,
      notifikasi_terbaru: notifikasiData,
    },
    meta: {
      notifikasi_belum_dibaca: notifikasiMeta.belum_dibaca,
    },
  });
}));

/**
 * GET /api/dashboard/host
 * Dashboard untuk host
 */
router.get('/host', authenticate, authorize('host'), asyncHandler(async (req, res) => {
  const valid = querySchema.safeParse(req.query);
  if (!valid.success) {
    return res.status(400).json({ message: 'Validasi gagal' });
  }

  const { dari, sampai } = parseRentangTanggal(valid.data);

  // Stats live untuk host ini
  let liveConditions = ['1=1'];
  const liveParams = [req.user.id_user];

  if (dari) {
    liveConditions.push('j.tanggal >= ?');
    liveParams.push(dari);
  }
  if (sampai) {
    liveConditions.push('j.tanggal <= ?');
    liveParams.push(sampai);
  }

  const [liveResult] = await query(`
    SELECT COALESCE(SUM(l.total_penjualan), 0) as total_penjualan,
           COUNT(*) as jumlah_sesi,
           COALESCE(SUM(l.produk_terjual), 0) as produk_terjual,
           COALESCE(SUM(l.views), 0) as views,
           COALESCE(SUM(l.likes), 0) as likes,
           COALESCE(SUM(l.comments), 0) as comments,
           COALESCE(SUM(l.shares), 0) as shares
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    WHERE j.id_host = ? ${dari ? 'AND j.tanggal >= ?' : ''} ${sampai ? 'AND j.tanggal <= ?' : ''}
  `, liveParams);

  // Bonus host ini
  const bulanIni = new Date().toISOString().slice(0, 7);
  const bonusBulanIni = await getRingkasanBonus({ id_host: req.user.id_user, periode: bulanIni });
  const bonusPeriode = await getRingkasanBonus({ id_host: req.user.id_user });

  // 3 jadwal berikutnya
  const jadwalMendatang = await query(`
    SELECT j.id_jadwal, j.judul, j.tanggal, j.jam_mulai, j.jam_selesai,
           p.nama_platform, j.status
    FROM jadwal_live j
    JOIN platform p ON j.id_platform = p.id_platform
    WHERE j.id_host = ? AND j.tanggal >= CURDATE() AND j.status IN ('terjadwal', 'berlangsung')
    ORDER BY j.tanggal ASC, j.jam_mulai ASC
    LIMIT 3
  `, [req.user.id_user]);

  // Sesi yang belum dilaporkan
  const sesiBelumDilaporkan = await getSesiBelumDilaporkan(req.user.id_user);

  // Grafik live (perbandingan mingguan)
  const grafikLive = await perbandinganMingguan({ hostId: req.user.id_user });

  // Notifikasi
  const notifikasi = await getNotifikasiUser(req.user.id_user, { page: 1, limit: 5 });
  const notifikasiMeta = notifikasi.meta;
  const notifikasiData = notifikasi.data;

  res.json({
    data: {
      live: {
        total_penjualan: Number(liveResult.total_penjualan),
        produk_terjual: Number(liveResult.produk_terjual),
        jumlah_sesi: Number(liveResult.jumlah_sesi),
        views: Number(liveResult.views),
        likes: Number(liveResult.likes),
        comments: Number(liveResult.comments),
        shares: Number(liveResult.shares),
      },
      bonus: {
        bulan_ini: {
          total: bonusBulanIni.grand_total,
          jumlah: bonusBulanIni.jumlah_bonus,
        },
        semua_periode: {
          total: bonusPeriode.grand_total,
          jumlah: bonusPeriode.jumlah_bonus,
        },
      },
      jadwal_mendatang: jadwalMendatang,
      sesi_belum_dilaporkan: sesiBelumDilaporkan,
      grafik_live: grafikLive,
      notifikasi_terbaru: notifikasiData,
    },
    meta: {
      notifikasi_belum_dibaca: notifikasiMeta.belum_dibaca,
    },
  });
}));

export default router;
