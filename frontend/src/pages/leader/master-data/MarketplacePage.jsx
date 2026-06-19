import { Box, Card, CardContent, CircularProgress, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { masterAPI } from '../../../services';
import LeaderLayout from '../../../components/layout/LeaderLayout';

const MarketplacePage = () => {
  const [platforms, setPlatforms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    masterAPI.getAll()
      .then(r => setPlatforms(r.data.data.platforms || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <LeaderLayout>
      <Stack spacing={2}>
        <Typography variant="h5" fontWeight={700}>Platform Marketplace</Typography>
        <Card>
          <CardContent sx={{ p: 0 }}>
            <Box sx={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#F8F9FC', borderBottom: '1px solid #E5E7EB' }}>
                    {['ID', 'Nama Platform'].map(h => (
                      <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={2} style={{ padding: 24, textAlign: 'center' }}><CircularProgress size={24} /></td></tr>
                  ) : platforms.map(p => (
                    <tr key={p.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                      <td style={{ padding: '12px 16px', color: '#6B7280' }}>{p.id}</td>
                      <td style={{ padding: '12px 16px', fontWeight: 500 }}>{p.name}</td>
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

export default MarketplacePage;
