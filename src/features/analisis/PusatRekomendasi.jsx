import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Layers,
  Package,
  Radio,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import api from '@/api/client';
import { Badge, Button, Card, DataTable, EmptyState, ErrorState, Input, Modal, Pagination, Select, Skeleton, cn } from '@/components/ui';
import { queryKeys } from '@/lib/queryKeys';
import { rupiah, tanggalIndonesia } from '@/lib/format';

/**
 * Halaman Pusat Rekomendasi.
 *
 * Halaman ini selalu menampilkan hasil analisis terbaru. Analisis berjalan
 * otomatis di backend setiap kali impor data berhasil, sehingga pengguna
 * tidak perlu memilih level, run, atau menjalankan analisis secara manual.
 *
 * Rekomendasi dikelompokkan per sumber analisis lewat tab: Penjualan,
 * Produk, Pelanggan, dan Live. Setiap kartu memuat sumber analisis,
 * prioritas, judul, masalah singkat, angka pendukung, tombol Lihat Detail,
 * dan penanda sudah dijalankan.
 */

// Jumlah kartu per halaman
const PER_HALAMAN = 12;

// Tab beserta kategori rekomendasi yang dimuatnya
const TAB = [
  { kunci: 'semua', nama: 'Semua' },
  { kunci: 'penjualan', nama: 'Penjualan' },
  { kunci: 'produk', nama: 'Produk' },
  { kunci: 'pelanggan', nama: 'Pelanggan' },
  { kunci: 'live', nama: 'Live' },
];

const LABEL_PRIORITAS = { tinggi: 'Tinggi', sedang: 'Sedang', rendah: 'Rendah' };
const VARIAN_PRIORITAS = { tinggi: 'danger', sedang: 'warning', rendah: 'neutral' };

// Label sumber analisis mengikuti kategori rekomendasi
const LABEL_KATEGORI = {
  penjualan: 'Penjualan',
  produk: 'Produk',
  pelanggan: 'Pelanggan',
  live: 'Live',
};

// Ikon tiap kategori rekomendasi
const IKON_KATEGORI = {
  penjualan: BarChart3,
  produk: Package,
  pelanggan: Users,
  live: Radio,
};

// Nama analisis yang dipakai pada tiap jenis rekomendasi
const LABEL_ANALISIS = {
  cross_sell: 'Pola Pembelian (Apriori)',
  personalisasi: 'Pola Pembelian (Apriori)',
  tren_kategori: 'Analisis Penjualan',
  laptop_terlaris: 'Analisis Penjualan',
  stok_persediaan: 'Analisis Penjualan',
  targeting_segmen: 'Analisis RFM',
  repeat_laptop: 'Analisis RFM',
  waktu_platform: 'Analisis Live Streaming',
};

// Urutan prioritas dari paling tinggi
const URUTAN_PRIORITAS = { tinggi: 0, sedang: 1, rendah: 2 };

// Pilihan pengurutan
const OPSI_URUT = [
  { value: 'prioritas', label: 'Prioritas' },
  { value: 'judul', label: 'Judul' },
];

// Warna lencana sumber analisis
const WARNA_SUMBER = {
  apriori: 'bg-primary-light text-primary',
  produk: 'bg-blue-50 text-blue-700',
  stok: 'bg-orange-light text-orange',
  tren: 'bg-blue-50 text-blue-700',
  rfm: 'bg-primary-light text-primary',
  live: 'bg-green-light text-green',
};

const OPSI_PRIORITAS = [
  { value: 'tinggi', label: 'Prioritas tinggi' },
  { value: 'sedang', label: 'Prioritas sedang' },
  { value: 'rendah', label: 'Prioritas rendah' },
];

const OPSI_STATUS = [
  { value: 'belum', label: 'Belum dijalankan' },
  { value: 'sudah', label: 'Sudah dijalankan' },
];

const msg = (e) => e?.message || 'Terjadi kesalahan';

/**
 * Waktu pembaruan hasil analisis: "25 Des 2026, 00:41".
 *
 * Tanggal dan jam dibaca sebagai waktu lokal supaya tidak bergeser satu
 * hari pada zona waktu di belakang UTC.
 * @param {string} nilai - Waktu dari backend (YYYY-MM-DD HH:mm:ss)
 * @returns {string}
 */
function waktuIndonesia(nilai) {
  if (!nilai) return '-';
  const teks = String(nilai).trim();
  const cocok = teks.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!cocok) return '-';
  const [, tahun, bulan, tanggal, jam = '00', menit = '00'] = cocok;
  const labelTanggal = tanggalIndonesia(`${tahun}-${bulan}-${tanggal}`);
  return `${labelTanggal}, ${jam}:${menit}`;
}

/**
 * Kartu ringkasan: judul, angka, dan ikon berwarna.
 */
function KartuRingkasan({ judul, nilai, Icon, warna, catatan }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-sm text-gray-500">{judul}</p>
          <p className="text-2xl font-bold text-gray-800">{nilai}</p>
          {catatan && <p className="mt-1 text-xs text-gray-500">{catatan}</p>}
        </div>
        <div className={cn('rounded-md p-2', warna)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

/**
 * Tab dengan jumlah rekomendasi per kategori.
 */
function TabRekomendasi({ tabs, jumlah, aktif, onChange }) {
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-2 border-b border-border" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.kunci}
          type="button"
          role="tab"
          aria-selected={aktif === tab.kunci}
          onClick={() => onChange(tab.kunci)}
          className={cn(
            '-mb-px border-b-2 pb-2 text-sm font-medium transition-colors',
            aktif === tab.kunci
              ? 'border-primary text-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          )}
        >
          {tab.nama}
          <span className="ml-1.5 text-xs text-gray-400">{jumlah[tab.kunci] ?? 0}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Kartu rekomendasi: sumber analisis, prioritas, judul, masalah singkat,
 * angka pendukung, tombol Lihat Detail, dan penanda sudah dijalankan.
 *
 * Angka pendukung diambil apa adanya dari backend. Potensi pendapatan, effort,
 * dan persentase kenaikan tidak ditampilkan. Confidence hanya muncul pada
 * rekomendasi Apriori karena hanya kartu itu yang memakai nilai keyakinan.
 */
function KartuRekomendasi({ kartu, onDetail }) {
  const Icon = IKON_KATEGORI[kartu.kategori] || Layers;

  return (
    <article className="flex flex-col rounded-xl border border-border bg-surface p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            'rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide',
            WARNA_SUMBER[kartu.sumber_kode] || 'bg-gray-100 text-gray-700',
          )}
        >
          {LABEL_KATEGORI[kartu.kategori] || kartu.kategori}
        </span>
        <Badge variant={VARIAN_PRIORITAS[kartu.prioritas] || 'neutral'}>
          Prioritas {LABEL_PRIORITAS[kartu.prioritas] || kartu.prioritas}
        </Badge>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-gray-500">
        <Icon size={14} aria-hidden="true" />
        {LABEL_ANALISIS[kartu.jenis] || kartu.sumber}
      </p>

      <h3 className="mt-1.5 font-semibold text-gray-800">{kartu.judul}</h3>
      <p className="mt-1 text-sm text-gray-500">{kartu.masalah}</p>
      {kartu.aksi && (
        <p className="mt-2 text-sm text-gray-700">
          <span className="font-semibold">Tindakan:</span> {kartu.aksi}
        </p>
      )}

      {kartu.angka?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {kartu.angka.map((a) => (
            <span key={a.label} className="rounded-md border border-border bg-gray-50 px-2 py-1 text-xs text-gray-600">
              {a.label} <b className="font-semibold text-gray-800">{a.nilai}</b>
            </span>
          ))}
        </div>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <button
          type="button"
          onClick={() => onDetail(kartu)}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          Lihat Detail
          <ChevronRight size={15} aria-hidden="true" />
        </button>
        {kartu.sudah_dijalankan && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-green">
            <CheckCircle2 size={14} aria-hidden="true" />
            Sudah dijalankan
          </span>
        )}
      </div>
    </article>
  );
}

/**
 * Rincian personalisasi: daftar pola pembelian per segmen.
 */
function RincianAturan({ aturan }) {
  const kolom = [
    { key: 'beli', header: 'Beli' },
    { key: 'tawarkan', header: 'Tawarkan' },
    { key: 'jumlah_transaksi', header: 'Transaksi' },
    {
      key: 'keyakinan',
      header: 'Keyakinan',
      render: (r) => `${(Number(r.keyakinan || 0) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`,
    },
  ];

  return (
    <div>
      <h4 className="text-sm font-semibold text-gray-800">Pola Pembelian</h4>
      <div className="mt-2">
        <DataTable
          columns={kolom}
          data={aturan.map((a, i) => ({ ...a, id: `aturan-${i}` }))}
          emptyText="Belum ada pola pada segmen ini"
        />
      </div>
    </div>
  );
}

/**
 * Rincian peringkat laptop terlaris.
 */
function RincianPeringkat({ peringkat }) {
  return (
    <div>
      <h4 className="text-sm font-semibold text-gray-800">Peringkat</h4>
      <ul className="mt-2 space-y-2">
        {peringkat.map((p, i) => (
          <li key={`${p.nama}-${i}`} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
            <span className="font-medium text-gray-700">{p.nama}</span>
            <span className="text-gray-500">
              {p.unit} unit · {rupiah(p.omzet)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Dialog detail rekomendasi.
 */
function DialogDetail({ kartu, onClose, onTandai, memproses }) {
  const detail = kartu?.detail;

  return (
    <Modal open={Boolean(kartu)} onClose={onClose} title="Detail Rekomendasi" size="md">
      {kartu && (
        <div className="space-y-5">
          <div>
            <p className="text-xs text-gray-500">{kartu.sumber}</p>
            <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
              <h3 className="text-lg font-semibold text-gray-900">{kartu.judul}</h3>
              <Badge variant={VARIAN_PRIORITAS[kartu.prioritas] || 'neutral'}>
                {LABEL_PRIORITAS[kartu.prioritas] || kartu.prioritas}
              </Badge>
            </div>
            <p className="mt-2 text-sm text-gray-600">{kartu.masalah}</p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-gray-800">Tindakan yang Disarankan</h4>
            <p className="mt-1 text-sm text-gray-600">{kartu.aksi}</p>
          </div>

          {kartu.angka?.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-gray-800">Data Pendukung</h4>
              <dl className="mt-2 grid grid-cols-2 gap-3">
                {kartu.angka.map((a) => (
                  <div key={a.label} className="rounded-lg border border-border p-3">
                    <dt className="text-xs text-gray-500">{a.label}</dt>
                    <dd className="mt-1 text-sm font-semibold text-gray-800">{a.nilai}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {detail?.aturan?.length > 0 && <RincianAturan aturan={detail.aturan} />}
          {detail?.peringkat?.length > 0 && <RincianPeringkat peringkat={detail.peringkat} />}

          <div className="flex justify-end">
            <Button
              variant={kartu.sudah_dijalankan ? 'outline' : 'primary'}
              loading={memproses}
              onClick={() => onTandai(kartu)}
            >
              {kartu.sudah_dijalankan ? 'Batalkan Tanda' : 'Tandai Sudah Dijalankan'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function PusatRekomendasiPage() {
  const [tab, setTab] = useState('semua');
  const [cari, setCari] = useState('');
  const [prioritas, setPrioritas] = useState('');
  const [status, setStatus] = useState('');
  const [urut, setUrut] = useState('prioritas');
  const [halaman, setHalaman] = useState(1);
  const [terpilih, setTerpilih] = useState(null);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.analisisPusatRekomendasi({}),
    queryFn: async () => (await api.get('/analisis/pusat-rekomendasi')).data.data,
  });

  const mutation = useMutation({
    mutationFn: async (kartu) =>
      (await api.patch('/analisis/pusat-rekomendasi/status', {
        kunci: kartu.kunci,
        jenis: kartu.jenis,
        judul: kartu.judul,
        sudah_dijalankan: !kartu.sudah_dijalankan,
      })).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.analisisPusatRekomendasi({}) });
    },
  });

  const data = query.data || {};
  const semua = data.rekomendasi || [];
  const ringkasan = data.ringkasan || {};

  // Kartu yang detailnya sedang dibuka, diambil dari data terbaru supaya
  // penanda sudah dijalankan ikut berubah setelah status disimpan
  const kartuTerpilih = useMemo(
    () => semua.find((r) => r.kunci === terpilih) || null,
    [semua, terpilih],
  );

  // Jumlah rekomendasi per tab
  const jumlah = useMemo(() => {
    const hasil = { semua: semua.length };
    for (const t of TAB) {
      if (t.kunci !== 'semua') hasil[t.kunci] = semua.filter((r) => r.kategori === t.kunci).length;
    }
    return hasil;
  }, [semua]);

  // Jumlah sumber analisis yang menyumbang rekomendasi
  const jumlahSumber = useMemo(
    () => new Set(semua.map((r) => r.kategori).filter(Boolean)).size,
    [semua],
  );

  // Rekomendasi setelah tab, pencarian, dan filter diterapkan
  const terfilter = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    return semua.filter((r) => {
      if (tab !== 'semua' && r.kategori !== tab) return false;
      if (prioritas && r.prioritas !== prioritas) return false;
      if (status === 'sudah' && !r.sudah_dijalankan) return false;
      if (status === 'belum' && r.sudah_dijalankan) return false;
      if (kata) {
        const teks = `${r.judul} ${r.masalah} ${r.sumber} ${r.aksi || ''}`.toLowerCase();
        if (!teks.includes(kata)) return false;
      }
      return true;
    });
  }, [semua, tab, prioritas, status, cari]);

  // Pengurutan: berdasarkan prioritas atau judul
  const terurut = useMemo(() => {
    const salinan = [...terfilter];
    if (urut === 'judul') {
      return salinan.sort((a, b) => String(a.judul || '').localeCompare(String(b.judul || ''), 'id'));
    }
    return salinan.sort(
      (a, b) =>
        (URUTAN_PRIORITAS[a.prioritas] ?? 3) - (URUTAN_PRIORITAS[b.prioritas] ?? 3) ||
        String(a.judul || '').localeCompare(String(b.judul || ''), 'id'),
    );
  }, [terfilter, urut]);

  const totalHalaman = Math.max(1, Math.ceil(terurut.length / PER_HALAMAN));
  const halamanAman = Math.min(halaman, totalHalaman);
  const tampil = terurut.slice((halamanAman - 1) * PER_HALAMAN, halamanAman * PER_HALAMAN);

  const gantiFilter = (setter) => (e) => {
    setter(e.target.value);
    setHalaman(1);
  };

  const tandai = (kartu) => mutation.mutate(kartu);

  const periode = data.periode || {};
  const kosong = query.isSuccess && semua.length === 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900">Pusat Rekomendasi</h1>
          <p className="mt-1 text-sm text-gray-500">
            Rekomendasi tindakan berdasarkan analisis penjualan, produk, dan perilaku pelanggan.
          </p>
        </div>
        <div className="text-right text-xs text-gray-500">
          <p>
            <span className="font-medium text-gray-700">Terakhir diperbarui:</span>{' '}
            {waktuIndonesia(data.diperbarui)}
          </p>
          <p className="mt-1">
            <span className="font-medium text-gray-700">Periode data:</span>{' '}
            {tanggalIndonesia(periode.mulai)} – {tanggalIndonesia(periode.selesai)}
          </p>
        </div>
      </header>

      {query.isLoading ? (
        <Skeleton className="h-24" />
      ) : query.isError ? (
        query.error?.status === 404 ? (
          <EmptyState
            title="Belum ada hasil analisis"
            description="Analisis akan berjalan otomatis setelah data diimpor. Impor pesanan atau laporan live untuk memunculkan rekomendasi."
            action={
              <Button variant="outline" onClick={() => query.refetch()}>
                <RefreshCw size={15} aria-hidden="true" />
                Muat ulang
              </Button>
            }
          />
        ) : (
          <ErrorState message={msg(query.error)} onRetry={() => query.refetch()} />
        )
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <KartuRingkasan
              judul="Total Rekomendasi"
              nilai={ringkasan.total ?? semua.length}
              catatan={`Seluruh kategori · ${jumlahSumber} sumber analisis`}
              Icon={Layers}
              warna="bg-primary-light text-primary"
            />
            <KartuRingkasan
              judul="Prioritas Tinggi"
              nilai={ringkasan.prioritas_tinggi ?? 0}
              catatan="Perlu eksekusi segera"
              Icon={AlertTriangle}
              warna="bg-red-light text-red"
            />
            <KartuRingkasan
              judul="Sudah Dijalankan"
              nilai={ringkasan.sudah_dijalankan ?? 0}
              catatan="Rekomendasi yang sudah ditindaklanjuti"
              Icon={CheckCircle2}
              warna="bg-green-light text-green"
            />
          </div>

          <Card>
            <TabRekomendasi
              tabs={TAB}
              jumlah={jumlah}
              aktif={tab}
              onChange={(kunci) => {
                setTab(kunci);
                setHalaman(1);
              }}
            />

            <div className="mt-4 flex flex-wrap items-end gap-3">
              <Input
                aria-label="Cari rekomendasi"
                placeholder="Cari rekomendasi..."
                icon={Search}
                className="min-w-[220px] flex-1"
                value={cari}
                onChange={(e) => gantiFilter(setCari)(e)}
              />
              <Select
                aria-label="Filter prioritas"
                placeholder="Semua prioritas"
                options={OPSI_PRIORITAS}
                value={prioritas}
                onChange={gantiFilter(setPrioritas)}
                className="w-full sm:w-52"
              />
              <Select
                aria-label="Filter status"
                placeholder="Semua status"
                options={OPSI_STATUS}
                value={status}
                onChange={gantiFilter(setStatus)}
                className="w-full sm:w-52"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p className="text-sm text-gray-500">
                Menampilkan {terfilter.length} dari {semua.length} rekomendasi
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Select
                  aria-label="Urutkan rekomendasi"
                  placeholder="Urutkan"
                  options={OPSI_URUT}
                  value={urut}
                  onChange={(e) => {
                    setUrut(e.target.value || 'prioritas');
                    setHalaman(1);
                  }}
                  className="w-40"
                />
                <Pagination page={halamanAman} limit={PER_HALAMAN} total={terfilter.length} onPageChange={setHalaman} />
              </div>
            </div>

            {kosong ? (
              <EmptyState
                title="Belum ada rekomendasi"
                description="Belum ada temuan pada periode data terakhir. Impor data atau tunggu analisis berikutnya."
                action={
                  <Button variant="outline" onClick={() => query.refetch()}>
                    <RefreshCw size={15} aria-hidden="true" />
                    Muat ulang
                  </Button>
                }
              />
            ) : tampil.length === 0 ? (
              <EmptyState
                title="Tidak ada rekomendasi yang cocok"
                description="Ubah kata pencarian atau filter yang dipakai."
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setCari('');
                      setPrioritas('');
                      setStatus('');
                      setHalaman(1);
                    }}
                  >
                    Bersihkan filter
                  </Button>
                }
              />
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {tampil.map((kartu) => (
                  <KartuRekomendasi key={kartu.kunci} kartu={kartu} onDetail={(k) => setTerpilih(k.kunci)} />
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      <DialogDetail
        kartu={kartuTerpilih}
        memproses={mutation.isPending}
        onClose={() => setTerpilih(null)}
        onTandai={tandai}
      />
    </div>
  );
}

export default PusatRekomendasiPage;
