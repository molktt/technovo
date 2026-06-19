import { Box, Card, CardContent, Grid, Stack, Typography } from '@mui/material';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import PeopleIcon from '@mui/icons-material/People';
import InventoryIcon from '@mui/icons-material/Inventory';
import AssignmentReturnIcon from '@mui/icons-material/AssignmentReturn';
import { useEffect, useState } from 'react';
import { leaderBonusAPI } from '../../services';
import LeaderLayout from '../../components/layout/LeaderLayout';

const fmtRp = (v) => `Rp ${(Number(v) || 0).toLocaleString('id-ID')}`;

const SummaryCard = ({ title, value, icon, color }) => (
  <Card>
    <CardContent>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: 2.5,
            bgcolor: `${color}18`,
            color,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="body2" color="text.secondary">{title}</Typography>
          <Typography variant="h6" fontWeight={700}>{value}</Typography>
        </Box>
      </Stack>
    </CardContent>
  </Card>
);

// MOCK DATA — replace with real API call in Task 11
const MOCK_SUMMARY = {
  totalBonus: 8750000,
  totalHosts: 12,
  totalProductsSold: 3420,
  totalReturned: 47,
};

const MOCK_ITEMS = [
  { host_name: 'Budi Santoso', product_name: 'Lenovo IdeaPad Gaming', category_name: 'Laptop', units_sold_completed: 50, units_returned: 2, units_counted: 48, bonus_rate: 10000, total_bonus: 480000 },
  { host_name: 'Budi Santoso', product_name: 'ASUS Chromebook Flip', category_name: 'Chromebook', units_sold_completed: 30, units_returned: 0, units_counted: 30, bonus_rate: 3000, total_bonus: 90000 },
  { host_name: 'Siti Rahmaniah', product_name: 'HP Pavilion 15', category_name: 'Laptop', units_sold_completed: 40, units_returned: 1, units_counted: 39, bonus_rate: 10000, total_bonus: 390000 },
  { host_name: 'Siti Rahmaniah', product_name: 'Acer Chromebook Spin', category_name: 'Chromebook', units_sold_completed: 25, units_returned: 3, units_counted: 22, bonus_rate: 3000, total_bonus: 66000 },
  { host_name: 'Ahmad Wijaya', product_name: 'Dell Inspiron 14', category_name: 'Laptop', units_sold_completed: 35, units_returned: 0, units_counted: 35, bonus_rate: 10000, total_bonus: 350000 },
];

const BonusReport = () => {
  const [data, setData] = useState({ summary: MOCK_SUMMARY, items: MOCK_ITEMS });
  const [loading, setLoading] = useState(false);

  // Wire to real API in Task 11
  // useEffect(() => {
  //   setLoading(true);
  //   leaderBonusAPI.getCalculation().then(res => setData(res.data.data)).catch(console.error).finally(() => setLoading(false));
  // }, []);

  const { summary, items } = data;

  return (
    <LeaderLayout>
      <Stack spacing={2}>
        <Typography variant="h5" fontWeight={700}>Perhitungan Bonus Host</Typography>

        {/* Summary cards */}
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <SummaryCard title="Total Bonus Host" value={fmtRp(summary.totalBonus)} icon={<EmojiEventsIcon />} color="#10B981" />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <SummaryCard title="Total Host" value={summary.totalHosts} icon={<PeopleIcon />} color="#6C4CF1" />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <SummaryCard title="Total Terjual" value={summary.totalProductsSold} icon={<InventoryIcon />} color="#F59E0B" />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <SummaryCard title="Total Retur" value={summary.totalReturned} icon={<AssignmentReturnIcon />} color="#EF4444" />
          </Grid>
        </Grid>

        {/* Breakdown table */}
        <Card>
          <CardContent sx={{ p: 0 }}>
            <Box sx={{ px: 2, pt: 2, pb: 1 }}>
              <Typography variant="h6" fontWeight={700}>Rincian Bonus per Host</Typography>
            </Box>
            <Box sx={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#F8F9FC', borderBottom: '1px solid #E5E7EB' }}>
                    {['Host', 'Produk', 'Kategori', 'Terjual', 'Retur', 'Net', 'Rate', 'Bonus'].map(h => (
                      <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #F3F4F6' }}>
                      <td style={{ padding: '10px 16px', fontWeight: 500 }}>{item.host_name}</td>
                      <td style={{ padding: '10px 16px' }}>{item.product_name}</td>
                      <td style={{ padding: '10px 16px' }}>{item.category_name}</td>
                      <td style={{ padding: '10px 16px', textAlign: 'center' }}>{item.units_sold_completed}</td>
                      <td style={{ padding: '10px 16px', textAlign: 'center', color: '#EF4444' }}>{item.units_returned}</td>
                      <td style={{ padding: '10px 16px', textAlign: 'center', fontWeight: 700, color: '#22C55E' }}>{item.units_counted}</td>
                      <td style={{ padding: '10px 16px' }}>{fmtRp(item.bonus_rate)}</td>
                      <td style={{ padding: '10px 16px', fontWeight: 700, color: '#6C4CF1' }}>{fmtRp(item.total_bonus)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ background: '#F8F9FC', fontWeight: 700 }}>
                    <td colSpan={7} style={{ padding: '10px 16px', textAlign: 'right' }}>Total Bonus</td>
                    <td style={{ padding: '10px 16px', color: '#6C4CF1' }}>{fmtRp(items.reduce((s, i) => s + (i.total_bonus || 0), 0))}</td>
                  </tr>
                </tfoot>
              </table>
            </Box>
          </CardContent>
        </Card>
      </Stack>
    </LeaderLayout>
  );
};

export default BonusReport;
