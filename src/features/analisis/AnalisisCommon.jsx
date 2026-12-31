import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Play, RefreshCw } from 'lucide-react';
import api from '@/api/client';
import { Button, EmptyState, ErrorState, Input, Modal, Select, Skeleton } from '@/components/ui';
import { queryKeys } from '@/lib/queryKeys';
import { formatDateISO, tanggalIndonesia } from '@/lib/format';
import { persen, PARAMETER_ANALISIS_BAWAAN, LABEL_PARAMETER } from './analisisUtils';

export function useRuns(){return useQuery({queryKey:queryKeys.analisisRuns({page:1,limit:100}),queryFn:async()=> (await api.get('/analisis/runs',{params:{page:1,limit:100}})).data});}

// Pilihan level analisis Apriori: per jenis produk atau per SKU produk
export const LEVEL_ANALISIS=[
 {value:'jenis',label:'Per jenis produk'},
 {value:'produk',label:'Per SKU produk'},
];

// Label level untuk ditampilkan pada ringkasan
export const LABEL_LEVEL={jenis:'per jenis produk',produk:'per SKU produk'};

export function RunSelector({runsQuery,level}){
 const [search,setSearch]=useSearchParams();const all=runsQuery.data?.data||[];const completed=all.filter(r=>r.status==='selesai');const requested=search.get('id_run');const byLevel=level?completed.filter(r=>(r.level||'jenis')===level):completed;const selected=completed.find(r=>String(r.id_run)===requested)||byLevel[0]||completed[0];const options=completed.map(r=>({value:String(r.id_run),label:`${tanggalIndonesia(r.periode_mulai)} – ${tanggalIndonesia(r.periode_akhir)} · ${LABEL_LEVEL[r.level]||LABEL_LEVEL.jenis} · ${LABEL_PARAMETER.min_support} ${persen(Number(r.min_support||0))} · ${LABEL_PARAMETER.min_confidence} ${persen(Number(r.min_confidence||0))}`}));
 useEffect(()=>{if(selected&&String(selected.id_run)!==requested){const next=new URLSearchParams(search);next.set('id_run',String(selected.id_run));setSearch(next,{replace:true});}},[selected,requested,search,setSearch]);
 return <div className="min-w-[270px]"><Select aria-label="Run analisis" label="Run analisis" placeholder={runsQuery.isLoading?'Memuat run…':'Pilih run analisis'} options={options} value={selected?String(selected.id_run):''} disabled={!completed.length} onChange={e=>{const next=new URLSearchParams(search);if(e.target.value)next.set('id_run',e.target.value);else next.delete('id_run');setSearch(next);}}/><p className="mt-1 text-xs text-gray-500">Run adalah satu kali proses analisis beserta periode dan parameternya.</p></div>;
}

export function RunAnalysisDialog({open,onClose,onComplete}){
 const qc=useQueryClient();const initialForm=()=>{const end=new Date();const start=new Date();start.setDate(start.getDate()-180);return{periode_mulai:formatDateISO(start),periode_akhir:formatDateISO(end),min_support:String(PARAMETER_ANALISIS_BAWAAN.min_support),min_confidence:String(PARAMETER_ANALISIS_BAWAAN.min_confidence),min_count:String(PARAMETER_ANALISIS_BAWAAN.min_count),level:PARAMETER_ANALISIS_BAWAAN.level,paksa_hitung_rfm:true,filter_outlier:true};};const[form,setForm]=useState(initialForm);const[result,setResult]=useState(null);const[error,setError]=useState('');
 useEffect(()=>{if(open){setForm(initialForm());setResult(null);setError('');}},[open]);
 const mutation=useMutation({mutationFn:async()=> (await api.post('/analisis/run',{...form,min_support:Number(form.min_support),min_confidence:Number(form.min_confidence),min_count:Number(form.min_count),level:form.level})).data.data,onSuccess:data=>{setResult(data);setError('');qc.invalidateQueries({queryKey:['analisis']});onComplete?.(data);},onError:e=>{setError(e.status===409?`Analisis sedang berjalan: ${e.message}`:e.message||'Analisis gagal dijalankan');}});
 const summary=result?.preprocessing;const summarySegment=Object.entries(result?.segmen_stats||{}).filter(([,v])=>v.dilewati);
 return <Modal open={open} onClose={()=>!mutation.isPending&&onClose()} title={result?'Analisis selesai':'Jalankan Analisis'} size="lg"><div className="space-y-4">{!result?<><p className="text-sm text-gray-600">Analisis merangkum pola belanja pelanggan dan hubungan antarproduk. Proses dapat membutuhkan waktu.</p><div className="grid gap-3 sm:grid-cols-2"><Input label="Periode mulai" type="date" value={form.periode_mulai} onChange={e=>setForm({...form,periode_mulai:e.target.value})}/><Input label="Periode akhir" type="date" value={form.periode_akhir} onChange={e=>setForm({...form,periode_akhir:e.target.value})}/><Select label="Level analisis" aria-label="Level analisis" options={LEVEL_ANALISIS} value={form.level} onChange={e=>setForm({...form,level:e.target.value})}/><Input label="Minimal dukungan" type="number" min="0" max="1" step="0.01" value={form.min_support} onChange={e=>setForm({...form,min_support:e.target.value})}/><Input label="Minimal keyakinan" type="number" min="0" max="1" step="0.01" value={form.min_confidence} onChange={e=>setForm({...form,min_confidence:e.target.value})}/><Input label="Minimal jumlah transaksi" type="number" min="1" step="1" value={form.min_count} onChange={e=>setForm({...form,min_count:e.target.value})}/></div><p className="text-xs text-gray-500">Level analisis menentukan satuan pola yang dicari: per produk memakai SKU, per jenis mengelompokkan seluruh varian laptop menjadi Laptop dan aksesoris menurut jenisnya masing-masing. Minimal dukungan = persentase transaksi yang memuat pola; minimal keyakinan = seberapa sering produk berikutnya dibeli setelah produk awal. Nilai diisi antara 0 dan 1. Minimal jumlah transaksi = berapa banyak transaksi minimal yang harus memuat pola.</p><label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={form.paksa_hitung_rfm} onChange={e=>setForm({...form,paksa_hitung_rfm:e.target.checked})} className="accent-primary"/>Hitung ulang RFM</label><label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={form.filter_outlier} onChange={e=>setForm({...form,filter_outlier:e.target.checked})} className="accent-primary"/>Buang outlier <span className="text-xs text-gray-500">(nilai transaksi yang jauh berbeda dari pola umum)</span></label>{error&&<p role="alert" className="rounded-lg bg-red-light p-3 text-sm text-red">{error}</p>}<div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>Batal</Button><Button loading={mutation.isPending} onClick={()=>mutation.mutate()}><Play size={15}/>{mutation.isPending?'Memproses analisis…':'Mulai Analisis'}</Button></div></>:<><p className="rounded-lg bg-green-light p-3 text-sm text-green">Analisis berhasil diselesaikan.</p><div className="grid gap-3 sm:grid-cols-2"><Summary label="Periode" value={`${tanggalIndonesia(result.parameter?.periode_mulai)} – ${tanggalIndonesia(result.parameter?.periode_akhir)}`}/><Summary label="RFM" value={result.rfm_dipakai_ulang?'Data segmentasi sebelumnya dipakai ulang':'Segmentasi dihitung ulang'}/><Summary label="Level analisis" value={result.parameter?.level==='jenis'?'Per jenis produk':'Per SKU produk'}/><Summary label="Parameter" value={`dukungan ${Number(result.parameter?.min_support||0).toLocaleString('id-ID',{maximumFractionDigits:3})}, keyakinan ${Number(result.parameter?.min_confidence||0).toLocaleString('id-ID',{maximumFractionDigits:2})}, minimal ${result.parameter?.min_count??2} transaksi`}/><Summary label="Transaksi" value={`${summary?.total_output||0} dipakai dari ${summary?.total_input||0}; ${summary?.dihapus?.total??((summary?.dihapus?.tanpa_item||0)+(summary?.dihapus?.nilai_nol||0)+(summary?.dihapus?.outlier||0))} dibuang`}/><Summary label="Aturan dan rekomendasi" value={`${result.statistik?.total_rules||0} aturan · ${result.statistik?.total_rekomendasi||0} rekomendasi`}/></div>{summarySegment.length>0&&<div><h3 className="mb-2 font-semibold">Segmen yang dilewati</h3><ul className="list-inside list-disc space-y-1 text-sm">{summarySegment.map(([name,v])=><li key={name}><b>{name}:</b> {v.alasan}</li>)}</ul></div>}<div className="flex justify-end"><Button onClick={()=>{onClose();}}>Selesai</Button></div></>}</div></Modal>;
}
function Summary({label,value}){return <div className="rounded-lg border border-border p-3"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 text-sm font-semibold text-gray-800">{value}</p></div>;}

export function NoAnalysis({onRun}){return <EmptyState title="Belum ada hasil analisis" description="Jalankan analisis untuk melihat segmentasi pelanggan, pola pembelian, performa live, dan rekomendasi." action={<Button onClick={onRun}><RefreshCw size={15}/>Jalankan Analisis</Button>}/>;}

export function AnalysisHeader({title,subtitle,runsQuery,onRun,children,level}){return <header className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-2xl font-bold text-gray-900">{title}</h1><p className="mt-1 text-sm text-gray-500">{subtitle}</p></div><div className="flex flex-wrap items-end gap-3">{children}<RunSelector runsQuery={runsQuery} level={level}/><Button onClick={onRun}><Play size={15}/>Jalankan Analisis</Button></div></header>;}

/**
 * Run analisis yang sedang dipakai halaman (dipilih lewat query string id_run)
 *
 * Bila run belum dipilih dari URL, yang dipakai adalah run terbaru pada level
 * yang diminta. Dengan begitu tabel, grafik, kartu ringkasan, dan
 * rekomendasi memakai level analisis yang sama.
 * @param {Object} runs - Hasil query daftar run
 * @param {string} level - Level analisis: 'jenis' atau 'produk'
 */
export function useRunId(runs, level=PARAMETER_ANALISIS_BAWAAN.level){
 const[search,setSearch]=useSearchParams();
 const list=runs.data?.data||[];
 const done=list.filter(r=>r.status==='selesai');
 const wanted=search.get('id_run');
 const byLevel=level?done.filter(r=>(r.level||'jenis')===level):done;
 const selected=done.find(r=>String(r.id_run)===wanted)||byLevel[0]||done[0]||null;
 return{selected,idRun:selected?.id_run?String(selected.id_run):'',setRun:id=>{const next=new URLSearchParams(search);next.set('id_run',String(id));setSearch(next);},clearRun:()=>{const next=new URLSearchParams(search);next.delete('id_run');setSearch(next);}};
}

/**
 * State bersama halaman analisis: daftar run, run terpilih, dan dialog jalankan analisis
 * @param {string} level - Level analisis yang dipakai: 'jenis' atau 'produk'
 */
export function useRunUi(level=PARAMETER_ANALISIS_BAWAAN.level){
 const runs=useRuns();
 const[dialog,setDialog]=useState(false);
 const{selected,idRun,setRun,clearRun}=useRunId(runs,level);
 const queryClient=useQueryClient();
 const onComplete=data=>{if(data.id_run){setRun(data.id_run);queryClient.setQueryData(['analisis-skipped',String(data.id_run)],data.segmen_stats||{});}queryClient.invalidateQueries({queryKey:['analisis']});};
 return{runs,dialog,setDialog,selected,idRun,onComplete,clearRun,level};
}

/**
 * Kerangka halaman analisis: judul, pemilih run, dan isi saat run tersedia
 * mode 'periode' dipakai halaman dengan filter tanggal, tanpa pemilih run
 */
export function PageShell({title,subtitle,state,children,controls,mode='run'}){
 if(mode==='periode'){
  return <div className="space-y-6">
   <header className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-2xl font-bold text-gray-900">{title}</h1><p className="mt-1 text-sm text-gray-500">{subtitle}</p></div>{controls&&<div className="flex flex-wrap items-end gap-3">{controls}</div>}</header>
   {children}
  </div>;
 }
 return <div className="space-y-6">
  <AnalysisHeader title={title} subtitle={subtitle} runsQuery={state.runs} onRun={()=>state.setDialog(true)} level={state.level}>{controls}</AnalysisHeader>
  {state.runs.isLoading?<Skeleton className="h-32"/>:state.runs.isError?<ErrorState message={state.runs.error?.message||'Terjadi kesalahan'} onRetry={()=>state.runs.refetch()}/>:!state.selected?<NoAnalysis onRun={()=>state.setDialog(true)}/>:children}
  <RunAnalysisDialog open={state.dialog} onClose={()=>state.setDialog(false)} onComplete={state.onComplete}/>
 </div>;
}
