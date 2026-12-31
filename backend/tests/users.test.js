// Test validasi daftar akun untuk scripts/seed-users.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validasiDaftarAkun, samarEmail } from '../scripts/seed-users.js';

function daftarValid() {
  return [
    { nama: 'Sarif', email: 'sarif@technovo.id', password: 'rahasia123', role: 'leader' },
    { nama: 'Kiki', email: 'kiki@technovo.id', password: 'rahasia123', role: 'admin_operasional' },
    { nama: 'Nisa', email: 'nisa@technovo.id', password: 'rahasia123', role: 'host' },
    { nama: 'Zalla', email: 'zalla@technovo.id', password: 'rahasia123', role: 'host' },
    { nama: 'Fifi', email: 'fifi@technovo.id', password: 'rahasia123', role: 'host' },
    { nama: 'Desna', email: 'desna@technovo.id', password: 'rahasia123', role: 'host' },
    { nama: 'Sastia', email: 'sastia@technovo.id', password: 'rahasia123', role: 'host' },
    { nama: 'Aldo', email: 'aldo@technovo.id', password: 'rahasia123', role: 'host' },
    { nama: 'Riziq', email: 'riziq@technovo.id', password: 'rahasia123', role: 'host' },
  ];
}

test('daftar akun yang valid tidak menghasilkan error', () => {
  const errors = validasiDaftarAkun(daftarValid());
  assert.deepStrictEqual(errors, []);
});

test('daftar harus berisi tepat 9 akun', () => {
  const daftar = daftarValid().slice(0, 8);
  const errors = validasiDaftarAkun(daftar);
  assert.ok(errors.some((e) => e.includes('Jumlah akun harus 9')));
});

test('komposisi role harus 1 leader, 1 admin_operasional, 7 host', () => {
  const daftar = daftarValid();
  daftar[2] = { ...daftar[2], role: 'leader' };
  const errors = validasiDaftarAkun(daftar);
  assert.ok(errors.some((e) => e.includes('Komposisi role host harus 7')));
  assert.ok(errors.some((e) => e.includes('Komposisi role leader harus 1')));
});

test('role tidak dikenal ditolak', () => {
  const daftar = daftarValid();
  daftar[0] = { ...daftar[0], role: 'superadmin' };
  const errors = validasiDaftarAkun(daftar);
  assert.ok(errors.some((e) => e.includes('tidak dikenal')));
});

test('email ganda ditolak', () => {
  const daftar = daftarValid();
  daftar[1] = { ...daftar[1], email: 'sarif@technovo.id' };
  const errors = validasiDaftarAkun(daftar);
  assert.ok(errors.some((e) => e.includes('email ganda')));
});

test('nama ganda ditolak', () => {
  const daftar = daftarValid();
  daftar[1] = { ...daftar[1], nama: 'sARIF' };
  const errors = validasiDaftarAkun(daftar);
  assert.ok(errors.some((e) => e.includes('nama ganda')));
});

test('password kurang dari 8 karakter ditolak', () => {
  const daftar = daftarValid();
  daftar[0] = { ...daftar[0], password: 'pendek' };
  const errors = validasiDaftarAkun(daftar);
  assert.ok(errors.some((e) => e.includes('minimal 8 karakter')));
});

test('password placeholder ditolak', () => {
  const daftar = daftarValid();
  daftar[0] = { ...daftar[0], password: 'GANTI_DI_FILE_LOKAL' };
  const errors = validasiDaftarAkun(daftar);
  assert.ok(errors.some((e) => e.includes('placeholder')));
});

test('email tidak valid ditolak', () => {
  const daftar = daftarValid();
  daftar[0] = { ...daftar[0], email: 'bukan-email' };
  const errors = validasiDaftarAkun(daftar);
  assert.ok(errors.some((e) => e.includes('format email tidak valid')));
});

test('isi file bukan array ditolak', () => {
  const errors = validasiDaftarAkun({ nama: 'Sarif' });
  assert.ok(errors.some((e) => e.includes('array objek')));
});

test('email disamarkan saat dicetak', () => {
  assert.strictEqual(samarEmail('sarif@technovo.id'), 's***@technovo.id');
});
