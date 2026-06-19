import { Box, Card, CardContent, LinearProgress, Stack, Tabs, Tab, Typography } from '@mui/material';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

/* ─── PeriodSwitcher ──────────────────────────────────────────────────────── */

/**
 * Period switcher tabs: Harian | Mingguan | Bulanan
 * Props: value ('daily'|'weekly'|'monthly'), onChange handler
 */
export const PeriodSwitcher = ({ value, onChange }) => (
  <Tabs
    value={value}
    onChange={(_, v) => onChange(v)}
    sx={{
      minHeight: 32,
      '& .MuiTab-root': { minHeight: 32, py: 0.5, fontSize: 12, fontWeight: 600 },
      '& .MuiTabs-indicator': { height: 2 },
    }}
  >
    <Tab label="Harian" value="daily" />
    <Tab label="Mingguan" value="weekly" />
    <Tab label="Bulanan" value="monthly" />
  </Tabs>
);

/* ─── SparklineChart ──────────────────────────────────────────────────────── */

/**
 * Tiny inline sparkline chart (no axes, no tooltip, just the line + filled area).
 * Props: data (array of numbers), color (string)
 */
export const SparklineChart = ({ data = [], color = '#6C4CF1' }) => {
  if (!data || data.length < 2) return null;
  const chartData = data.map((v, i) => ({ i, v }));
  return (
    <ResponsiveContainer width="100%" height={40}>
      <LineChart data={chartData}>
        <Line
          type="monotone"
          dataKey="v"
          stroke={color}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
};

/* ─── DonutChart ──────────────────────────────────────────────────────────── */

/**
 * Donut chart with legend.
 * Props:
 *   data   — array of { name: string, value: number, color: string }
 *   title  — optional card title
 */
export const DonutChart = ({ data = [], title }) => {
  const total = data.reduce((s, d) => s + (d.value || 0), 0);

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        {title && (
          <Typography variant="subtitle2" fontWeight={700} mb={1.5}>
            {title}
          </Typography>
        )}
        <ResponsiveContainer width="100%" height={160}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={72}
              paddingAngle={3}
              dataKey="value"
            >
              {data.map((entry, idx) => (
                <Cell key={idx} fill={entry.color || '#6C4CF1'} />
              ))}
            </Pie>
            <Tooltip
              formatter={(v) => [`${v}`, '']}
              contentStyle={{ fontSize: 12, borderRadius: 8 }}
            />
          </PieChart>
        </ResponsiveContainer>
        {/* Legend */}
        <Stack spacing={0.75} mt={1}>
          {data.map((item) => (
            <Stack key={item.name} direction="row" alignItems="center" spacing={1}>
              <Box
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  bgcolor: item.color || '#6C4CF1',
                  flexShrink: 0,
                }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }} noWrap>
                {item.name}
              </Typography>
              <Typography variant="caption" fontWeight={600}>
                {total > 0 ? Math.round((item.value / total) * 100) : 0}%
              </Typography>
            </Stack>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
};

/* ─── ProgressBarList ─────────────────────────────────────────────────────── */

/**
 * Horizontal progress bars for marketplace/platform breakdown.
 * Props: items — array of { label: string, value: number, total: number, color: string }
 */
export const ProgressBarList = ({ items = [], title }) => (
  <Card sx={{ height: '100%' }}>
    <CardContent>
      {title && (
        <Typography variant="subtitle2" fontWeight={700} mb={1.5}>
          {title}
        </Typography>
      )}
      <Stack spacing={1.5}>
        {items.map((item) => {
          const pct = item.total > 0 ? Math.min(100, Math.round((item.value / item.total) * 100)) : 0;
          return (
            <Box key={item.label}>
              <Stack direction="row" justifyContent="space-between" mb={0.4}>
                <Typography variant="caption" fontWeight={500}>
                  {item.label}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {item.value?.toLocaleString('id-ID')} ({pct}%)
                </Typography>
              </Stack>
              <LinearProgress
                variant="determinate"
                value={pct}
                sx={{
                  height: 8,
                  borderRadius: 4,
                  bgcolor: '#F3F4F6',
                  '& .MuiLinearProgress-bar': {
                    bgcolor: item.color || '#6C4CF1',
                    borderRadius: 4,
                  },
                }}
              />
            </Box>
          );
        })}
      </Stack>
    </CardContent>
  </Card>
);
