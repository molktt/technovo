import { parseAngka, parseTanggal } from '../import.parser.js';

export { parseAngka, parseTanggal };

export function keySku(value) {
  return String(value ?? '').trim().replace(/\s+/g, '').toLocaleLowerCase('id-ID');
}

export function parseMarketplaceDate(value, format = 'auto') {
  if (value instanceof Date) {
    const date = parseTanggal(value);
    if (!date) return null;
    return `${date} ${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}:${String(value.getSeconds()).padStart(2, '0')}`;
  }
  if (typeof value !== 'string') return parseTanggal(value);
  const s = value.trim();
  const dmy = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!dmy) {
    const date = parseTanggal(s);
    if (!date) return null;
    const time = s.match(/(?:T|\s)(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    return time ? `${date} ${String(time[1]).padStart(2, '0')}:${time[2]}:${time[3] || '00'}` : date;
  }
  const [, a, b, y, hh = '00', mm = '00', ss = '00'] = dmy;
  const first = Number(a); const second = Number(b); const year = Number(y);
  if (Number(hh) > 23 || Number(mm) > 59 || Number(ss) > 59) return null;
  const day = format === 'mdy' ? second : first;
  const month = format === 'mdy' ? first : second;
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} ${String(hh).padStart(2, '0')}:${mm}:${ss}`;
}

export function cellValue(cell) {
  const v = cell?.value;
  if (v === null || v === undefined) return null;
  if (v && typeof v === 'object' && 'text' in v) return v.text;
  if (v && typeof v === 'object' && v.richText) return v.richText.map(x => x.text).join('');
  if (v && typeof v === 'object' && 'result' in v) return v.result;
  return v;
}

export function safeUsername(value) {
  const s = String(value ?? '').trim();
  return s ? `${s.slice(0, 3)}***` : '***';
}
