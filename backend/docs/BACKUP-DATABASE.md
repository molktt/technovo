# Backup dan Pemulihan Database

Dokumen ini menjelaskan cara membuat backup database Technovo dan memulihkannya. Semua skrip berada di
`backend/scripts/` dan membaca kredensial dari `backend/.env` (isi `.env` tidak pernah dicetak).

## 1. Membuat backup

```bash
cd backend
node scripts/backup-db.mjs                     # nama file otomatis: technovo-YYYYMMDD-HHMMSS.sql
node scripts/backup-db.mjs technovo-2026-12-24 # nama file manual
```

Backup ditulis ke folder `backups/` di root proyek, berikut berkas `.sha256` untuk-checking integritas.
Isi dump: `DROP TABLE IF EXISTS` + `CREATE TABLE` (DDL asli dari `SHOW CREATE TABLE`) dan seluruh data
per tabel dalam bentuk `INSERT`. Tidak ada data yang diubah di database saat membuat backup.

Contoh keluaran:

```
Backup selesai.
  Berkas   : C:\Users\User\technovo\backups\technovo-pre-import-tiktok-2026-12-24.sql
  Ukuran   : 3.17 MB
  Tabel    : 21
  Baris    : 43581
  SHA-256  : 8b8a6dd71296f32dca2bead4b0e7d2a9faa8716291188b874a0b5df24e65933d
  Pemulihan: mysql -u <user> -p <database> < technovo-pre-import-tiktok-2026-12-24.sql
```

## 2. Memulihkan database

Pemulihan lewat skrip (tidak perlu klien `mysql` terpasang):

```bash
cd backend
# memulihkan ke database yang sama (menghapus isi tabel yang ada)
node scripts/restore-db.mjs technovo <nama-file-backup.sql>

# memulihkan ke database uji dulu, tanpa menyentuh database produksi
node scripts/restore-db.mjs technovo_restore_uji <nama-file-backup.sql>
```

Atau lewat klien MySQL:

```bash
mysql -u <user> -p <database> < backups/<nama-file-backup.sql>
```

**Catatan penting**: dump berisi `DROP TABLE IF EXISTS`, jadi seluruh tabel di database tujuan akan dihapus
lalu diisi ulang dari backup. Jangan pernah menjalankan pemulihan ke database yang lebih penting dari database
sumber tanpa memastikan backup-nya benar.

### Cara memverifikasi backup benar

Pulihkan backup ke database uji, lalu bandingkan jumlah baris tabel utama:

```bash
cd backend
node scripts/restore-db.mjs technovo_restore_uji <nama-file-backup.sql>
```

Lalu bandingkan dengan query:

```sql
SELECT 'pesanan' AS tabel, (SELECT COUNT(*) FROM technovo.pesanan) AS live,
       (SELECT COUNT(*) FROM technovo_restore_uji.pesanan) AS restore
UNION ALL
SELECT 'detail_pesanan', (SELECT COUNT(*) FROM technovo.detail_pesanan),
       (SELECT COUNT(*) FROM technovo_restore_uji.detail_pesanan)
UNION ALL
SELECT 'pelanggan', (SELECT COUNT(*) FROM technovo.pelanggan),
       (SELECT COUNT(*) FROM technovo_restore_uji.pelanggan)
UNION ALL
SELECT 'analisis_run', (SELECT COUNT(*) FROM technovo.analisis_run),
       (SELECT COUNT(*) FROM technovo_restore_uji.analisis_run);
```

Database uji `technovo_restore_uji` boleh dihapus setelah verifikasi selesai:

```sql
DROP DATABASE technovo_restore_uji;
```

## 3. Backup yang sudah diambil

| Berkas | Waktu | Isi | SHA-256 (awal) |
|--------|-------|-----|----------------|
| `backups/technovo-pre-import-tiktok-2026-12-24.sql` | 24 Des 2026 15:28 | 21 tabel, 43.581 baris (sebelum impor TikTok) | `8b8a6dd71296f32dca2bead4b0e7d2a9faa8716291188b874a0b5df24e65933d` |
| `backups/technovo-pre-import-shopee-2026-12-24.sql` | 24 Des 2026 16:17 | 21 tabel, 52.571 baris (setelah impor TikTok, sebelum impor Shopee) | `7e23e7e6d51ac6d951b992b334e793d92c8e613ded2792db16b441fb21aaf347` |

Berkas pertama dipakai untuk mengembalikan database ke keadaan sebelum impor 2.721 pesanan TikTok, berkas kedua
untuk mengembalikan database ke keadaan sebelum impor 12 pesanan retur sebagian Shopee. Keduanya sudah divalidasi
dengan pemulihan ke database uji dan perbandingan jumlah baris.

## 4. Jebakan yang perlu diperhatikan

- `backups/` ikut berubah status git. Berkas `.sql` berisi data pelanggan (nama, kota) sehingga tidak boleh
  masuk ke repositori publik. Periksa `.gitignore` sebelum melakukan commit.
- `mysqldump` bawaan MySQL tidak dipakai karena tidak tersedia di mesin ini; dump dibuat langsung dari
  `mysql2`, hasilnya setara untuk keperluan pemulihan (DDL + seluruh data, tanpa stored procedure).
- Backup bersifat snapshot logis: tidak memuat variabel, trigger, dan hak akses pengguna.
