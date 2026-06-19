import {
  Box, Card, CardContent, Chip, Stack, Typography,
} from '@mui/material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import RemoveIcon from '@mui/icons-material/Remove';
import {
  ResponsiveContainer, LineChart, Line,
} from 'recharts';

/**
 * StatCard — displays a metric with icon, value, % change badge, and sparkline.
 *
 * Props:
 *   title        — label text (string)
 *   value        — main metric value (number or string)
 *   icon         — MUI icon element
 *   color        — primary accent color (default #6C4CF1)
 *   change       — percent change vs previous period (number, e.g. 12.5)
 *   sparklineData — array of numbers for mini chart, e.g. [10, 15, 12, 18]
 *   sparklineColor — color of sparkline (defaults to color prop)
 */
const StatCard = ({
  title,
  value,
  icon,
  color = '#6C4CF1',
  change,
  sparklineData,
  sparklineColor,
}) => {
  const isPositive = change > 0;
  const isNegative = change < 0;
  const isNeutral = change === 0 || change == null;

  const badgeColor = isPositive ? '#22C55E' : isNegative ? '#EF4444' : '#6B7280';
  const BadgeIcon = isPositive ? TrendingUpIcon : isNegative ? TrendingDownIcon : RemoveIcon;

  const sparkColor = sparklineColor || color;

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {/* Top row: icon box + change badge */}
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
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
              flexShrink: 0,
            }}
          >
            {icon}
          </Box>
          {change != null && (
            <Chip
              icon={<BadgeIcon sx={{ fontSize: 14 }} />}
              label={`${change > 0 ? '+' : ''}${change}%`}
              size="small"
              sx={{
                bgcolor: `${badgeColor}18`,
                color: badgeColor,
                fontWeight: 600,
                fontSize: 12,
                height: 24,
                '& .MuiChip-icon': { color: badgeColor },
              }}
            />
          )}
        </Stack>

        {/* Middle: label + value */}
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.25 }}>
            {title}
          </Typography>
          <Typography variant="h5" fontWeight={700} sx={{ lineHeight: 1.2 }}>
            {typeof value === 'number' ? value.toLocaleString('id-ID') : value}
          </Typography>
        </Box>

        {/* Bottom: sparkline */}
        {sparklineData && sparklineData.length > 1 && (
          <Box sx={{ mt: 'auto', pt: 1 }}>
            <ResponsiveContainer width="100%" height={36}>
              <LineChart data={sparklineData.map((v, i) => ({ i, v }))}>
                <Line
                  type="monotone"
                  dataKey="v"
                  stroke={sparkColor}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default StatCard;
