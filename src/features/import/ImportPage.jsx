import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileSpreadsheet, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/api/client';
import { Badge, Button, Card, CardHeader, DataTable, EmptyState, ErrorState, Pagination, Skeleton, Modal } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys } from '@/lib/queryKeys';
import { tanggalIndonesia } from '@/lib/format';
import { downloadFile } from '@/lib/download';
import { formatFileSize, validateImportFile } from './uploadUtils';
import MarketplaceImport from './MarketplaceImport';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';

const message = e => e?.message || 'Terjadi kesalahan';

function TemplateImportContent() {
  const { user } = useAuth(); const admin = user?.role === 'admin_operasional'; const jenis = admin ? 'pesanan' : 'laporan-live'; const inputRef = useRef(null); const qc = useQueryClient(); const [file,setFile] = useState(null); const [error,setError] = useState(''); const [potongStok,setPotongStok] = useState(true); const [result,setResult] = useState(null); const [page,setPage] = useState(1); const [drag,setDrag] = useState(false);
  const history = useQuery({ queryKey:queryKeys.importRiwayat({page,limit:10}), queryFn:async()=> (await api.get('/import/riwayat',{params:{page,limit:10}})).data });
  const upload = useMutation({ mutationFn:async()=>{const body=new FormData();body.append('file',file);return (await api.post(`/import/${jenis}`,body,{params:admin&&!potongStok?{potong_stok:'false'}:undefined,headers:{'Content-Type':'multipart/form-data'}})).data;},onSuccess:data=>{setResult(data);qc.invalidateQueries({queryKey:['import-riwayat']});qc.invalidateQueries({queryKey:['notifications']});qc.invalidateQueries({queryKey:['notifikasi']});qc.invalidateQueries({queryKey:['laporan-live']});qc.invalidateQueries({queryKey:['jadwal-live']});qc.invalidateQueries({queryKey:['bonus']});qc.invalidateQueries({queryKey:['dashboard']});toast.success('File berhasil diproses');},onError:e=>{if(e.status===422){setResult({data:e.data?.data||{},errors:e.data?.errors||[],message:e.message});qc.invalidateQueries({queryKey:['import-riwayat']});}else setError(message(e));}});
  function pick(next){const err=validateImportFile(next);setError(err);setResult(null);if(!err)setFile(next);else setFile(null);}
  const raw=result?.data||result; const errors=result?.errors||raw?.errors||[]; const status=raw?.status|| (Number(raw?.baris_gagal)>0&&Number(raw?.baris_berhasil)>0?'sebagian':Number(raw?.baris_berhasil)>0?'berhasil':'gagal');
  const columns=[{key:'baris',header:'Baris',render:r=>r.baris??r.row??'-'},{key:'error',header:'Pesan',render:r=>r.error||r.pesan||r.message||'-'}];
  const historyColumns=[{key:'created_at',header:'Tanggal',render:r=>tanggalIndonesia(r.created_at)},{key:'jenis_data',header:'Jenis',render:r=>r.jenis_data==='pesanan'?'Pesanan':'Laporan Live'},{key:'nama_file',header:'File',render:r=>r.nama_file||'—'},{key:'total_baris',header:'Total'},{key:'baris_berhasil',header:'Berhasil'},{key:'baris_gagal',header:'Gagal'},{key:'status',header:'Status',render:r=><Badge variant={r.status==='berhasil'?'success':r.status==='sebagian'?'warning':'danger'}>{r.status}</Badge>}];
  return <div className="space-y-6"><header><h1 className="text-2xl font-bold text-gray-900">Import Excel</h1><p className="mt-1 text-sm text-gray-500">Unggah {admin?'pesanan marketplace':'laporan live'} dari template Excel.</p>{admin&&<p className="mt-1 text-sm text-gray-500">File ekspor Shopee dan TikTok juga dikenali otomatis.</p>}</header>
    <div className="grid gap-4 lg:grid-cols-2"><Card><CardHeader title="Langkah 1 · Unduh template" subtitle="Gunakan header dan format kolom yang tersedia."/><Button variant="outline" onClick={async()=>{try{await downloadFile(`/import/template/${jenis}`);toast.success('Template berhasil diunduh');}catch(e){toast.error(message(e));}}}><Download size={16}/>Unduh Template</Button><div className="mt-4 rounded-lg bg-gray-50 p-4 text-sm"><p className="font-semibold text-gray-800">Kolom {admin?'pesanan':'laporan live'}</p>{admin?<><p className="mt-2"><b>Wajib:</b> no_pesanan, tanggal_pesanan, nama_pelanggan, nama_platform, kode_sku, qty.</p><p className="mt-1"><b>Opsional:</b> harga_satuan, no_hp, kota.</p></>:<><p className="mt-2"><b>Wajib:</b> tanggal, jam_mulai, nama_platform, views, likes, comments, shares, total_produk, total_penjualan.</p><p className="mt-1"><b>Rincian produk (opsional):</b> isi nama_produk, qty_produk, dan harga_jual saat ada produk terjual. Gunakan satu baris per produk dan ulangi data sesi. Jika tidak ada penjualan, nama_produk boleh kosong, qty_produk boleh kosong atau 0, serta total_produk dan total_penjualan harus 0.</p><p className="mt-1"><b>Data tambahan opsional:</b> jam_selesai, judul, peak_viewers, product_clicks, total_orders, catatan, kendala, catatan_performa.</p></>}<p className="mt-2 text-gray-500">Format tanggal: YYYY-MM-DD (contoh 2026-10-23); angka tanpa pemisah ribuan (contoh 1500 dan 1250000).</p></div></Card>
      <Card><CardHeader title="Langkah 2 · Unggah file" subtitle="Pilih file .xlsx dengan ukuran maksimal 5 MB."/>{admin&&<label className="mb-4 flex items-start gap-3 rounded-lg bg-orange-light p-3 text-sm"><input type="checkbox" checked={potongStok} onChange={e=>setPotongStok(e.target.checked)} className="mt-1 accent-primary"/><span><b>Potong stok</b><br/><span className="text-gray-600">Matikan untuk mengimpor data historis agar stok saat ini tidak berubah.</span></span></label>}<input ref={inputRef} className="hidden" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e=>pick(e.target.files?.[0])}/><div onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);pick(e.dataTransfer.files?.[0]);}} onClick={()=>inputRef.current?.click()} className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${drag?'border-primary bg-primary-light':'border-border hover:border-primary'}`}><UploadCloud size={28} className="mx-auto text-primary"/><p className="mt-2 font-medium">Seret file ke sini atau pilih dari perangkat</p><p className="text-xs text-gray-500">.xlsx · Maks. 5 MB</p></div>{file&&<div className="mt-3 flex items-center gap-3 rounded-lg bg-gray-50 p-3"><FileSpreadsheet className="text-green" size={20}/><span className="flex-1 text-sm">{file.name}</span><span className="text-xs text-gray-500">{formatFileSize(file.size)}</span></div>}{error&&<p role="alert" className="mt-2 text-sm text-red">{error}</p>}<div className="mt-4 flex justify-end"><Button disabled={!file||Boolean(error)} loading={upload.isPending} onClick={()=>upload.mutate()}><UploadCloud size={16}/>{upload.isPending?'Mengunggah…':'Unggah dan Proses'}</Button></div></Card></div>
    {result&&<Card><CardHeader title="Langkah 3 · Hasil Import" subtitle="Ringkasan hasil pemrosesan file."/><div className="mb-4 flex flex-wrap items-center gap-3"><Badge variant={status==='berhasil'?'success':status==='sebagian'?'warning':'danger'}>{status}</Badge><span className="text-sm">Total baris: <b>{raw?.total_baris??0}</b></span><span className="text-sm">Berhasil: <b className="text-green">{raw?.baris_berhasil??0}</b></span><span className="text-sm">Gagal: <b className="text-red">{raw?.baris_gagal??errors.length}</b></span></div>{(result?.message||raw?.message)&&<p className="mb-3 text-sm text-red">{result.message||raw.message}</p>}{errors.length>0?<DataTable columns={columns} data={errors.map((r,i)=>({...r,id:r.baris??r.row??i}))}/>:<EmptyState title="Tidak ada baris gagal" description="Semua baris yang dikirim berhasil diproses."/>}</Card>}
    <Card padding={false}><CardHeader title="Riwayat Import" subtitle="Impor yang pernah Anda jalankan" className="p-5 pb-0"/>{history.isLoading?<Skeleton className="m-4 h-40"/>:history.isError?<ErrorState message={message(history.error)} onRetry={()=>history.refetch()}/>:history.data?.data?.length?<><DataTable columns={historyColumns} data={history.data.data.map((r,i)=>({...r,id:r.id_import??i}))}/><div className="p-4"><Pagination page={history.data.meta?.page||page} limit={history.data.meta?.limit||10} total={history.data.meta?.total||0} onPageChange={setPage}/></div></>:<EmptyState title="Belum ada riwayat import" description="Hasil unggahan akan tercatat di sini."/>}</Card>
  </div>;
}

export default function ImportPage({ open = true, onClose = () => {} } = {}) {
  const { user } = useAuth();
  const admin = user?.role === 'admin_operasional';
  const [tab, setTab] = useState('template');
  if (user?.role === 'host') return <LaporanLiveImportModal open={open} onClose={onClose} />;
  if (!admin) return null;
  return <Modal open={open} onClose={onClose} title="Import Data Transaksi" size="xl">
    <div className="max-h-[75vh] space-y-4 overflow-y-auto px-5 pb-5">
      <SegmentedTabs value={tab} onChange={setTab} tabs={[
        { key: 'template', label: 'Template Technovo' },
        { key: 'marketplace', label: 'Dari Marketplace' },
      ]} />
      {tab === 'template' ? <TemplateImportContent /> : <MarketplaceImport onShowHistory={() => setTab('template')} />}
    </div>
  </Modal>;
}

export function LaporanLiveImportModal({ open, onClose }) {
  if (!open) return null;
  return <Modal open={open} onClose={onClose} title="Import Laporan Live" size="xl">
    <div className="max-h-[75vh] overflow-y-auto px-5 pb-5">
      <TemplateImportContent />
    </div>
  </Modal>;
}
