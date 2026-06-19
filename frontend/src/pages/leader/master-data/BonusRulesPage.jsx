import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle, IconButton,
  Snackbar, Stack, TextField, Typography,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import { leaderBonusAPI, masterAPI } from '../../../services';
import LeaderLayout from '../../../components/layout/LeaderLayout';

const fmtRp = (v) => `Rp ${(Number(v) || 0).toLocaleString('id-ID')}`;

const BonusRulesPage = () => {
  const [rules, setRules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editRule, setEditRule] = useState(null);
  const [formData, setFormData] = useState({ category_id: '', bonus_amount: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' });

  const loadRules = () => {
    setLoading(true);
    Promise.all([
      leaderBonusAPI.getRules(),
      masterAPI.getAll().then(r => setCategories(r.data.data.categories || [])),
    ])
      .then(([rulesRes]) => setRules(rulesRes.data.data || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadRules(); }, []);

  const openAdd = () => {
    setEditRule(null);
    setFormData({ category_id: '', bonus_amount: '', description: '' });
    setModalOpen(true);
  };

  const openEdit = (rule) => {
    setEditRule(rule);
    setFormData({ category_id: String(rule.category_id), bonus_amount: String(rule.bonus_amount), description: rule.description || '' });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!formData.category_id || !formData.bonus_amount) return;
    setSaving(true);
    try {
      const payload = { category_id: Number(formData.category_id), bonus_amount: Number(formData.bonus_amount), description: formData.description };
      if (editRule) {
        await leaderBonusAPI.updateRule(editRule.id, payload);
        setSnack({ open: true, message: 'Bonus rule updated', severity: 'success' });
      } else {
        await leaderBonusAPI.createRule(payload);
        setSnack({ open: true, message: 'Bonus rule created', severity: 'success' });
      }
      setModalOpen(false);
      loadRules();
    } catch (e) {
      setSnack({ open: true, message: 'Failed to save: ' + (e.response?.data?.message || e.message), severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this bonus rule?')) return;
    try {
      await leaderBonusAPI.deleteRule(id);
      setSnack({ open: true, message: 'Bonus rule deleted', severity: 'success' });
      loadRules();
    } catch (e) {
      setSnack({ open: true, message: 'Failed to delete', severity: 'error' });
    }
  };

  return (
    <LeaderLayout>
      <Stack spacing={2}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="h5" fontWeight={700}>Bonus Host — Aturan Bonus</Typography>
          <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd}>
            Tambah Aturan
          </Button>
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
                      {['Kategori', 'Bonus Rate', 'Deskripsi', 'Status', 'Aksi'].map(h => (
                        <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rules.length === 0 ? (
                      <tr><td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: '#6B7280' }}>No bonus rules found</td></tr>
                    ) : rules.map(rule => (
                      <tr key={rule.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                        <td style={{ padding: '12px 16px', fontWeight: 600 }}>{rule.category_name}</td>
                        <td style={{ padding: '12px 16px', color: '#6C4CF1', fontWeight: 700 }}>{fmtRp(rule.bonus_amount)} / unit</td>
                        <td style={{ padding: '12px 16px', color: '#6B7280' }}>{rule.description || '-'}</td>
                        <td style={{ padding: '12px 16px' }}>
                          <Chip
                            label={rule.is_active ? 'Active' : 'Inactive'}
                            size="small"
                            sx={{ bgcolor: rule.is_active ? '#F0FDF4' : '#FEF2F2', color: rule.is_active ? '#22C55E' : '#EF4444', fontWeight: 600 }}
                          />
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <IconButton size="small" onClick={() => openEdit(rule)}><EditIcon fontSize="small" /></IconButton>
                          <IconButton size="small" onClick={() => handleDelete(rule.id)}><DeleteIcon fontSize="small" color="error" /></IconButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Box>
            )}
          </CardContent>
        </Card>

        {/* Add/Edit Modal */}
        <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle>{editRule ? 'Edit Bonus Rule' : 'Tambah Bonus Rule'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} mt={1}>
              <TextField
                select
                fullWidth
                label="Kategori"
                value={formData.category_id}
                onChange={(e) => setFormData(f => ({ ...f, category_id: e.target.value }))}
              >
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </TextField>
              <TextField
                fullWidth
                type="number"
                label="Bonus Rate (Rp per unit)"
                value={formData.bonus_amount}
                onChange={(e) => setFormData(f => ({ ...f, bonus_amount: e.target.value }))}
              />
              <TextField
                fullWidth
                label="Deskripsi (opsional)"
                value={formData.description}
                onChange={(e) => setFormData(f => ({ ...f, description: e.target.value }))}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setModalOpen(false)}>Batal</Button>
            <Button variant="contained" onClick={handleSave} disabled={saving || !formData.category_id || !formData.bonus_amount}>
              {saving ? 'Saving...' : 'Simpan'}
            </Button>
          </DialogActions>
        </Dialog>

        <Snackbar
          open={snack.open}
          autoHideDuration={3000}
          onClose={() => setSnack(s => ({ ...s, open: false }))}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          <Alert severity={snack.severity} onClose={() => setSnack(s => ({ ...s, open: false }))}>
            {snack.message}
          </Alert>
        </Snackbar>
      </Stack>
    </LeaderLayout>
  );
};

export default BonusRulesPage;
