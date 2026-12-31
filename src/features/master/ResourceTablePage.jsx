import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import api from '@/api/client';
import { queryKeys } from '@/lib/queryKeys';
import { Badge, Button, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, Input, Modal, Pagination, Select, Skeleton } from '@/components/ui';

const extract = (r) => r?.data?.data ?? r?.data ?? {};
const money = (v) => `Rp ${Number(v || 0).toLocaleString('id-ID')}`;
const errorMessage = (e) => e?.message || 'Terjadi kesalahan';

export function ResourceTablePage({ config, role, initialFilters = {} }) {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFilters] = useState(initialFilters);
  const [modal, setModal] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  useEffect(() => { const id = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 300); return () => clearTimeout(id); }, [search]);
  const params = useMemo(() => ({ page, limit: 10, ...(debouncedSearch ? { search: debouncedSearch } : {}), ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) }), [page, debouncedSearch, filters]);
  const categoryOptionsQuery = useQuery({ queryKey: ['kategori', { page: 1, limit: 100 }], queryFn: async () => (await api.get('/kategori', { params: { page: 1, limit: 100 } })).data, enabled: config.filters?.some(f => f.source === 'kategori') });
  const conditionOptionsQuery = useQuery({ queryKey: ['kondisi', { page: 1, limit: 100 }], queryFn: async () => (await api.get('/kondisi', { params: { page: 1, limit: 100 } })).data, enabled: config.filters?.some(f => f.source === 'kondisi') });
  const resolvedFilters = config.filters?.map(f => {
    if (!f.source) return f;
    const result = f.source === 'kategori' ? categoryOptionsQuery.data : conditionOptionsQuery.data;
    const rows = Array.isArray(result?.data) ? result.data : [];
    return { ...f, options: rows.map(row => ({ value: String(row[f.source === 'kategori' ? 'id_kategori' : 'id_kondisi']), label: row[f.source === 'kategori' ? 'nama_kategori' : 'nama_kondisi'] })) };
  });
  const keyFactory = config.key === 'bonus-config' ? queryKeys.bonusConfig : queryKeys[config.key];
  const query = useQuery({ queryKey: keyFactory?.(params) || [config.key, params], queryFn: async () => (await api.get(config.endpoint, { params })).data });
  const records = Array.isArray(query.data) ? query.data : query.data?.data || [];
  const meta = query.data?.meta || {};
  const activeSchema = typeof config.schema === 'function' ? config.schema(Boolean(modal && config.id(modal))) : config.schema;
  const form = useForm({ resolver: zodResolver(activeSchema), defaultValues: config.defaults });
  const save = useMutation({
    mutationFn: async ({ values, id }) => extract(await api.request({ url: id ? `${config.endpoint}/${id}` : config.endpoint, method: id ? 'put' : 'post', data: config.serialize ? config.serialize(values, Boolean(id)) : values })),
    onSuccess: () => { toast.success('Data berhasil disimpan'); setModal(null); qc.invalidateQueries({ queryKey: [config.key] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); },
    onError: (error) => { const details = error?.details || []; let mapped = false; details.forEach((d) => { const field = d.field || d.path?.join('.'); const msg = d.pesan || d.message; if (field && msg) { form.setError(field, { message: msg }); mapped = true; } }); if (!mapped) toast.error(errorMessage(error)); },
  });
  const remove = useMutation({
    mutationFn: (row) => api.delete(`${config.endpoint}/${config.id(row)}`),
    onSuccess: (response) => { toast.success(response?.data?.data?.message || response?.data?.message || 'Data berhasil dihapus'); setDeleting(null); setDeleteError(''); qc.invalidateQueries({ queryKey: [config.key] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); },
    onError: (error) => { toast.error(error?.status === 409 ? errorMessage(error) : errorMessage(error)); setDeleting(null); setDeleteError(''); },
  });
  const openForm = (row = null) => { form.reset(row ? config.toForm(row) : config.defaults); setModal(row || {}); };
  const writable = config.canWrite?.(role) !== false;
  const columns = writable ? [...config.columns, { key: '_actions', header: 'Aksi', className: 'whitespace-nowrap', render: (row) => <div className="flex gap-1"><Button variant="ghost" size="icon" aria-label="Ubah" onClick={() => openForm(row)}><Pencil size={16}/></Button>{(config.canDelete ? config.canDelete(role) : true) && <Button variant="ghost" size="icon" aria-label="Hapus" onClick={() => { setDeleteError(''); setDeleting(row); }}><Trash2 size={16} className="text-red"/></Button>}</div> }] : config.columns;
  const submit = form.handleSubmit((values) => save.mutate({ values, id: modal && config.id(modal) }));
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-2xl font-bold text-gray-900">{config.title}</h1><p className="mt-1 text-sm text-gray-500">{config.subtitle}</p></div><div className="flex flex-wrap gap-2">{config.canWrite?.(role) !== false && config.toolbar}{config.canWrite?.(role) !== false && <Button onClick={() => openForm()}><Plus size={16}/>Tambah</Button>}</div></header>
    <Card padding={false}><div className="flex flex-wrap gap-3 border-b border-border p-4"><div className="min-w-[220px] flex-1"><Input aria-label="Cari" placeholder={config.searchPlaceholder || 'Cari...'} icon={Search} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}/></div>{resolvedFilters?.map((f) => f.type === 'text' ? <div key={f.key} className="min-w-40"><Input aria-label={f.label} placeholder={f.label} value={filters[f.key] || ''} onChange={e=>{setFilters({...filters,[f.key]:e.target.value});setPage(1);}}/></div> : <Select key={f.key} aria-label={f.label} className="min-w-40" placeholder={f.label} value={filters[f.key] || ''} options={f.options} onChange={(e) => { setFilters({ ...filters, [f.key]: e.target.value }); setPage(1); }}/>)}</div>
      {query.isLoading ? <div className="space-y-3 p-4">{[1,2,3,4].map(n => <Skeleton key={n} className="h-12 w-full"/>)}</div> : query.isError ? <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()}/> : records.length === 0 ? <EmptyState title="Belum ada data" description="Tambahkan data untuk mulai mengelola master." action={config.canWrite?.(role) !== false && <Button onClick={() => openForm()}><Plus size={16}/>Tambah</Button>}/> : <><DataTable columns={columns} data={records.map(r => ({ ...r, id: config.id(r) }))}/><div className="p-4"><Pagination page={meta.page || page} limit={meta.limit || 10} total={meta.total ?? records.length} onPageChange={setPage}/></div></>}
    </Card>
    <Modal open={modal !== null} onClose={() => setModal(null)} title={`${modal && config.id(modal) ? 'Ubah' : 'Tambah'} ${config.singular}`} size="lg"><form onSubmit={submit} className="space-y-4">{config.fields({ form, editing: Boolean(modal && config.id(modal)), role })}<div className="flex justify-end gap-2 pt-3"><Button type="button" variant="ghost" onClick={() => setModal(null)}>Batal</Button><Button type="submit" loading={save.isPending}>Simpan</Button></div></form></Modal>
    <ConfirmDialog open={Boolean(deleting)} onClose={() => { if (!remove.isPending) setDeleting(null); }} title="Hapus data" message={<span>{deleteError || `Hapus ${config.singular.toLowerCase()} ini?`}</span>} confirmText={remove.isPending ? 'Menghapus…' : 'Hapus'} onConfirm={() => { setDeleteError(''); remove.mutate(deleting); }}/>
  </div>;
}

export const statusBadge = (status) => <Badge variant={status === 'aktif' ? 'success' : 'neutral'}>{status || '—'}</Badge>;
export { money };
