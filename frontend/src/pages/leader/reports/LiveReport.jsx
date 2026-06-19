import { Chip, Stack, Typography } from '@mui/material';
import DataTable from '../../../components/common/DataTable';
import LeaderLayout from '../../../components/layout/LeaderLayout';
import { liveSaleAPI } from '../../../services';

const fmtRp = (v) => `Rp ${(Number(v) || 0).toLocaleString('id-ID')}`;

const statusConfig = {
  completed: { label: 'Completed', color: '#22C55E', bg: '#F0FDF4' },
  pending:   { label: 'Pending',   color: '#F59E0B', bg: '#FFFBEB' },
  cancelled: { label: 'Cancelled', color: '#EF4444', bg: '#FEF2F2' },
};

const LiveReport = () => {
  const columns = [
    { field: 'sale_date', label: 'Tanggal' },
    { field: 'host_name', label: 'Host' },
    { field: 'platform_name', label: 'Platform' },
    { field: 'schedule_title', label: 'Judul Sesi' },
    {
      field: 'total_items',
      label: 'Total Unit',
      render: (r) => <Typography variant="body2" fontWeight={600}>{r.total_items || 0}</Typography>,
    },
    {
      field: 'total_amount',
      label: 'Total Penjualan',
      render: (r) => <Typography variant="body2" fontWeight={700}>{fmtRp(r.total_amount)}</Typography>,
    },
    {
      field: 'status',
      label: 'Status',
      render: (r) => {
        const cfg = statusConfig[r.status] || statusConfig.pending;
        return (
          <Chip
            label={cfg.label}
            size="small"
            sx={{ bgcolor: cfg.bg, color: cfg.color, fontWeight: 600, fontSize: 11 }}
          />
        );
      },
    },
  ];

  return (
    <LeaderLayout>
      <Stack spacing={2}>
        <Typography variant="h5" fontWeight={700}>Laporan Live</Typography>
        <DataTable
          title="Laporan Live"
          columns={columns}
          fetchData={liveSaleAPI.getAll}
          filterOptions={[
            {
              key: 'status',
              label: 'Status',
              options: [
                { value: 'completed', label: 'Completed' },
                { value: 'pending', label: 'Pending' },
                { value: 'cancelled', label: 'Cancelled' },
              ],
            },
          ]}
          exportFilename="laporan-live.csv"
        />
      </Stack>
    </LeaderLayout>
  );
};

export default LiveReport;
