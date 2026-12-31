import React, { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, FileSpreadsheet, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/api/client';
import { Badge, Button, Card, CardHeader, DataTable, EmptyState, Modal } from '@/components/ui';
import { downloadFile } from '@/lib/download';
import { formatFileSize, validateImportFile } from '@/features/import/uploadUtils';

const message = error => error?.message || 'Terjadi kesalahan';

export default function JadwalLiveImportModal({ open, onClose }) {
  const inputRef = useRef(null);
  const qc = useQueryClient();
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [result, setResult] = useState(null);
  const [dragging, setDragging] = useState(false);

  const upload = useMutation({
    mutationFn: async () => {
      const body = new FormData();
      body.append('file', file);
      return (await api.post('/import/jadwal-live', body, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
    },
    onSuccess: data => {
      setResult(data);
      qc.invalidateQueries({ queryKey: ['jadwal-live'] });
      qc.invalidateQueries({ queryKey: ['import-riwayat'] });
      toast.success('Import jadwal selesai');
    },
    onError: error => {
      if (error.status === 422) {
        setResult({ data: error.data?.data || {}, errors: error.data?.errors || [] });
        qc.invalidateQueries({ queryKey: ['import-riwayat'] });
      } else setFileError(message(error));
    },
  });

  const chooseFile = next => {
    const error = validateImportFile(next);
    setFileError(error);
    setResult(null);
    setFile(error ? null : next);
  };
  const summary = result?.data || {};
  const errors = result?.errors || [];
  const status = summary.status || (summary.baris_berhasil ? 'berhasil' : 'gagal');
  const errorColumns = [
    { key: 'baris', header: 'Baris' },
    { key: 'pesan', header: 'Pesan', render: row => row.pesan || row.error || '-' },
  ];

  return <Modal open={open} onClose={() => !upload.isPending && onClose()} title="Import Jadwal Live" size="xl">
    <div className="max-h-[75vh] space-y-4 overflow-y-auto px-5 pb-5">
      <Card>
        <CardHeader title="Template jadwal" subtitle="Satu baris untuk setiap jadwal live." />
        <Button variant="outline" onClick={async () => {
          try { await downloadFile('/import/template/jadwal-live'); }
          catch (error) { toast.error(message(error)); }
        }}><Download size={16} />Unduh Template Jadwal</Button>
        <p className="mt-3 text-sm text-gray-600">Kolom wajib: tanggal, jam_mulai, jam_selesai, nama_host, nama_platform, judul. Nama Host dan platform harus sesuai dengan data aktif di Technovo.</p>
      </Card>
      <Card>
        <CardHeader title="Unggah file Excel" subtitle="Format .xlsx, maksimal 5 MB." />
        <input ref={inputRef} className="hidden" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={event => chooseFile(event.target.files?.[0])} />
        <div onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files?.[0]); }} onClick={() => inputRef.current?.click()} className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center ${dragging ? 'border-primary bg-primary-light' : 'border-border hover:border-primary'}`}>
          <UploadCloud size={28} className="mx-auto text-primary" />
          <p className="mt-2 font-medium">Seret file ke sini atau pilih dari perangkat</p>
          <p className="text-xs text-gray-500">.xlsx · Maks. 5 MB</p>
        </div>
        {file && <div className="mt-3 flex items-center gap-3 rounded-lg bg-gray-50 p-3"><FileSpreadsheet className="text-green" size={20} /><span className="flex-1 text-sm">{file.name}</span><span className="text-xs text-gray-500">{formatFileSize(file.size)}</span></div>}
        {fileError && <p role="alert" className="mt-2 text-sm text-red">{fileError}</p>}
        <div className="mt-4 flex justify-end"><Button disabled={!file || Boolean(fileError)} loading={upload.isPending} onClick={() => upload.mutate()}><UploadCloud size={16} />Unggah dan Proses</Button></div>
      </Card>
      {result && <Card>
        <CardHeader title="Hasil Import" subtitle="Ringkasan pemrosesan file." />
        <div className="mb-4 flex flex-wrap gap-3 text-sm"><Badge variant={status === 'berhasil' ? 'success' : status === 'sebagian' ? 'warning' : 'danger'}>{status}</Badge><span>Total: <b>{summary.total_baris ?? 0}</b></span><span>Berhasil: <b className="text-green">{summary.baris_berhasil ?? 0}</b></span><span>Gagal: <b className="text-red">{summary.baris_gagal ?? errors.length}</b></span></div>
        {errors.length ? <DataTable columns={errorColumns} data={errors.map((row, index) => ({ ...row, id: row.baris ?? index }))} /> : <EmptyState title="Tidak ada baris gagal" description="Semua jadwal berhasil diproses." />}
      </Card>}
    </div>
  </Modal>;
}
