import { Chip, Stack, Typography } from '@mui/material';
import DataTable from '../../../components/common/DataTable';
import LeaderLayout from '../../../components/layout/LeaderLayout';
import { returnAPI } from '../../../services';

const statusConfig = {
  approved:  { label: 'Approved',  color: '#22C55E', bg: '#F0FDF4' },
  pending:   { label: 'Pending',   color: '#F59E0B', bg: '#FFFBEB' },
  rejected:  { label: 'Rejected',  color: '#EF4444', bg: '#FEF2F2' },
};

const ReturnReport = () => {
  const columns = [
    { field: 'return_date', label: 'Tanggal' },
    { field: 'order_number', label: 'Order ID' },
    { field: 'product_name', label: 'Produk' },
    {
      field: 'quantity',
      label: 'Jumlah',
      render: (r) => <Typography variant="body2" fontWeight={600}>{r.quantity || 0} unit</Typography>,
    },
    {
      field: 'reason',
      label: 'Alasan',
      render: (r) => (
        <Typography variant="body2" sx={{ maxWidth: 200 }} noWrap>
          {r.reason || '-'}
        </Typography>
      ),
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
        <Typography variant="h5" fontWeight={700}>Laporan Retur</Typography>
        <DataTable
          title="Laporan Retur"
          columns={columns}
          fetchData={returnAPI.getAll}
          filterOptions={[
            {
              key: 'status',
              label: 'Status',
              options: [
                { value: 'approved', label: 'Approved' },
                { value: 'pending', label: 'Pending' },
                { value: 'rejected', label: 'Rejected' },
              ],
            },
          ]}
          exportFilename="laporan-retur.csv"
        />
      </Stack>
    </LeaderLayout>
  );
};

export default ReturnReport;
