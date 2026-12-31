import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Eye, FileClock, FileSpreadsheet, Plus, Search, ShoppingBag, Store, TrendingUp, Wallet } from 'lucide-react';
import api from '@/api/client';
import { Badge, Button, Card, CardHeader, ConfirmDialog, DataTable, EmptyState, ErrorState, Input, Modal, Pagination, Select, Skeleton } from '@/components/ui';
import { queryKeys } from '@/lib/queryKeys';
import { rupiah, tanggalIndonesia } from '@/lib/format';
import { availableOrderTransitions, calculateOrderTotal, mapOrderPayload } from './marketplaceUtils';
import ImportPage from '@/features/import/ImportPage';

const statuses=['baru','diproses','dikirim','selesai','dibatalkan'];
const statusOptions=statuses.map(s=>({value:s,label:s[0].toUpperCase()+s.slice(1)}));
const statusVariant={baru:'primary',diproses:'warning',dikirim:'orange',selesai:'success',dibatalkan:'danger'};
const statusBadge=s=><Badge variant={statusVariant[s]||'neutral'}>{s||'—'}</Badge>;
const messageOf=e=>e?.message||'Terjadi kesalahan';
const dateToday=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};

function OrderCreateModal({open,onClose,onCreated}){
  const [customerSearch,setCustomerSearch]=useState('');const [productSearch,setProductSearch]=useState('');
  const [customer,setCustomer]=useState('');const [platform,setPlatform]=useState('');const [date,setDate]=useState(dateToday());const [liveReport,setLiveReport]=useState('');
  const [items,setItems]=useState([{id_produk:'',product:null,qty:'1',harga_satuan:''}]);
  const customers=useQuery({queryKey:queryKeys.pelanggan({search:customerSearch,limit:50}),queryFn:async()=>(await api.get('/pelanggan',{params:{search:customerSearch,limit:50}})).data,enabled:open});
  const platforms=useQuery({queryKey:queryKeys.platform({status:'aktif',limit:100}),queryFn:async()=>(await api.get('/platform',{params:{status:'aktif',limit:100}})).data,enabled:open});
  const products=useQuery({queryKey:queryKeys.produk({search:productSearch,limit:50,status:'aktif'}),queryFn:async()=>(await api.get('/produk',{params:{search:productSearch,limit:50,status:'aktif'}})).data,enabled:open});
  const liveReports=useQuery({queryKey:['laporan-live','completed-for-order'],queryFn:async()=>(await api.get('/laporan-live',{params:{status:'selesai',page:1,limit:100}})).data?.data||[],enabled:open});
  const qc=useQueryClient();
  const customerRows=customers.data?.data||[];const platformRows=platforms.data?.data||[];const productRows=products.data?.data||[];
  const total=calculateOrderTotal(items.map(i=>({qty:i.qty,harga_satuan:i.harga_satuan!==''?i.harga_satuan:i.product?.harga_jual})));
  const mutation=useMutation({mutationFn:async(payload)=> (await api.post('/pesanan',{...payload,...(liveReport?{id_laporan_live:Number(liveReport)}:{})})).data?.data,
    onSuccess:data=>{toast.success(`Pesanan ${data.no_pesanan} berhasil dibuat`);qc.invalidateQueries({queryKey:['pesanan']});qc.invalidateQueries({queryKey:['stok']});qc.invalidateQueries({queryKey:['dashboard']});setCustomer('');setPlatform('');setDate(dateToday());setLiveReport('');setItems([{id_produk:'',product:null,qty:'1',harga_satuan:''}]);onCreated(data);onClose();},
    onError:e=>toast.error(messageOf(e))});
  const chosenIds=items.map(i=>String(i.id_produk)).filter(Boolean);
  function patchItem(index,patch){setItems(old=>old.map((item,i)=>i===index?{...item,...patch}:item))}
  return <Modal open={open} onClose={onClose} title="Tambah Pesanan" size="xl"><form className="space-y-6" onSubmit={e=>{e.preventDefault();mutation.mutate(mapOrderPayload({id_pelanggan:customer,id_platform:platform,tanggal_pesanan:date,items:items.map(i=>({id_produk:i.id_produk,qty:i.qty,harga_satuan:i.harga_satuan}))}))}}>
    <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1.5"><label className="text-sm font-medium text-gray-700">Pelanggan</label><Input placeholder="Cari nama pelanggan…" value={customerSearch} onChange={e=>setCustomerSearch(e.target.value)}/><select className="w-full rounded-lg border border-border p-2 text-sm" value={customer} required onChange={e=>setCustomer(e.target.value)}><option value="">Pilih pelanggan</option>{customerRows.map(r=><option key={r.id_pelanggan} value={r.id_pelanggan}>{r.nama}{r.kota?` — ${r.kota}`:''}</option>)}</select></div><Select label="Platform aktif" options={platformRows.map(r=>({value:String(r.id_platform),label:r.nama_platform}))} value={platform} required onChange={e=>setPlatform(e.target.value)}/><Input label="Tanggal pesanan" type="date" value={date} required onChange={e=>setDate(e.target.value)}/></div>
    <div className="space-y-3"><div className="flex items-center justify-between"><h3 className="font-semibold text-gray-800">Produk pesanan</h3><Button type="button" size="sm" variant="outline" onClick={()=>setItems(old=>[...old,{id_produk:'',product:null,qty:'1',harga_satuan:''}])}><Plus size={14}/>Tambah item</Button></div><Input placeholder="Cari SKU atau nama produk…" icon={Search} value={productSearch} onChange={e=>setProductSearch(e.target.value)}/>{items.map((item,index)=>{const chosen=item.product;return <div key={index} className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[2fr_0.7fr_1fr_auto] sm:items-end"><div><label className="mb-1 block text-xs text-gray-500">Produk</label><select className="w-full rounded-lg border border-border p-2 text-sm" value={item.id_produk} required onChange={e=>{const p=productRows.find(x=>String(x.id_produk)===e.target.value);patchItem(index,{id_produk:e.target.value,product:p,harga_satuan:''})}}><option value="">Pilih produk</option>{productRows.map(p=><option key={p.id_produk} value={p.id_produk} disabled={chosenIds.includes(String(p.id_produk))&&String(p.id_produk)!==String(item.id_produk)}>{p.kode_sku} · {p.nama_produk} ({p.stok} tersedia)</option>)}</select>{chosen&&<p className="mt-1 text-xs text-gray-500">Stok {chosen.stok} · Harga {rupiah(chosen.harga_jual)}</p>}</div><Input label="Qty" type="number" min="1" step="1" required value={item.qty} onChange={e=>patchItem(index,{qty:e.target.value})}/><Input label="Harga satuan (opsional)" type="number" min="1" value={item.harga_satuan} placeholder={chosen?String(chosen.harga_jual):'Harga jual'} onChange={e=>patchItem(index,{harga_satuan:e.target.value})}/><Button type="button" variant="ghost" disabled={items.length===1} onClick={()=>setItems(old=>old.filter((_,i)=>i!==index))}>Hapus</Button>{chosen&&Number(item.qty)>Number(chosen.stok)&&<p className="text-sm text-red sm:col-span-4">Jumlah melebihi stok tersedia ({chosen.stok}).</p>}</div>})}</div>
    <div className="flex items-center justify-between rounded-lg bg-gray-50 p-4"><span className="font-medium text-gray-600">Total pesanan</span><strong className="text-lg text-gray-900">{rupiah(total)}</strong></div><div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Batal</Button><Button type="submit" loading={mutation.isPending} disabled={!customer||!platform||items.some(i=>!i.id_produk||!Number.isInteger(Number(i.qty))||Number(i.qty)<1||Number(i.qty)>Number(i.product?.stok)||Number(i.harga_satuan)&&Number(i.harga_satuan)<=0)}>Simpan Pesanan</Button></div>
    <div className="space-y-1.5"><label htmlFor="order-live-session" className="text-sm font-medium text-gray-700">Sesi live terkait (opsional)</label><select id="order-live-session" className="w-full rounded-lg border border-border p-2 text-sm" value={liveReport} onChange={e=>setLiveReport(e.target.value)}><option value="">Tidak dikaitkan ke sesi live</option>{(liveReports.data||[]).map(r=><option key={r.id_laporan} value={r.id_laporan}>{r.tanggal} · {r.judul} · {r.nama_host} · {r.nama_platform}</option>)}</select><p className="text-xs text-gray-500">Pesanan baru dihitung ke bonus host setelah statusnya selesai.</p></div>
  </form></Modal>;
}

function OrderDetailModal({id,open,onClose,admin}){
  const detail=useQuery({queryKey:queryKeys.pesananDetail(id),queryFn:async()=>(await api.get(`/pesanan/${id}`)).data?.data,enabled:open&&Boolean(id)});
  const [cancelOpen,setCancelOpen]=useState(false);const [returnStock,setReturnStock]=useState(true);const [pendingStatus,setPendingStatus]=useState('');
  const statusQuery=useQuery({queryKey:['pesanan','status','list'],queryFn:async()=>(await api.get('/pesanan/status/list')).data?.data,enabled:open&&admin});
  const qc=useQueryClient();
  const transitions=statusQuery.data?.transisi||{};const allowed=availableOrderTransitions(detail.data?.status,transitions);
  const update=useMutation({mutationFn:async(status)=> (await api.patch(`/pesanan/${id}/status`,{status,kembalikan_stok:status==='dibatalkan'?returnStock:true})).data?.data,onSuccess:result=>{toast.success(`Status pesanan diperbarui: ${result.status_baru||pendingStatus}`);setCancelOpen(false);setPendingStatus('');qc.invalidateQueries({queryKey:['pesanan']});qc.invalidateQueries({queryKey:['stok']});qc.invalidateQueries({queryKey:['dashboard']});detail.refetch();},onError:e=>toast.error(messageOf(e))});
  const order=detail.data;
  return <><Modal open={open} onClose={onClose} title={order?.no_pesanan||'Detail Pesanan'} size="xl">{detail.isLoading?<Skeleton className="h-72"/>:detail.isError?<ErrorState message={messageOf(detail.error)} onRetry={()=>detail.refetch()}/>:order&&<div className="space-y-6"><div className="grid gap-4 rounded-lg bg-gray-50 p-4 sm:grid-cols-2"><div><p className="text-xs text-gray-500">Pelanggan</p><p className="font-medium">{order.nama_pelanggan}</p><p className="text-sm text-gray-500">{order.hp_pelanggan||order.email_pelanggan||''}</p></div><div><p className="text-xs text-gray-500">Platform</p><p className="font-medium">{order.nama_platform}</p></div><div><p className="text-xs text-gray-500">Tanggal</p><p>{tanggalIndonesia(order.tanggal_pesanan)}</p></div><div><p className="text-xs text-gray-500">Status</p>{statusBadge(order.status)}</div></div><Card padding={false}><DataTable columns={[{key:'kode_sku',header:'SKU'},{key:'nama_produk',header:'Produk'},{key:'qty',header:'Qty'},{key:'harga_satuan',header:'Harga',render:r=>rupiah(r.harga_satuan)},{key:'subtotal',header:'Subtotal',render:r=>rupiah(r.subtotal)}]} data={(order.items||[]).map(r=>({...r,id:r.id_detail}))}/><div className="flex justify-end border-t p-4 text-lg font-bold">Total: {rupiah(order.total_harga)}</div></Card><div><h3 className="mb-3 font-semibold">Riwayat status</h3><div className="flex flex-wrap gap-2">{statuses.map((s,i)=><div key={s} className={`rounded-lg border px-3 py-2 text-sm ${s===order.status?'border-primary bg-primary-light text-primary':statuses.indexOf(order.status)>i?'border-green bg-green-light text-green':'border-border text-gray-400'}`}>{i+1}. {s}</div>)}</div><p className="mt-2 text-xs text-gray-400">API detail hanya menyediakan status terkini, tanpa waktu perubahan setiap status.</p></div>{admin&&allowed.length>0&&<div className="flex flex-wrap justify-end gap-2 border-t pt-4">{allowed.map(s=><Button key={s} size="sm" variant={s==='dibatalkan'?'danger':'outline'} loading={update.isPending} onClick={()=>s==='dibatalkan'?(setPendingStatus(s),setReturnStock(true),setCancelOpen(true)):update.mutate(s)}>{s==='dibatalkan'?'Batalkan':`Ubah ke ${s}`}</Button>)}</div>}</div>}</Modal><ConfirmDialog open={cancelOpen} onClose={()=>setCancelOpen(false)} title="Batalkan pesanan" message={<div className="space-y-3"><p>Pesanan akan berstatus dibatalkan. Pilih apakah stok dikembalikan.</p><label className="flex items-center gap-2"><input type="checkbox" checked={returnStock} onChange={e=>setReturnStock(e.target.checked)}/>Kembalikan stok</label></div>} confirmText="Batalkan pesanan" onConfirm={()=>update.mutate(pendingStatus)}/></>;
}

function RiwayatImportModal({ open, onClose }) {
  const [page, setPage] = useState(1);
  const history = useQuery({
    queryKey: queryKeys.importRiwayat({ page, limit: 10 }),
    queryFn: async () => (await api.get('/import/riwayat', { params: { page, limit: 10 } })).data,
    enabled: open,
  });
  const columns = [
    { key: 'created_at', header: 'Tanggal', render: row => tanggalIndonesia(row.created_at) },
    { key: 'nama_file', header: 'File', render: row => row.nama_file || '—' },
    { key: 'total_baris', header: 'Total' },
    { key: 'baris_berhasil', header: 'Berhasil' },
    { key: 'baris_gagal', header: 'Gagal' },
    { key: 'status', header: 'Status', render: row => <Badge variant={row.status === 'berhasil' ? 'success' : row.status === 'sebagian' ? 'warning' : 'danger'}>{row.status}</Badge> },
  ];
  return <Modal open={open} onClose={onClose} title="Riwayat Import" size="xl">
    <p className="mb-4 text-sm text-gray-500">Riwayat unggah data transaksi marketplace.</p>
    {history.isLoading ? <Skeleton className="h-48" /> : history.isError ? <ErrorState message={messageOf(history.error)} onRetry={() => history.refetch()} /> : history.data?.data?.length ? <><DataTable columns={columns} data={history.data.data.map((row, index) => ({ ...row, id: row.id_import ?? index }))} /><div className="mt-4"><Pagination page={history.data.meta?.page || page} limit={history.data.meta?.limit || 10} total={history.data.meta?.total || 0} onPageChange={setPage} /></div></> : <EmptyState title="Belum ada riwayat import" description="Hasil unggahan akan tercatat di sini." />}
  </Modal>;
}

export function PesananPageLegacy({role}){
  const admin=role==='admin_operasional';const [page,setPage]=useState(1);const [search,setSearch]=useState('');const [status,setStatus]=useState('');const [platform,setPlatform]=useState('');const [from,setFrom]=useState('');const [to,setTo]=useState('');const [createOpen,setCreateOpen]=useState(false);const [detailId,setDetailId]=useState(null);const [debounced,setDebounced]=useState('');
  useEffect(()=>{const id=setTimeout(()=>{setDebounced(search);setPage(1)},300);return()=>clearTimeout(id)},[search]);
  const params=useMemo(()=>({page,limit:10,...(debounced?{search:debounced}:{}),...(status?{status}:{}),...(platform?{id_platform:platform}:{}),...(from?{tanggal_dari:from}:{}),...(to?{tanggal_sampai:`${to} 23:59:59`}:{})}),[page,debounced,status,platform,from,to]);
  const orders=useQuery({queryKey:queryKeys.pesanan(params),queryFn:async()=>(await api.get('/pesanan',{params})).data});
  const platformQuery=useQuery({queryKey:queryKeys.platform({limit:100}),queryFn:async()=>(await api.get('/platform',{params:{limit:100}})).data});
  const rows=orders.data?.data||[];const meta=orders.data?.meta||{};
  const columns=[{key:'no_pesanan',header:'No. Pesanan',render:r=><button className="font-medium text-primary hover:underline" onClick={()=>setDetailId(r.id_pesanan)}>{r.no_pesanan}</button>},{key:'tanggal_pesanan',header:'Tanggal',render:r=>tanggalIndonesia(r.tanggal_pesanan)},{key:'nama_pelanggan',header:'Pelanggan'},{key:'nama_platform',header:'Platform'},{key:'total_item',header:'Total item'},{key:'total_harga',header:'Total harga',render:r=>rupiah(r.total_harga)},{key:'status',header:'Status',render:r=>statusBadge(r.status)},{key:'_detail',header:'Detail',render:r=><Button size="icon" variant="ghost" aria-label="Detail" onClick={()=>setDetailId(r.id_pesanan)}><Eye size={16}/></Button>}];
  return <div className="space-y-6"><header className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-2xl font-bold text-gray-900">Penjualan Marketplace</h1><p className="mt-1 text-sm text-gray-500">Kelola dan pantau pesanan marketplace.</p></div>{admin&&<Button onClick={()=>setCreateOpen(true)}><Plus size={16}/>Tambah Pesanan</Button>}</header><Card padding={false}><CardHeader title="Daftar Pesanan" subtitle="Cari pesanan berdasarkan nomor atau pelanggan" className="p-5 pb-0"/><div className="flex flex-wrap gap-3 border-b border-border p-4"><div className="min-w-[220px] flex-1"><Input placeholder="Cari nomor pesanan atau pelanggan…" icon={Search} value={search} onChange={e=>setSearch(e.target.value)}/></div><Select aria-label="Status" placeholder="Semua status" options={statusOptions} value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}/><Select aria-label="Platform" placeholder="Semua platform" options={(platformQuery.data?.data||[]).map(p=>({value:String(p.id_platform),label:p.nama_platform}))} value={platform} onChange={e=>{setPlatform(e.target.value);setPage(1)}}/><Input aria-label="Tanggal dari" type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(1)}}/><Input aria-label="Tanggal sampai" type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(1)}}/></div>{orders.isLoading?<div className="space-y-3 p-4">{[1,2,3,4].map(n=><Skeleton key={n} className="h-12"/>)}</div>:orders.isError?<ErrorState message={messageOf(orders.error)} onRetry={()=>orders.refetch()}/>:rows.length===0?<EmptyState title="Belum ada pesanan" description="Pesanan yang sesuai filter akan tampil di sini." action={admin&&<Button onClick={()=>setCreateOpen(true)}><Plus size={16}/>Tambah Pesanan</Button>}/>:<><DataTable columns={columns} data={rows.map(r=>({...r,id:r.id_pesanan}))}/><div className="p-4"><Pagination page={meta.page||page} limit={meta.limit||10} total={meta.total||0} onPageChange={setPage}/></div></>}</Card><OrderCreateModal open={createOpen} onClose={()=>setCreateOpen(false)} onCreated={data=>setDetailId(data.id_pesanan)}/><OrderDetailModal id={detailId} open={Boolean(detailId)} onClose={()=>setDetailId(null)} admin={admin} onStatus={()=>{}}/></div>;
}

export default function PesananPage({ role }) {
  const admin = role === 'admin_operasional';
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [platform, setPlatform] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => { setDebounced(search); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const params = useMemo(() => ({
    page, limit: 10, ...(debounced ? { search: debounced } : {}),
    ...(status ? { status } : {}), ...(platform ? { id_platform: platform } : {}),
  }), [page, debounced, status, platform]);
  const orders = useQuery({ queryKey: queryKeys.pesanan(params), queryFn: async () => (await api.get('/pesanan', { params })).data });
  const platformQuery = useQuery({ queryKey: queryKeys.platform({ limit: 100 }), queryFn: async () => (await api.get('/platform', { params: { limit: 100 } })).data });
  const summary = useQuery({
    queryKey: ['marketplace', 'summary', role],
    queryFn: async () => {
      if (admin) {
        const data = (await api.get('/dashboard/admin')).data?.data?.marketplace || {};
        return { total_penjualan: Number(data.total_penjualan || 0), jumlah_pesanan: Number(data.jumlah_pesanan || 0) };
      }
      return (await api.get('/laporan/marketplace', { params: { page: 1, limit: 1 } })).data?.data?.ringkasan || {};
    },
  });
  const rows = orders.data?.data || [];
  const meta = orders.data?.meta || {};
  const metrics = summary.data || {};
  const average = metrics.jumlah_pesanan ? Number(metrics.total_penjualan || 0) / Number(metrics.jumlah_pesanan) : 0;
  const cards = [
    { title: 'Total Transaksi', value: metrics.jumlah_pesanan ?? '—', icon: ShoppingBag, tone: 'bg-primary-light text-primary' },
    { title: 'Total Pendapatan', value: metrics.total_penjualan != null ? rupiah(metrics.total_penjualan) : '—', icon: Wallet, tone: 'bg-orange-light text-orange' },
    { title: 'Rata-rata Pesanan', value: metrics.jumlah_pesanan ? rupiah(average) : '—', icon: TrendingUp, tone: 'bg-green-light text-green' },
    { title: 'Produk Terjual', value: metrics.total_item != null ? Number(metrics.total_item).toLocaleString('id-ID') : '—', icon: FileSpreadsheet, tone: 'bg-primary-light text-primary' },
  ];
  const columns = [
    { key: 'no_pesanan', header: 'Order ID', render: row => <button className="font-semibold text-primary hover:underline" onClick={() => setDetailId(row.id_pesanan)}>{row.no_pesanan}</button> },
    { key: 'tanggal_pesanan', header: 'Tanggal', render: row => <span className="whitespace-nowrap">{tanggalIndonesia(row.tanggal_pesanan)}</span> },
    { key: 'nama_pelanggan', header: 'Pelanggan', render: row => <span className="font-medium text-gray-800">{row.nama_pelanggan}</span> },
    { key: 'nama_platform', header: 'Platform', render: row => <span className="inline-flex items-center gap-2 whitespace-nowrap"><Store size={14} className="text-gray-500" />{row.nama_platform}</span> },
    { key: 'nama_produk', header: 'Produk', render: row => <span className="block max-w-56 truncate" title={row.nama_produk || ''}>{row.nama_produk || '—'}</span> },
    { key: 'total_item', header: 'Qty', render: row => Number(row.total_item || 0) },
    { key: 'total_harga', header: 'Jumlah', render: row => <span className="whitespace-nowrap font-semibold text-gray-900">{rupiah(row.total_harga)}</span> },
    { key: 'status', header: 'Status', render: row => statusBadge(row.status) },
  ];

  return <div className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-2xl font-bold tracking-tight text-gray-900">Penjualan Marketplace</h1><p className="mt-1 text-sm text-gray-500">Kelola dan analisis transaksi marketplace</p></div>
      <div className="flex flex-wrap gap-2">{admin && <Button variant="outline" onClick={() => setImportOpen(true)}><FileSpreadsheet size={16} />Import Excel</Button>}{admin && <Button variant="ghost" onClick={() => setHistoryOpen(true)}><FileClock size={16} />Riwayat</Button>}{admin && <Button onClick={() => setCreateOpen(true)}><Plus size={16} />Tambah Pesanan</Button>}</div>
    </header>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan penjualan">
      {summary.isLoading ? cards.map(card => <Skeleton key={card.title} className="h-28" />) : cards.map(card => <div key={card.title} className="rounded-xl border border-border bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-medium text-gray-500">{card.title}</p><p className="mt-3 text-xl font-bold text-gray-900">{card.value}</p></div><span className={`rounded-xl p-2.5 ${card.tone}`}><card.icon size={19} /></span></div></div>)}
    </section>
    <Card padding={false} className="overflow-hidden">
      <div className="flex flex-wrap gap-3 border-b border-border p-4"><div className="min-w-[220px] flex-1"><Input aria-label="Cari pesanan" placeholder="Cari order ID, pelanggan, atau produk…" icon={Search} value={search} onChange={event => setSearch(event.target.value)} /></div><Select aria-label="Filter platform" placeholder="Semua platform" options={(platformQuery.data?.data || []).map(item => ({ value: String(item.id_platform), label: item.nama_platform }))} value={platform} onChange={event => { setPlatform(event.target.value); setPage(1); }} /><Select aria-label="Filter status" placeholder="Semua status" options={statusOptions} value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} /></div>
      {summary.isError && <div className="px-4 pt-4"><p className="rounded-lg bg-yellow-light px-3 py-2 text-sm text-yellow-700">Ringkasan transaksi tidak dapat dimuat. Daftar pesanan tetap tersedia.</p></div>}
      {orders.isLoading ? <div className="space-y-3 p-4">{[1, 2, 3, 4].map(number => <Skeleton key={number} className="h-12" />)}</div> : orders.isError ? <ErrorState message={messageOf(orders.error)} onRetry={() => orders.refetch()} /> : rows.length === 0 ? <EmptyState title="Pesanan tidak ditemukan" description="Ubah kata pencarian atau filter untuk melihat transaksi lain." action={admin && <Button onClick={() => setCreateOpen(true)}><Plus size={16} />Tambah Pesanan</Button>} /> : <><DataTable columns={columns} data={rows.map(row => ({ ...row, id: row.id_pesanan }))} /><div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3"><p className="text-sm text-gray-500">Menampilkan <span className="font-medium text-gray-700">{Math.min(((meta.page || page) - 1) * (meta.limit || 10) + 1, meta.total || 0)}–{Math.min((meta.page || page) * (meta.limit || 10), meta.total || 0)}</span> dari <span className="font-medium text-gray-700">{meta.total || 0}</span> transaksi</p><Pagination page={meta.page || page} limit={meta.limit || 10} total={meta.total || 0} onPageChange={setPage} /></div></>}
    </Card>
    <ImportPage open={importOpen} onClose={() => setImportOpen(false)} />
    <RiwayatImportModal open={historyOpen} onClose={() => setHistoryOpen(false)} />
    <OrderCreateModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={data => setDetailId(data.id_pesanan)} />
    <OrderDetailModal id={detailId} open={Boolean(detailId)} onClose={() => setDetailId(null)} admin={admin} onStatus={() => {}} />
  </div>;
}
