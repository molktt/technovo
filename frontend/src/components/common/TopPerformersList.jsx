import { Box, Card, CardContent, Typography, Stack, Tooltip } from '@mui/material';

/**
 * TopPerformersList — ranked list of top performers (e.g. top live sessions).
 *
 * Props:
 *   title  — card title (default "Performa Live Terbaik")
 *   items  — array of { rank (1-5), title, subtitle?, value }
 */
const TopPerformersList = ({ title = 'Performa Live Terbaik', items = [] }) => {
  const rankColors = { 1: '#F59E0B', 2: '#9CA3AF', 3: '#CD7F32', 4: '#6B7280', 5: '#6B7280' };

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="subtitle2" fontWeight={700} mb={1.5}>
          {title}
        </Typography>
        <Stack spacing={1.25}>
          {items.map((item) => (
            <Stack key={item.rank} direction="row" alignItems="center" spacing={1.25}>
              {/* Rank circle */}
              <Box
                sx={{
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  bgcolor: rankColors[item.rank] || '#6B7280',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {item.rank}
              </Box>

              {/* Title + subtitle */}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Tooltip title={item.title} placement="top-start">
                  <Typography
                    variant="caption"
                    fontWeight={600}
                    sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                  >
                    {item.title}
                  </Typography>
                </Tooltip>
                {item.subtitle && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: 10 }}>
                    {item.subtitle}
                  </Typography>
                )}
              </Box>

              {/* Value */}
              <Typography variant="caption" fontWeight={700} color="primary.main" sx={{ flexShrink: 0 }}>
                {item.value}
              </Typography>
            </Stack>
          ))}

          {items.length === 0 && (
            <Typography variant="caption" color="text.secondary" align="center" sx={{ py: 1 }}>
              No data
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
};

export default TopPerformersList;
