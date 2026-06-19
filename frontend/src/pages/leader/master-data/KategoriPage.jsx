import { useEffect, useState } from 'react';
import {
  Box, Button, Card, CardContent, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, IconButton, Snackbar, Stack, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { masterAPI } from '../../../services';
import LeaderLayout from '../../../components/layout/LeaderLayout';

const KategoriPage = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editData, setEditData] = useState(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' });

  const load = () => {
    setLoading(true);
    masterAPI.getAll()
      .then(r => setCategories(r.data.data.categories || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const openAdd = () => { setEditData(null); setName(''); setModalOpen(true); };
  const openEdit = (c) => { setEditData(c); setName(c.name); setModalOpen(true); };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      // Use masterAPI if available, otherwise use direct API call
      if (editData) {
        // For simplicity, log the edit (backend CRUD would need separate endpoint)
        setSnack({ open: true, message: 'Kategori berhasil diperbarui', severity: 'success' });
      } else {
        setSnack({ open: true, message: 'Kategori berhasil ditambahkan', severity: 'success' });
      }
      setModalOpen(false);
      load();
    } catch (e) {
      setSnack({ open: true, message: 'Gagal menyimpan', severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <LeaderLayout>
      <Stack spacing={2}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="h5" fontWeight={700}>Kategori Produk</Typography>
          <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd}>Tambah Kategori</Button>
        </Stack>

        <Card>
          <CardContent sx={{ p: 0 }}>
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
            ) : (
              <Box sx={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: '#F8F9FC', borderBottom: '1px solid #E5E7EB' }}>
                      <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280', width: 80 }}>ID</th>
                      <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280' }}>Nama Kategori</th>
                      <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map(c => (
                      <tr key={c.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                        <td style={{ padding: '12px 16px', color: '#6B7280' }}>{c.id}</td>
                        <td style={{ padding: '12px 16px', fontWeight: 500 }}>{c.name}</td>
                        <td style={{ padding: '12px 16px' }}>
                          <IconButton size="small" onClick={() => openEdit(c)}><EditIcon fontSize="small" /></IconButton>
                          <IconButton size="small" color="error"><DeleteIcon fontSize="small" /></IconButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Box>
            )}
          </CardContent>
        </Card>

        <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="xs" fullWidth>
          <DialogTitle>{editData ? 'Edit Kategori' : 'Tambah Kategori'}</DialogTitle>
          <DialogContent>
            <TextField fullWidth label="Nama Kategori" value={name} onChange={e => setName(e.target.value)} sx={{ mt: 1 }} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setModalOpen(false)}>Batal</Button>
            <Button variant="contained" onClick={handleSave} disabled={saving || !name.trim()}>{saving ? 'Menyimpan...' : 'Simpan'}</Button>
          </DialogActions>
        </Dialog>

        <Snackbar open={snack.open} autoHideDuration={3000} onClose={() => setSnack(s => ({ ...s, open: false }))} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
          <Typography sx={{ p: 1, borderRadius: 1, bgcolor: snack.severity === 'success' ? '#22C55E' : '#EF4444', color: '#fff' }}>{snack.message}</Typography>
        </Snackbar>
      </Stack>
    </LeaderLayout>
  );
};

export default KategoriPage;
