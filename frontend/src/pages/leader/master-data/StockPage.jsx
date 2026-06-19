import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import LeaderLayout from '../../../components/layout/LeaderLayout';

const STOCK_DATA = [
  { sku: 'LP-001', name: 'Lenovo IdeaPad Gaming', category: 'Laptop', stock: 45, price: 12500000 },
  { sku: 'LP-002', name: 'HP Pavilion 15', category: 'Laptop', stock: 32, price: 11200000 },
  { sku: 'LP-003', name: 'ASUS ROG Zephyrus', category: 'Laptop', stock: 5, price: 18900000 },
  { sku: 'CB-001', name: 'Acer Chromebook Spin', category: 'Chromebook', stock: 68, price: 5400000 },
  { sku: 'CB-002', name: 'ASUS Chromebook Flip', category: 'Chromebook', stock: 41, price: 6200000 },
  { sku: 'AC-001', name: 'Mouse Gaming RGB', category: 'Aksesoris', stock: 120, price: 350000 },
  { sku: 'AC-002', name: 'Keyboard Mechanical', category: 'Aksesoris', stock: 0, price: 890000 },
];

const fmtRp = (v) => `Rp ${(v || 0).toLocaleString('id-ID')}`;

// MOCK DATA — wire to real API when endpoint exists
const StockPage = () => (
  <LeaderLayout>
    <Stack spacing={2}>
      <Typography variant="h5" fontWeight={700}>Stok Produk</Typography>
      <Card>
        <CardContent sx={{ p: 0 }}>
          <Box sx={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#F8F9FC', borderBottom: '1px solid #E5E7EB' }}>
                  {['SKU', 'Nama Produk', 'Kategori', 'Stok', 'Harga'].map(h => (
                    <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {STOCK_DATA.map((item, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #F3F4F6' }}>
                    <td style={{ padding: '12px 16px', color: '#6B7280' }}>{item.sku}</td>
                    <td style={{ padding: '12px 16px', fontWeight: 500 }}>{item.name}</td>
                    <td style={{ padding: '12px 16px' }}>{item.category}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{
                        fontWeight: 700,
                        color: item.stock === 0 ? '#EF4444' : item.stock < 10 ? '#F59E0B' : '#22C55E',
                      }}>
                        {item.stock}
                      </span>
                      {item.stock === 0 && <span style={{ fontSize: 11, color: '#EF4444', marginLeft: 8 }}>⚠ Out of stock</span>}
                    </td>
                    <td style={{ padding: '12px 16px' }}>{fmtRp(item.price)}</td>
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

export default StockPage;
