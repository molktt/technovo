import { Box, Card, CardContent, Typography, Stack, Link } from '@mui/material';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import ArrowReturnIcon from '@mui/icons-material/AssignmentReturn';
import WarningIcon from '@mui/icons-material/Warning';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import FiberNewIcon from '@mui/icons-material/FiberNew';

/**
 * NotificationFeed — scrollable notification activity list.
 *
 * Props:
 *   items      — array of { id, type, title, message, created_at }
 *   onViewAll  — optional callback for "Lihat Semua" link
 *
 * type values: 'return' | 'low_stock' | 'live_completed' | 'new_order' | 'bonus_paid'
 */
const typeConfig = {
  return:        { icon: ArrowReturnIcon, color: '#EF4444', bg: '#FEF2F2' },
  low_stock:     { icon: WarningIcon,     color: '#F59E0B', bg: '#FFFBEB' },
  live_completed:{ icon: CheckCircleIcon,  color: '#22C55E', bg: '#F0FDF4' },
  new_order:     { icon: FiberNewIcon,    color: '#6C4CF1', bg: '#F5F3FF' },
  bonus_paid:    { icon: ShoppingCartIcon, color: '#6C4CF1', bg: '#F5F3FF' },
};

const timeAgo = (dateStr) => {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}j ago`;
  const days = Math.floor(hrs / 24);
  return `${days}h ago`;
};

const NotificationFeed = ({ items = [], onViewAll }) => (
  <Card sx={{ height: '100%' }}>
    <CardContent>
      <Typography variant="subtitle2" fontWeight={700} mb={1.5}>
        Notifikasi Terbaru
      </Typography>

      <Box
        sx={{
          maxHeight: 300,
          overflowY: 'auto',
          '&::-webkit-scrollbar': { width: 4 },
          '&::-webkit-scrollbar-thumb': { bgcolor: '#E5E7EB', borderRadius: 2 },
        }}
      >
        <Stack spacing={1.25}>
          {items.map((item) => {
            const cfg = typeConfig[item.type] || typeConfig.new_order;
            const Icon = cfg.icon;
            return (
              <Stack key={item.id} direction="row" alignItems="flex-start" spacing={1.25}>
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    bgcolor: cfg.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon sx={{ fontSize: 16, color: cfg.color }} />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography
                    variant="caption"
                    fontWeight={600}
                    sx={{ display: 'block', mb: 0.1 }}
                  >
                    {item.title}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{
                      display: 'block',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      fontSize: 11,
                    }}
                  >
                    {item.message}
                  </Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, fontSize: 10, mt: 0.25 }}>
                  {timeAgo(item.created_at)}
                </Typography>
              </Stack>
            );
          })}

          {items.length === 0 && (
            <Typography variant="caption" color="text.secondary" align="center" sx={{ py: 2 }}>
              Tidak ada notifikasi
            </Typography>
          )}
        </Stack>
      </Box>

      {onViewAll && (
        <Link
          component="button"
          variant="caption"
          onClick={onViewAll}
          sx={{ mt: 1, display: 'block', textAlign: 'right', fontWeight: 600, cursor: 'pointer' }}
        >
          Lihat Semua
        </Link>
      )}
    </CardContent>
  </Card>
);

export default NotificationFeed;
