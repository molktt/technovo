import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import LeaderLayout from '../../../components/layout/LeaderLayout';

const KONDISI_DATA = [
  { id: 1, name: 'Baru', description: 'Produk baru, segel pabrik, garansi penuh' },
  { id: 2, name: 'Like New', description: 'Produk bekas seperti baru, jarang digunakan, tanpa cacat' },
  { id: 3, name: 'Second', description: 'Produk bekas, kondisi baik, fungsi normal' },
];

const KondisiPage = () => (
  <LeaderLayout>
    <Stack spacing={2}>
      <Typography variant="h5" fontWeight={700}>Kondisi Produk</Typography>
      <Card>
        <CardContent sx={{ p: 0 }}>
          <Box sx={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#F8F9FC', borderBottom: '1px solid #E5E7EB' }}>
                  {['ID', 'Nama Kondisi', 'Deskripsi'].map(h => (
                    <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {KONDISI_DATA.map(k => (
                  <tr key={k.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                    <td style={{ padding: '12px 16px', color: '#6B7280' }}>{k.id}</td>
                    <td style={{ padding: '12px 16px', fontWeight: 600 }}>{k.name}</td>
                    <td style={{ padding: '12px 16px', color: '#6B7280' }}>{k.description}</td>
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

export default KondisiPage;
