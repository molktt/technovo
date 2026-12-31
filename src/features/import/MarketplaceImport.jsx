import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Download, FileSpreadsheet, RefreshCw, ShieldCheck, UploadCloud } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '@/api/client';
import { toast } from 'sonner';
import { getMarketplaceImportProfiles, previewMarketplaceImport, submitMarketplaceImport } from '@/api/import';
import { Badge, Button, Card, CardHeader, DataTable, EmptyState, ErrorState, Skeleton, StatCard } from '@/components/ui';
import { queryKeys } from '@/lib/queryKeys';
import { rupiah, tanggalIndonesia } from '@/lib/format';
import { downloadFile } from '@/lib/download';
import { formatFileSize, validateImportFile } from './uploadUtils';
import { canImportMarketplace, mapMarketplaceImportError, marketplaceImportFormData, toggleSelectedStatus } from './marketplaceImportUtils';

const STEP_LABELS = ['File', 'Pratinjau', 'Opsi'];
const PRICE_LABELS = {
  harga_awal: 'Harga awal',
  setelah_diskon: 'Setelah diskon',
  setelah_diskon_penjual: 'Setelah diskon penjual',
  setelah_semua_diskon: 'Setelah semua diskon',
};
const PRICE_HELP = {
  harga_awal: 'Harga satuan sebelum potongan harga.',
  setelah_diskon: 'Harga satuan setelah diskon; Shopee memakai Harga Setelah Diskon.',
  setelah_diskon_penjual: 'Subtotal sebelum diskon dikurangi diskon penjual, dibagi jumlah awal.',
  setelah_semua_diskon: 'Subtotal setelah diskon dibagi jumlah awal.',
};
const errorMessage = error => error?.message || 'Terjadi kesalahan. Coba lagi.';

function OptionLabel({ title, description, children }) {
  return <div className="space-y-1.5"><div className="text-sm font-medium text-gray-800">{title}</div>{children}<p className="text-xs text-gray-500">{description}</p></div>;
}

function ProgressSteps({ active, onChange }) {
  return <div className="flex flex-wrap gap-2" aria-label="Tahap import marketplace">
    {STEP_LABELS.map((label, index) => <button key={label} type="button" onClick={() => index < 2 || active >= 1 ? onChange(index) : null} disabled={index > 0 && active < 1} className={`rounded-full px-3 py-1.5 text-sm font-medium ${active === index ? 'bg-primary text-white' : index < active ? 'bg-primary-light text-primary' : 'bg-gray-100 text-gray-500'} disabled:cursor-not-allowed disabled:opacity-50`} aria-current={active === index ? 'step' : undefined}>{index + 1}. {label}</button>)}
  </div>;
}

export default function MarketplaceImport({ onShowHistory }) {
  const fileInput = useRef(null);
  const skuInput = useRef(null);
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState('');
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [skuMapFile, setSkuMapFile] = useState(null);
  const [skuMapError, setSkuMapError] = useState('');
  const [preview, setPreview] = useState(null);
  const [previewSignature, setPreviewSignature] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [result, setResult] = useState(null);
  const [resultError, setResultError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [options, setOptions] = useState({
    mode_kriteria: 'selesai', status_diimpor: [], basis_harga: '', potong_stok: false,
    gunakan_no_hp: false, pisahkan_tokopedia: false, format_tanggal: '', id_laporan_live: '',
  });

  const profilesQuery = useQuery({ queryKey: queryKeys.marketplaceImportProfiles, queryFn: getMarketplaceImportProfiles });
  const liveReportsQuery = useQuery({
    queryKey: ['laporan-live', 'completed-for-marketplace-import'],
    queryFn: async () => (await api.get('/laporan-live', { params: { status: 'selesai', page: 1, limit: 100 } })).data?.data || [],
  });
  const selectedProfile = profilesQuery.data?.find(item => item.id === profile);
  const previewMutation = useMutation({
    mutationFn: ({ selectedProfileId, selectedFile, selectedMap, currentOptions }) => previewMarketplaceImport(marketplaceImportFormData({
      file: selectedFile, profile: selectedProfileId, options: currentOptions, skuMapFile: selectedMap,
    })),
    onSuccess: (data, variables) => {
      setPreview(data);
      setPreviewSignature(signatureFor(variables.selectedProfileId, variables.selectedFile, variables.selectedMap, variables.currentOptions));
      setPreviewError('');
      setResult(null);
      setResultError('');
      setConfirmed(false);
      setStep(1);
    },
    onError: error => setPreviewError(errorMessage(error)),
  });
  const importMutation = useMutation({
    mutationFn: () => submitMarketplaceImport(marketplaceImportFormData({ file, profile, options, skuMapFile })),
    onSuccess: response => {
      setResult(response?.data || {});
      setResultError('');
      setConfirmed(false);
      queryClient.invalidateQueries({ queryKey: ['import-riwayat'] });
      queryClient.invalidateQueries({ queryKey: ['pesanan'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Import marketplace selesai');
    },
    onError: error => {
      const mapped = mapMarketplaceImportError(error);
      if (mapped.kind === 'result') {
        setResult(mapped.result || {});
        setResultError(mapped.message === 'Terjadi kesalahan' ? 'Import selesai dengan beberapa baris yang gagal.' : mapped.message);
      } else setResultError(mapped.message);
      if (mapped.kind === 'conflict') setResult(null);
    },
  });

  const currentSignature = signatureFor(profile, file, skuMapFile, options);
  const previewStale = Boolean(preview && previewSignature !== currentSignature);
  const busy = previewMutation.isPending || importMutation.isPending;
  const canSubmit = canImportMarketplace({ preview, confirmed, pending: busy, stale: previewStale, formatTanggal: options.format_tanggal });
  const statusOptions = preview?.distribusi_status || [];
  const basisHargaOptions = selectedProfile?.opsi?.basis_harga || [];
  const skippedReasons = Object.entries(preview?.baris_dilewati?.alasan || {});
  const sampleColumns = useMemo(() => [
    { key: 'no_pesanan', header: 'No. pesanan' },
    { key: 'username', header: 'Username (disamarkan)' },
    { key: 'tanggal_pesanan', header: 'Tanggal', render: row => tanggalIndonesia(row.tanggal_pesanan) },
    { key: 'nama_platform', header: 'Platform' },
    { key: 'jumlah_item', header: 'Baris item' },
  ], []);
  const errorColumns = useMemo(() => [
    { key: 'baris', header: 'Baris', render: row => row.baris ?? '—' },
    { key: 'pesan', header: 'Pesan', render: row => row.pesan || row.error || row.message || '—' },
  ], []);

  function updateOption(key, value) {
    setOptions(previous => ({ ...previous, [key]: value }));
  }

  function pickFile(next) {
    const validation = validateImportFile(next);
    setFileError(validation);
    setPreviewError('');
    setPreview(null);
    setPreviewSignature('');
    setResult(null);
    setConfirmed(false);
    if (!validation) setFile(next);
    else setFile(null);
  }

  function startPreview() {
    if (!profile || !file || previewMutation.isPending) return;
    let current = options;
    if (!current.basis_harga) {
      current = { ...current, basis_harga: profile === 'tiktok' ? 'harga_awal' : 'harga_awal' };
      setOptions(current);
    }
    previewMutation.mutate({ selectedProfileId: profile, selectedFile: file, selectedMap: skuMapFile, currentOptions: current });
  }

  function chooseProfile(next) {
    setProfile(next);
    setPreview(null);
    setPreviewSignature('');
    setResult(null);
    setConfirmed(false);
    setOptions(previous => ({ ...previous, basis_harga: '', status_diimpor: [], format_tanggal: '', pisahkan_tokopedia: false }));
  }

  function selectSkuMap(next) {
    const validation = validateImportFile(next);
    setSkuMapError(validation);
    if (!validation) setSkuMapFile(next);
    else setSkuMapFile(null);
  }

  const importedErrors = result?.errors || [];
  const skippedRows = result?.baris_dilewati || [];
  const skippedCount = skippedRows.filter(item => item.alasan !== 'sudah ada').reduce((total, item) => total + Number(item.jumlah_baris || 0), 0);

  return <div className="space-y-6">
    <Card>
      <CardHeader title="Import dari Marketplace" subtitle="Unggah ekspor Seller Center, tinjau hasilnya, lalu pilih opsi import." />
      <ProgressSteps active={step} onChange={setStep} />
    </Card>

    {step === 0 && <Card>
      <CardHeader title="1. Pilih platform dan file" subtitle="Gunakan berkas ekspor asli dari marketplace." />
      {profilesQuery.isLoading ? <div className="space-y-3"><Skeleton className="h-12"/><Skeleton className="h-12"/></div>
        : profilesQuery.isError ? <ErrorState message={errorMessage(profilesQuery.error)} onRetry={() => profilesQuery.refetch()} />
          : !profilesQuery.data?.length ? <EmptyState title="Profil marketplace belum tersedia" description="Coba muat ulang daftar profil." action={<Button variant="outline" onClick={() => profilesQuery.refetch()}>Muat ulang</Button>} />
            : <>
              <fieldset className="grid gap-3 sm:grid-cols-2">
                <legend className="mb-2 text-sm font-medium text-gray-700">Platform ekspor</legend>
                {profilesQuery.data.map(item => <label key={item.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 ${profile === item.id ? 'border-primary bg-primary-light' : 'border-border hover:border-primary'}`}>
                  <input type="radio" name="marketplace-profile" value={item.id} checked={profile === item.id} onChange={() => chooseProfile(item.id)} className="mt-1 accent-primary" />
                  <span><span className="block font-semibold text-gray-800">{item.id === 'tiktok' ? 'TikTok Shop / Tokopedia' : 'Shopee'}</span><span className="text-sm text-gray-500">{item.id === 'tiktok' ? 'Ekspor Seller Center' : 'Ekspor pesanan Shopee'}</span></span>
                </label>)}
              </fieldset>
              <div className="mt-4 rounded-lg border border-yellow-200 bg-yellow-light p-3 text-sm text-gray-700"><AlertTriangle size={16} className="mr-2 inline text-yellow" />Unduh langsung dari Seller Center dan jangan simpan ulang di Excel.</div>
              <input ref={fileInput} className="hidden" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={event => pickFile(event.target.files?.[0])} />
              <button type="button" onClick={() => fileInput.current?.click()} className="mt-4 flex w-full cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-border p-7 text-center transition hover:border-primary hover:bg-primary-light/30">
                <UploadCloud size={28} className="text-primary" />
                <span className="mt-2 font-medium">Seret file ke sini atau pilih file .xlsx</span>
                <span className="text-xs text-gray-500">Ukuran maksimal 5 MB</span>
              </button>
              {file && <div className="mt-3 flex items-center gap-3 rounded-lg bg-gray-50 p-3"><FileSpreadsheet size={20} className="text-green"/><span className="min-w-0 flex-1 truncate text-sm">{file.name}</span><span className="text-xs text-gray-500">{formatFileSize(file.size)}</span></div>}
              {fileError && <p role="alert" className="mt-2 text-sm text-red">{fileError}</p>}
              {previewError && <p role="alert" className="mt-2 text-sm text-red">{previewError}</p>}
              <div className="mt-5 flex justify-end"><Button disabled={!profile || !file || Boolean(fileError)} loading={previewMutation.isPending} onClick={startPreview}><RefreshCw size={16}/>Buat pratinjau</Button></div>
            </>}
    </Card>}

    {step === 1 && <div className="space-y-4">
      {previewMutation.isPending ? <Card><CardHeader title="Membuat pratinjau" subtitle="File sedang diperiksa tanpa menyimpan pesanan."/><Skeleton className="h-36"/></Card>
        : previewError ? <Card><ErrorState message={previewError} onRetry={startPreview}/></Card>
          : !preview ? <Card><EmptyState title="Pratinjau belum tersedia" description="Pilih file dan buat pratinjau terlebih dahulu." action={<Button onClick={() => setStep(0)}>Pilih file</Button>} /></Card>
            : <>
              <Card>
                <CardHeader title={`Pratinjau ${selectedProfile?.label || ''}`} subtitle={`Sheet: ${preview.sheet || '—'} · ${preview.pemetaan_kolom?.length || 0} kolom dikenali`} />
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <StatCard title="Baris mentah" value={preview.jumlah_baris_mentah ?? 0}/>
                  <StatCard title="Pesanan lolos" value={preview.jumlah_pesanan_lolos ?? 0}/>
                  <StatCard title="Sudah ada" value={preview.pesanan_sudah_ada ?? 0}/>
                  <StatCard title="Baris dilewati" value={Object.values(preview.baris_dilewati?.alasan || {}).reduce((sum, count) => sum + Number(count || 0), 0)}/>
                </div>
                <div className="mt-4 rounded-lg bg-gray-50 p-3 text-sm">
                  <p className="font-medium text-gray-800">Rentang tanggal</p>
                  <p className="text-gray-600">{preview.rentang_tanggal ? `${tanggalIndonesia(preview.rentang_tanggal.dari)} – ${tanggalIndonesia(preview.rentang_tanggal.sampai)}` : 'Tidak ada tanggal pesanan yang terbaca.'}</p>
                </div>
                {skippedReasons.length > 0 && <div className="mt-4 rounded-lg border border-border p-4"><h3 className="mb-2 text-sm font-semibold">Baris dilewati</h3><ul className="space-y-1 text-sm text-gray-600">{skippedReasons.map(([reason, count]) => <li key={reason} className="flex justify-between gap-4"><span>{reason}</span><b>{count}</b></li>)}</ul></div>}
                {preview.baris_dilewati?.jumlah_baris_nondata > 0 && <p className="mt-2 text-sm text-gray-500">Baris nondata/deskripsi dilewati: {preview.baris_dilewati.jumlah_baris_nondata}</p>}
                {preview.distribusi_status?.length > 0 && <div className="mt-5"><h3 className="mb-2 text-sm font-semibold text-gray-800">Distribusi status</h3><div className="flex flex-wrap gap-2">{preview.distribusi_status.map(item => <Badge key={item.status} variant="neutral">{item.status}: {item.jumlah_baris}</Badge>)}</div></div>}
                {!preview.distribusi_status?.length && <p className="mt-4 text-sm text-gray-500">Tidak ada status pesanan untuk ditampilkan.</p>}
              </Card>

              <Card padding={false}><div className="p-5 pb-0"><CardHeader title="Contoh baris" subtitle="Username pada contoh sudah disamarkan."/></div><DataTable columns={sampleColumns} data={(preview.contoh || []).slice(0, 5).map((row, index) => ({ ...row, id: row.no_pesanan || index }))} emptyText="Belum ada contoh pesanan yang lolos." /></Card>

              {preview.platform_belum_ada?.length > 0 && <div role="alert" className="rounded-lg border border-yellow-300 bg-yellow-light p-4 text-sm text-gray-700"><AlertTriangle size={17} className="mr-2 inline text-yellow"/>Platform berikut belum ada di master: <b>{preview.platform_belum_ada.join(', ')}</b>. Tambahkan platform sebelum melakukan import.</div>}
              {preview.peringatan_ambiguitas_tanggal && <Card className="border-yellow-300 bg-yellow-light"><CardHeader title="Format tanggal perlu dikonfirmasi" subtitle={preview.peringatan_ambiguitas_tanggal.pesan || 'Tanggal dapat dibaca sebagai hari/bulan atau bulan/hari.'}/><fieldset className="flex flex-wrap gap-4 text-sm"><legend className="mb-2 font-medium">Pilih format tanggal</legend><label className="flex items-center gap-2"><input type="radio" name="format-tanggal" checked={options.format_tanggal === 'dmy'} onChange={() => updateOption('format_tanggal', 'dmy')} className="accent-primary"/>Hari/Bulan/Tahun</label><label className="flex items-center gap-2"><input type="radio" name="format-tanggal" checked={options.format_tanggal === 'mdy'} onChange={() => updateOption('format_tanggal', 'mdy')} className="accent-primary"/>Bulan/Hari/Tahun</label></fieldset><p className="mt-2 text-xs text-gray-600">Setelah memilih, perbarui pratinjau untuk memastikan tanggal dan ringkasan dihitung dengan format tersebut.</p></Card>}

              {preview.sku_tidak_cocok?.length > 0 && <SkuMismatchCard rows={preview.sku_tidak_cocok} inputRef={skuInput} mapFile={skuMapFile} mapError={skuMapError} onPick={() => skuInput.current?.click()} onSelect={selectSkuMap}/>}

              {previewStale && <div role="status" className="rounded-lg border border-yellow-300 bg-yellow-light p-3 text-sm text-gray-700">Pilihan berubah sejak pratinjau dibuat. Perbarui pratinjau sebelum melanjutkan.</div>}
              {previewError && <p role="alert" className="text-sm text-red">{previewError}</p>}
              <div className="flex flex-wrap justify-between gap-3"><Button variant="outline" onClick={() => setStep(0)}><ArrowLeft size={16}/>Ganti file</Button><div className="flex flex-wrap gap-2"><Button variant="outline" loading={previewMutation.isPending} onClick={startPreview}><RefreshCw size={16}/>Perbarui pratinjau</Button><Button disabled={previewStale || !preview.jumlah_pesanan_lolos} onClick={() => setStep(2)}>Atur opsi<ArrowRight size={16}/></Button></div></div>
            </>}
    </div>}

    {step === 2 && <div className="space-y-4">
      {!preview ? <Card><EmptyState title="Pratinjau belum tersedia" description="Buat pratinjau sebelum mengatur import." action={<Button onClick={() => setStep(0)}>Pilih file</Button>} /></Card> : <>
        <Card>
          <CardHeader title="3. Opsi import" subtitle="Opsi yang mengubah hasil harus diikuti pratinjau ulang." />
          <div className="grid gap-5 md:grid-cols-2">
            <OptionLabel title="Kriteria pesanan" description="Pesanan retur atau batal dilewati; kriteria Selesai hanya memasukkan pesanan yang sudah diterima.">
              <select value={options.mode_kriteria} onChange={event => updateOption('mode_kriteria', event.target.value)} className="w-full rounded-md border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"><option value="selesai">Selesai</option><option value="status">Berdasarkan status</option></select>
            </OptionLabel>
            <OptionLabel title="Basis harga" description={PRICE_HELP[options.basis_harga] || 'Pilih harga per item yang akan disimpan.'}>
              <select value={options.basis_harga} onChange={event => updateOption('basis_harga', event.target.value)} className="w-full rounded-md border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none">{basisHargaOptions.map(value => <option key={value} value={value}>{PRICE_LABELS[value] || value}</option>)}</select>
            </OptionLabel>
          </div>
          <div className="mt-5">
            <label htmlFor="marketplace-live-session" className="mb-1.5 block text-sm font-medium text-gray-800">Sesi live terkait (opsional)</label>
            <select id="marketplace-live-session" value={options.id_laporan_live} onChange={event => updateOption('id_laporan_live', event.target.value)} className="w-full rounded-md border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none">
              <option value="">Tidak dikaitkan ke sesi live</option>
              {(liveReportsQuery.data || []).map(row => <option key={row.id_laporan} value={row.id_laporan}>{row.tanggal} · {row.judul} · {row.nama_host} · {row.nama_platform}</option>)}
            </select>
            <p className="mt-1 text-xs text-gray-500">Pilih sesi yang menghasilkan pesanan ini. Pesanan baru maupun pesanan yang sudah pernah diimpor akan dikaitkan; hanya yang selesai tanpa retur masuk ke bonus host.</p>
            {liveReportsQuery.isError && <p role="alert" className="mt-1 text-xs text-red">Daftar sesi live tidak dapat dimuat.</p>}
          </div>
          {options.mode_kriteria === 'status' && <fieldset className="mt-5 rounded-lg border border-border p-4"><legend className="px-1 text-sm font-semibold">Pilih status yang akan diimpor</legend>{statusOptions.length ? <div className="grid gap-2 sm:grid-cols-2">{statusOptions.map(item => <label key={item.status} className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={options.status_diimpor.includes(item.status)} onChange={() => updateOption('status_diimpor', toggleSelectedStatus(options.status_diimpor, item.status))} className="accent-primary"/>{item.status}<span className="text-gray-400">({item.jumlah_baris})</span></label>)}</div> : <p className="text-sm text-gray-500">Belum ada nilai status. Perbarui pratinjau untuk memuat status.</p>}</fieldset>}
          {profile === 'tiktok' && <label className="mt-5 flex items-start gap-3 rounded-lg border border-border p-4 text-sm"><input type="checkbox" checked={options.pisahkan_tokopedia} onChange={event => updateOption('pisahkan_tokopedia', event.target.checked)} className="mt-1 accent-primary"/><span><b>Pisahkan Tokopedia</b><span className="mt-1 block text-gray-500">Invoice Tokopedia akan menggunakan platform Tokopedia. Pastikan platform tersedia di master.</span></span></label>}
          <label className="mt-4 flex items-start gap-3 rounded-lg border border-border p-4 text-sm"><input type="checkbox" checked={options.potong_stok} onChange={event => updateOption('potong_stok', event.target.checked)} className="mt-1 accent-primary"/><span><b>Potong stok</b><span className="mt-1 block text-gray-500">Biarkan mati untuk data historis agar stok saat ini tidak berubah.</span></span></label>
          <label className="mt-3 flex items-start gap-3 rounded-lg border border-border p-4 text-sm"><input type="checkbox" checked={options.gunakan_no_hp} onChange={event => updateOption('gunakan_no_hp', event.target.checked)} className="mt-1 accent-primary"/><span><b>Gunakan nomor telepon</b><span className="mt-1 block text-gray-500"><ShieldCheck size={14} className="mr-1 inline"/>Secara default nomor telepon tidak digunakan. Aktifkan hanya bila benar-benar diperlukan.</span></span></label>
        </Card>

        {previewStale && <Card className="border-yellow-300 bg-yellow-light"><p className="text-sm text-gray-700">Opsi berubah. Perbarui pratinjau agar jumlah pesanan dan SKU cocok mencerminkan pilihan terbaru.</p><Button className="mt-3" variant="outline" loading={previewMutation.isPending} onClick={startPreview}><RefreshCw size={16}/>Perbarui pratinjau</Button></Card>}
        {preview.sku_tidak_cocok?.length > 0 && <SkuMismatchCard rows={preview.sku_tidak_cocok} inputRef={skuInput} mapFile={skuMapFile} mapError={skuMapError} onPick={() => skuInput.current?.click()} onSelect={selectSkuMap}/>}

        {previewError && <p role="alert" className="text-sm text-red">{previewError}</p>}
        <Card className="border-primary/20"><label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} className="mt-1 accent-primary"/><span><b>Saya sudah memeriksa pratinjau dan opsi import.</b><span className="mt-1 block text-gray-500">{options.mode_kriteria === 'status' ? 'Pesanan impor disimpan sebagai Dikirim dan belum dihitung sebagai bonus sampai statusnya Selesai.' : 'Pesanan impor disimpan sebagai Selesai; pesanan batal dan retur dilewati.'}</span></span></label>
          <div className="mt-4 flex flex-wrap justify-between gap-3"><Button variant="outline" onClick={() => setStep(1)}><ArrowLeft size={16}/>Kembali ke pratinjau</Button><Button disabled={!canSubmit} loading={importMutation.isPending} onClick={() => { setResult(null); setResultError(''); importMutation.mutate(); }}><CheckCircle2 size={16}/>Impor</Button></div>
          {!preview.jumlah_pesanan_lolos && <p className="mt-3 text-sm text-gray-500">Tidak ada pesanan yang lolos kriteria untuk diimpor.</p>}
        </Card>
      </>}
    </div>}

    {resultError && <div role="alert" className="rounded-lg border border-red-200 bg-red-light p-4 text-sm text-red">{resultError}</div>}
    {importMutation.isPending && <Card role="status"><div className="flex items-center gap-3"><span className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-r-transparent"/><span className="text-sm font-medium">Import sedang diproses. Jangan tutup halaman ini.</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full w-2/3 animate-pulse rounded-full bg-primary"/></div></Card>}
    {result && <Card>
      <CardHeader title="Hasil import" subtitle="Ringkasan pemrosesan pesanan marketplace." action={<Badge variant={result.status === 'berhasil' ? 'success' : result.status === 'sebagian' ? 'warning' : 'danger'}>{result.status || 'selesai'}</Badge>}/>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard title="Berhasil" value={result.baris_berhasil ?? 0}/><StatCard title="Gagal" value={result.baris_gagal ?? importedErrors.length}/><StatCard title="Dilewati" value={skippedCount}/><StatCard title="Sudah ada" value={result.pesanan_sudah_ada ?? 0}/></div>
      {skippedRows.length > 0 && <div className="mt-4 rounded-lg bg-gray-50 p-4"><h3 className="mb-2 text-sm font-semibold">Rincian yang dilewati</h3><ul className="space-y-1 text-sm text-gray-600">{skippedRows.map((row, index) => <li key={`${row.alasan}-${index}`} className="flex justify-between gap-4"><span>{row.alasan}</span><span>{row.jumlah_baris ?? 0} baris{row.no_pesanan ? ` · ${row.no_pesanan}` : ''}</span></li>)}</ul></div>}
      {importedErrors.length > 0 ? <div className="mt-5"><h3 className="mb-2 text-sm font-semibold">Error per baris</h3><DataTable columns={errorColumns} data={importedErrors.map((row, index) => ({ ...row, id: row.baris ?? index }))}/></div> : <div className="mt-4"><EmptyState title="Tidak ada error per baris" description="Lihat jumlah yang berhasil dan dilewati di atas."/></div>}
      <div className="mt-5 flex flex-wrap gap-3"><Link to="/import" onClick={onShowHistory} className="text-sm font-medium text-primary underline">Riwayat Import</Link><Link to="/marketplace/pesanan" className="text-sm font-medium text-primary underline">Penjualan Marketplace</Link></div>
    </Card>}
  </div>;
}

function signatureFor(profile, file, mapFile, options) {
  return JSON.stringify({ profile, file: file ? [file.name, file.size, file.lastModified] : null, map: mapFile ? [mapFile.name, mapFile.size, mapFile.lastModified] : null, options });
}

function SkuMismatchCard({ rows, inputRef, mapFile, mapError, onPick, onSelect }) {
  const columns = [
    { key: 'kode_sku', header: 'SKU marketplace' },
    { key: 'nama_produk', header: 'Nama produk', render: row => row.nama_produk || '—' },
    { key: 'variasi', header: 'Variasi', render: row => row.variasi || '—' },
    { key: 'jumlah_pesanan', header: 'Jumlah pesanan' },
    { key: 'nilai_penjualan', header: 'Nilai', render: row => rupiah(row.nilai_penjualan) },
  ];
  return <Card padding={false}>
    <div className="p-5 pb-0"><CardHeader title="SKU tidak cocok" subtitle="Pesanan yang berisi SKU ini tidak diimpor sebagian." action={<Button size="sm" variant="outline" onClick={async () => { try { await downloadFile('/import/marketplace/template-pemetaan'); } catch (error) { toast.error(errorMessage(error)); } }}><Download size={15}/>Unduh template pemetaan</Button>}/></div>
    <DataTable columns={columns} data={rows.map((row, index) => ({ ...row, id: `${row.kode_sku}-${index}` }))}/>
    <div className="flex flex-wrap items-center gap-3 border-t border-border p-4">
      <input ref={inputRef} className="hidden" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={event => onSelect(event.target.files?.[0])}/>
      <Button size="sm" variant="outline" onClick={onPick}><UploadCloud size={15}/>Unggah pemetaan SKU</Button>
      {mapFile && <span className="text-sm text-gray-600">{mapFile.name} · {formatFileSize(mapFile.size)}</span>}
      {mapError && <span role="alert" className="text-sm text-red">{mapError}</span>}
    </div>
  </Card>;
}
