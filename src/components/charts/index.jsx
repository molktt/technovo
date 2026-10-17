import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from 'recharts';

const COLORS = {
  primary: '#6D45C9',
  orange: '#F97316',
  green: '#10B981',
  red: '#EF4444',
  gray: '#9CA3AF',
};

// Custom tooltip for area chart
export function AreaChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="bg-white border border-border rounded-lg shadow-lg p-3 min-w-[140px]">
      <p className="text-xs text-gray-500 mb-2">{label}</p>
      {payload.map((item, index) => (
        <div key={index} className="flex items-center gap-2 text-sm">
          <div
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: item.color }}
          />
          <span className="text-gray-600">{item.name}:</span>
          <span className="font-medium text-gray-800">
            {item.value?.toLocaleString('id-ID')}
          </span>
        </div>
      ))}
    </div>
  );
}

export function AreaTrendChart({
  data = [],
  dataKey1 = 'marketplace',
  dataKey2 = 'live',
  name1 = 'Marketplace',
  name2 = 'Live',
  xKey = 'bulan',
}) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="colorMarketplace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={COLORS.primary} stopOpacity={0.15} />
            <stop offset="95%" stopColor={COLORS.primary} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="colorLive" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={COLORS.orange} stopOpacity={0.15} />
            <stop offset="95%" stopColor={COLORS.orange} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
        <XAxis
          dataKey={xKey}
          tick={{ fontSize: 12, fill: '#9CA3AF' }}
          axisLine={{ stroke: '#E5E7EB' }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 12, fill: '#9CA3AF' }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `${(v / 1000000).toFixed(0)}jt`}
        />
        <Tooltip content={<AreaChartTooltip />} />
        <Area
          type="monotone"
          dataKey={dataKey1}
          name={name1}
          stroke={COLORS.primary}
          strokeWidth={2}
          fill="url(#colorMarketplace)"
          dot={{ fill: COLORS.primary, strokeWidth: 0, r: 4 }}
          activeDot={{ r: 6, strokeWidth: 0 }}
        />
        <Area
          type="monotone"
          dataKey={dataKey2}
          name={name2}
          stroke={COLORS.orange}
          strokeWidth={2}
          fill="url(#colorLive)"
          dot={{ fill: COLORS.orange, strokeWidth: 0, r: 4 }}
          activeDot={{ r: 6, strokeWidth: 0 }}
        />
        <div className="flex justify-center gap-6 mt-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS.primary }} />
            <span className="text-xs text-gray-500">{name1}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS.orange }} />
            <span className="text-xs text-gray-500">{name2}</span>
          </div>
        </div>
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function GrowthBarChart({ data = [], valueKey = 'pertumbuhan', labelKey = 'minggu' }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <XAxis
          dataKey={labelKey}
          tick={{ fontSize: 12, fill: '#9CA3AF' }}
          axisLine={{ stroke: '#E5E7EB' }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 12, fill: '#9CA3AF' }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip
          formatter={(value) => [`${value}%`, 'Pertumbuhan']}
          contentStyle={{
            backgroundColor: 'white',
            border: '1px solid #E5E7EB',
            borderRadius: '8px',
          }}
        />
        <Bar dataKey={valueKey} radius={[4, 4, 0, 0]}>
          {data.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill={entry[valueKey] >= 0 ? COLORS.primary : COLORS.red}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GroupedBarChart({
  data = [],
  keys = [],
  names = [],
  xKey = 'label',
}) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <XAxis
          dataKey={xKey}
          tick={{ fontSize: 12, fill: '#9CA3AF' }}
          axisLine={{ stroke: '#E5E7EB' }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 12, fill: '#9CA3AF' }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'white',
            border: '1px solid #E5E7EB',
            borderRadius: '8px',
          }}
        />
        {keys.map((key, i) => (
          <Bar
            key={key}
            dataKey={key}
            name={names[i]}
            fill={i === 0 ? COLORS.primary : COLORS.orange}
            radius={[4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
