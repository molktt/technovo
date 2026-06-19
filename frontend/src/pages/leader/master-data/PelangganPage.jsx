import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { masterAPI } from '../../../services';
import LeaderLayout from '../../../components/layout/LeaderLayout';

const PelangganPage = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    masterAPI.getAll()
      .then(r => setCustomers(r.data.data.customers || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <LeaderLayout>
      <Stack spacing={2}>
        <Typography variant="h5" fontWeight={700}>Pelanggan</Typography>
        <Card>
          <CardContent sx={{ p: 0 }}>
            <Box sx={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#F8F9FC', borderBottom: '1px solid #E5E7EB' }}>
                    {['Nama', 'Email', 'Telepon', 'Alamat'].map(h => (
                      <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={4} style={{ padding: 24, textAlign: 'center' }}>Loading...</td></tr>
                  ) : customers.length === 0 ? (
                    <tr><td colSpan={4} style={{ padding: 24, textAlign: 'center', color: '#6B7280' }}>No data</td></tr>
                  ) : customers.map(c => (
                    <tr key={c.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                      <td style={{ padding: '12px 16px', fontWeight: 500 }}>{c.name}</td>
                      <td style={{ padding: '12px 16px', color: '#6B7280' }}>{c.email || '-'}</td>
                      <td style={{ padding: '12px 16px', color: '#6B7280' }}>{c.phone || '-'}</td>
                      <td style={{ padding: '12px 16px', color: '#6B7280', maxWidth: 200 }}>{c.address || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Box>
          </CardContent>
        </Card>
      </Stack>
    </LeaderLayout>
  );
};

export default PelangganPage;
