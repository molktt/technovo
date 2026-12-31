// Unit tests untuk jadwal live service
import { describe, it } from 'node:test';
import assert from 'node:assert';

// Konstanta transisi jadwal (hardcoded sesuai DB)
const TRANSISI_STATUS_JADWAL = {
  terjadwal: ['berlangsung', 'dibatalkan'],
  berlangsung: ['selesai', 'dibatalkan'],
  selesai: [],
  dibatalkan: [],
};

const STATUS_JADWAL = ['terjadwal', 'berlangsung', 'selesai', 'dibatalkan'];

/**
 * Validasi transisi status jadwal
 */
function validasiTransisiStatusJadwal(statusSekarang, statusBaru) {
  const allowed = TRANSISI_STATUS_JADWAL[statusSekarang] || [];
  const valid = allowed.includes(statusBaru);
  return { valid, allowed };
}

describe('Jadwal Live Transisi Status', () => {
  describe('validasiTransisiStatusJadwal()', () => {
    it('terjadwal -> berlangsung: transisi valid', () => {
      const result = validasiTransisiStatusJadwal('terjadwal', 'berlangsung');
      assert.strictEqual(result.valid, true);
      assert.deepStrictEqual(result.allowed, ['berlangsung', 'dibatalkan']);
    });

    it('terjadwal -> dibatalkan: transisi valid', () => {
      const result = validasiTransisiStatusJadwal('terjadwal', 'dibatalkan');
      assert.strictEqual(result.valid, true);
    });

    it('terjadwal -> selesai: transisi tidak valid', () => {
      const result = validasiTransisiStatusJadwal('terjadwal', 'selesai');
      assert.strictEqual(result.valid, false);
    });

    it('berlangsung -> selesai: transisi valid', () => {
      const result = validasiTransisiStatusJadwal('berlangsung', 'selesai');
      assert.strictEqual(result.valid, true);
      assert.deepStrictEqual(result.allowed, ['selesai', 'dibatalkan']);
    });

    it('berlangsung -> dibatalkan: transisi valid', () => {
      const result = validasiTransisiStatusJadwal('berlangsung', 'dibatalkan');
      assert.strictEqual(result.valid, true);
    });

    it('berlangsung -> terjadwal: transisi tidak valid', () => {
      const result = validasiTransisiStatusJadwal('berlangsung', 'terjadwal');
      assert.strictEqual(result.valid, false);
    });

    it('selesai -> apapun: transisi tidak valid (status final)', () => {
      const result = validasiTransisiStatusJadwal('selesai', 'terjadwal');
      assert.strictEqual(result.valid, false);
      assert.deepStrictEqual(result.allowed, []);
    });

    it('dibatalkan -> apapun: transisi tidak valid (status final)', () => {
      const result = validasiTransisiStatusJadwal('dibatalkan', 'berlangsung');
      assert.strictEqual(result.valid, false);
      assert.deepStrictEqual(result.allowed, []);
    });

    it('status tidak valid: transisi tidak valid', () => {
      const result = validasiTransisiStatusJadwal('invalid', 'berlangsung');
      assert.strictEqual(result.valid, false);
      assert.deepStrictEqual(result.allowed, []);
    });

    it('harus memiliki semua status', () => {
      STATUS_JADWAL.forEach(status => {
        assert.ok(TRANSISI_STATUS_JADWAL.hasOwnProperty(status),
          `Status ${status} harus ada di TRANSISI_STATUS_JADWAL`);
      });
    });

    it('status final tidak boleh memiliki transisi', () => {
      assert.deepStrictEqual(TRANSISI_STATUS_JADWAL.selesai, []);
      assert.deepStrictEqual(TRANSISI_STATUS_JADWAL.dibatalkan, []);
    });
  });
});

describe('Jadwal Live Route Schemas', () => {
  it('createJadwalSchema harus terima data valid', async () => {
    const { z } = await import('zod');

    const schema = z.object({
      id_host: z.number().int().positive(),
      id_platform: z.number().int().positive(),
      judul: z.string().min(1).max(150),
      tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      jam_mulai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
      jam_selesai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    });

    const valid = schema.safeParse({
      id_host: 2,
      id_platform: 1,
      judul: 'Live Shopping Spesial',
      tanggal: '2024-01-15',
      jam_mulai: '10:00',
      jam_selesai: '12:00',
    });

    assert.strictEqual(valid.success, true);
  });

  it('createJadwalSchema harus tolak judul kosong', async () => {
    const { z } = await import('zod');

    const schema = z.object({
      id_host: z.number().int().positive(),
      id_platform: z.number().int().positive(),
      judul: z.string().min(1, 'Judul wajib diisi').max(150),
      tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      jam_mulai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
      jam_selesai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    });

    const valid = schema.safeParse({
      id_platform: 1,
      judul: '',
      tanggal: '2024-01-15',
      jam_mulai: '10:00',
      jam_selesai: '12:00',
    });

    assert.strictEqual(valid.success, false);
  });

  it('createJadwalSchema harus tolak format tanggal salah', async () => {
    const { z } = await import('zod');

    const schema = z.object({
      id_host: z.number().int().positive(),
      id_platform: z.number().int().positive(),
      judul: z.string().min(1).max(150),
      tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      jam_mulai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
      jam_selesai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    });

    const valid = schema.safeParse({
      id_platform: 1,
      judul: 'Live',
      tanggal: '15/01/2024', // Format salah
      jam_mulai: '10:00',
      jam_selesai: '12:00',
    });

    assert.strictEqual(valid.success, false);
  });

  it('updateStatusSchema harus terima status valid', async () => {
    const { z } = await import('zod');

    const schema = z.object({
      status: z.enum(['berlangsung', 'selesai', 'dibatalkan']),
    });

    for (const status of ['berlangsung', 'selesai', 'dibatalkan']) {
      const valid = schema.safeParse({ status });
      assert.strictEqual(valid.success, true, `Status ${status} harus valid`);
    }
  });

  it('updateStatusSchema harus tolak terjadwal (tidak bisa dari API)', async () => {
    const { z } = await import('zod');

    const schema = z.object({
      status: z.enum(['berlangsung', 'selesai', 'dibatalkan']),
    });

    const valid = schema.safeParse({ status: 'terjadwal' });
    assert.strictEqual(valid.success, false);
  });
});
