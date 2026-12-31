import React from 'react';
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
  PieChart,
  Pie,
  ReferenceLine,
  LabelList,
  RadarChart as RadarChartBase,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from 'recharts';

const COLORS = {
  primary: '#6D45C9',
  orange: '#F97316',
  green: '#10B981',
  red: '#EF4444',
  purple: '#8B5CF6',
  pink: '#EC4899',
  cyan: '#06B6D4',
  yellow: '#F59E0B',
};

// Urutan warna seri grafik batang bertumpuk
const WARNA_SERIE = [
  COLORS.primary,
  COLORS.orange,
  COLORS.green,
  COLORS.cyan,
  COLORS.purple,
  COLORS.pink,
  COLORS.yellow,
  COLORS.red,
];

/**
 * Tooltip kustom untuk AreaChart.
 * Urutan item: Live terlebih dahulu (sesuai legenda).
 */
export function AreaChartTooltip({ active, payload, label, valueFormatter }) {
  if (!active || !payload?.length) return null;
  // Urutkan: Live dulu, Marketplace kemudian (sesuai urutan legenda)
  const sorted = [...payload].sort((a) => (a.name === 'Live' ? -1 : 1));
  return (
    <div className="min-w-[140px] rounded-lg border border-border bg-white p-3 shadow-lg">
      <p className="mb-2 text-xs text-gray-500">{label}</p>
      {sorted.map((x, i) => (
        <div key={i} className="flex gap-2 text-sm">
          <span style={{ color: x.color }}>●</span>
          <span>{x.name}:</span>
          <b>
            {valueFormatter
              ? valueFormatter(x.value)
              : `Rp ${Math.round(Number(x.value || 0) / 1000000).toLocaleString('id-ID')}`}
          </b>
        </div>
      ))}
    </div>
  );
}

/**
 * AreaTrendChart - grafik tren dengan dua seri area
 */
export function AreaTrendChart({
  data = [],
  dataKey1 = 'marketplace',
  dataKey2 = 'live',
  name1 = 'Marketplace',
  name2 = 'Live',
  xKey = 'bulan',
  height = 270,
  yFormatter = (v) => `Rp ${Math.round(v / 1000000).toLocaleString('id-ID')}`,
  valueFormatter,
}) {
  const lastIdx = data.length - 1;

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="marketFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={COLORS.primary} stopOpacity={0.16} />
              <stop offset="95%" stopColor={COLORS.primary} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="liveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={COLORS.orange} stopOpacity={0.14} />
              <stop offset="95%" stopColor={COLORS.orange} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DE" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 11, fill: '#9CA3AF' }}
            axisLine={{ stroke: '#EAE5DE' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#9CA3AF' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={yFormatter}
          />
          <Tooltip content={<AreaChartTooltip valueFormatter={valueFormatter} />} />
          {/* Titik hanya di ujung kanan (last point) */}
          <Area
            type="monotone"
            dataKey={dataKey2}
            name={name2}
            stroke={COLORS.orange}
            strokeWidth={2}
            fill="url(#liveFill)"
            dot={({ index }) => (index === lastIdx ? <circle key={index} r={3} fill={COLORS.orange} /> : null)}
            activeDot={{ r: 5 }}
          />
          <Area
            type="monotone"
            dataKey={dataKey1}
            name={name1}
            stroke={COLORS.primary}
            strokeWidth={2}
            fill="url(#marketFill)"
            dot={({ index }) => (index === lastIdx ? <circle key={index} r={3} fill={COLORS.primary} /> : null)}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
      {/* Dot di ujung kanan setiap seri */}
      {lastIdx >= 0 && (
        <div className="mt-2 flex justify-center gap-5 text-[11px] text-gray-500">
          <span>
            <i className="mr-1 inline-block h-2 w-2 rounded-full bg-orange" />
            {name2}
          </span>
          <span>
            <i className="mr-1 inline-block h-2 w-2 rounded-full bg-primary" />
            {name1}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * GrowthBarChart - batang pertumbuhan dengan warna positif/negatif
 */
export function GrowthBarChart({
  data = [],
  valueKey = 'pertumbuhan',
  labelKey = 'minggu',
  height = 200,
  showZeroLine = true,
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DE" vertical={false} />
          <XAxis
            dataKey={labelKey}
            tick={{ fontSize: 10, fill: '#9CA3AF' }}
            axisLine={{ stroke: '#EAE5DE' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#9CA3AF' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip
            formatter={(value) => [`${value?.toFixed(1)}%`, 'Pertumbuhan']}
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #EAE5DE',
              borderRadius: '8px',
              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.07)',
            }}
          />
          {showZeroLine && <ReferenceLine y={0} stroke="#9CA3AF" />}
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
    </div>
  );
}

/**
 * GroupedBarChart - batang grouped untuk perbandingan
 */
export function GroupedBarChart({
  data = [],
  keys = [],
  names = [],
  xKey = 'label',
  height = 280,
  yFormatter = (v) => `Rp ${Math.round(v / 1000000).toLocaleString('id-ID')}`,
  tooltipFormatter,
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DE" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 10, fill: '#9CA3AF' }}
            axisLine={{ stroke: '#EAE5DE' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#9CA3AF' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={yFormatter}
          />
          <Tooltip
            formatter={(value, name) => [tooltipFormatter ? tooltipFormatter(value) : value?.toLocaleString('id-ID'), name]}
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #EAE5DE',
              borderRadius: '8px',
              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.07)',
            }}
          />
          {keys.map((key, i) => (
            <Bar
              key={key}
              dataKey={key}
              name={names[i]}
              fill={WARNA_SERIE[i % WARNA_SERIE.length]}
              radius={[4, 4, 0, 0]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
      <div className="mt-2 flex justify-center gap-5 text-[11px] text-gray-500">
        {names.map((name, i) => (
          <span key={name}>
            <i
              className="mr-1 inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: WARNA_SERIE[i % WARNA_SERIE.length] }}
            />
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * DonutChart - pie chart dengan hole di tengah
 */
export function DonutChart({
  data = [],
  dataKey = 'value',
  nameKey = 'name',
  height = 280,
  innerRadius = 60,
  outerRadius = 100,
  colors = Object.values(COLORS),
  legendItems = null,
}) {
  const total = data.reduce((sum, item) => sum + (Number(item[dataKey]) || 0), 0);

  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey={dataKey}
              nameKey={nameKey}
              cx="50%"
              cy="50%"
              innerRadius={innerRadius}
              outerRadius={outerRadius}
              paddingAngle={2}
            >
              {data.map((_, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={colors[index % colors.length]}
                />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => [value?.toLocaleString('id-ID'), '']}
              contentStyle={{
                backgroundColor: 'white',
                border: '1px solid #EAE5DE',
                borderRadius: '8px',
                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.07)',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      {/* Legenda */}
      {legendItems ? (
        <div className="mt-3 grid gap-x-6 gap-y-1 text-xs text-gray-600 sm:grid-cols-2 lg:grid-cols-3">
          {legendItems.map((item) => (
            <span key={item.name} className="flex items-center gap-2">
              <i
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="truncate">{item.name}</span>
              <b className="ml-auto text-gray-800">{item.value}</b>
            </span>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 mt-2 text-[11px] text-gray-500">
          {data.map((item, index) => {
            const percentage = total > 0 ? ((Number(item[dataKey]) || 0) / total * 100).toFixed(1) : 0;
            return (
              <span key={item[nameKey]} className="flex items-center gap-1.5">
                <i
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: colors[index % colors.length] }}
                />
                {item[nameKey]} ({percentage}%)
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Tick sumbu nilai yang dibulatkan ke bilangan bulat.
 *
 * Nilai seperti 1,65 atau 4,95 bikin sumbu sulit dibaca, jadi tick dipilih
 * dari langkah bulat (1, 2, 5, 10, ...) yang menutupi nilai maksimum.
 * @param {number} maksNilai - Nilai maksimum pada sumbu
 * @param {number} jumlahTick - Perkiraan jumlah tick yang diinginkan
 * @returns {number[]} Tick bulat, mulai dari 0
 */
export function tickBulat(maksNilai, jumlahTick = 5) {
  const maks = Number(maksNilai) || 0;
  if (maks <= 0) return [0, 1];

  const langkahAwal = maks / Math.max(1, jumlahTick);
  const magnitudo = 10 ** Math.floor(Math.log10(langkahAwal));
  const normalisasi = langkahAwal / magnitudo;
  const langkah =
    (normalisasi <= 1 ? 1 : normalisasi <= 2 ? 2 : normalisasi <= 5 ? 5 : 10) * magnitudo;

  const atas = Math.ceil(maks / langkah) * langkah;
  const ticks = [];
  for (let nilai = 0; nilai <= atas + langkah / 2; nilai += langkah) {
    ticks.push(Number(nilai.toFixed(6)));
  }
  return ticks;
}

/**
 * HorizontalBarChart - batang horizontal untuk ranking
 * colors: array warna per batang (opsional), dipakai saat tiap bar punya warna sendiri
 */
export function HorizontalBarChart({
  data = [],
  dataKey = 'value',
  labelKey = 'label',
  height = 300,
  color = COLORS.primary,
  colors = null,
  showValue = false,
  tickFormatter = null,
  valueFormatter = null,
  labelWidth = 120,
  labelFormatter = null,
  domain = null,
  ticks = null,
  tooltipFormatter = null,
  barSize = 20,
  tickFontSize = 11,
  labelFontSize = 12,
  // Animasi dimatikan: pada Recharts batang hanya digambar setelah animasi
  // selesai, sehingga batang bisa tertinggal kosong
  isAnimationActive = false,
}) {
  const maxValue = Math.max(...data.map((d) => Number(d[dataKey]) || 0), 1);

  // Tick bulat dipakai bila sumbu tidak diberi domain atau tick sendiri
  const tickOtomatis = ticks && ticks.length ? ticks : tickBulat(maxValue);
  const domainOtomatis = domain || [0, tickOtomatis[tickOtomatis.length - 1]];

  return (
    <div className="w-full min-w-0" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: showValue ? 36 : 16, left: 0, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DE" horizontal={false} />
          <XAxis
            type="number"
            domain={domainOtomatis}
            ticks={tickOtomatis}
            tick={{ fontSize: tickFontSize, fill: '#9CA3AF' }}
            axisLine={{ stroke: '#EAE5DE' }}
            tickLine={false}
            tickFormatter={tickFormatter || undefined}
          />
          <YAxis
            type="category"
            dataKey={labelKey}
            tick={{ fontSize: labelFontSize, fill: '#6B7280' }}
            axisLine={false}
            tickLine={false}
            width={labelWidth}
            tickFormatter={labelFormatter || undefined}
          />
          <Tooltip
            formatter={(value, name, entry) =>
              tooltipFormatter
                ? tooltipFormatter(value, entry?.payload || {})
                : [valueFormatter ? valueFormatter(value) : value?.toLocaleString('id-ID'), '']
            }
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #EAE5DE',
              borderRadius: '8px',
              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.07)',
            }}
          />
          <Bar dataKey={dataKey} fill={color} radius={[0, 4, 4, 0]} barSize={barSize} isAnimationActive={isAnimationActive}>
            {colors && data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
            ))}
            {showValue && (
              <LabelList
                dataKey={dataKey}
                position="right"
                content={(props) => {
                  const { x, y, width, height, value } = props;
                  return (
                    <text
                      x={x + width + 6}
                      y={y + height / 2}
                      dy={4}
                      textAnchor="start"
                      fill="#6B7280"
                      fontSize={11}
                    >
                      {valueFormatter ? valueFormatter(value) : value}
                    </text>
                  );
                }}
              />
            )}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * RadarChart - grafik radar untuk karakteristik per kelompok
 * data: [{ subject: 'Frekuensi', [namaSeri]: 4.5, ... }]
 */
export function RadarChart({
  data = [],
  nameKey = 'subject',
  series = [],
  height = 320,
  domain = [0, 5],
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChartBase data={data} outerRadius="72%">
          <PolarGrid stroke="#EAE5DE" />
          <PolarAngleAxis
            dataKey={nameKey}
            tick={{ fontSize: 11, fill: '#6B7280' }}
          />
          <PolarRadiusAxis
            domain={domain}
            tick={{ fontSize: 10, fill: '#9CA3AF' }}
            axisLine={false}
          />
          <Tooltip
            formatter={(value) => [Number(value).toLocaleString('id-ID'), '']}
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #EAE5DE',
              borderRadius: '8px',
              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.07)',
            }}
          />
          {series.map((s) => (
            <Radar
              key={s.key}
              name={s.name}
              dataKey={s.key}
              stroke={s.color || COLORS.primary}
              fill={s.color || COLORS.primary}
              fillOpacity={0.15}
            />
          ))}
        </RadarChartBase>
      </ResponsiveContainer>
      {series.length > 0 && (
        <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-gray-500">
          {series.map((s) => (
            <span key={s.key}>
              <i
                className="mr-1 inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: s.color || COLORS.primary }}
              />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export { COLORS };
