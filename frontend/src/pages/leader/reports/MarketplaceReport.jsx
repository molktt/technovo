import { Chip, Stack, Typography } from '@mui/material';
import DataTable from '../../../components/common/DataTable';
import LeaderLayout from '../../../components/layout/LeaderLayout';
import { orderAPI } from '../../../services';

const fmtRp = (v) => `Rp ${(Number(v) || 0).toLocaleString('id-ID')}`;

const statusConfig = {
  delivered:  { label: 'Delivered',  color: '#22C55E', bg: '#F0FDF4' },
  shipped:    { label: 'Shipped',    color: '#3B82F6', bg: '#EFF6FF' },
  processing: { label: 'Processing', color: '#F59E0B', bg: '#FFFBEB' },
  cancelled:  { label: 'Cancelled',  color: '#EF4444', bg: '#FEF2F2' },
};

const MarketplaceReport = () => {
  const columns = [
    { field: 'order_date', label: 'Tanggal' },
    { field: 'order_number', label: 'Order Number' },
    { field: 'platform_name', label: 'Marketplace' },
    {
      field: 'customer_name',
      label: 'Pelanggan',
      render: (r) => <Typography variant="body2">{r.customer_name || '-'}</Typography>,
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
        const cfg = statusConfig[r.status] || { label: r.status, color: '#6B7280', bg: '#F9FAFB' };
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
        <Typography variant="h5" fontWeight={700}>Laporan Marketplace</Typography>
        <DataTable
          title="Laporan Marketplace"
          columns={columns}
          fetchData={orderAPI.getAll}
          filterOptions={[
            {
              key: 'status',
              label: 'Status',
              options: [
                { value: 'delivered', label: 'Delivered' },
                { value: 'shipped', label: 'Shipped' },
                { value: 'processing', label: 'Processing' },
                { value: 'cancelled', label: 'Cancelled' },
              ],
            },
          ]}
          exportFilename="laporan-marketplace.csv"
        />
      </Stack>
    </LeaderLayout>
  );
};

export default MarketplaceReport;
