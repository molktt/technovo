import ExcelJS from 'exceljs';
import { keySku } from './normalize.js';

export function buatSkuMap(entries = []) {
  const map = new Map();
  for (const row of entries) {
    const from = keySku(row.sku_marketplace); const to = String(row.kode_sku ?? '').trim();
    if (from && to) map.set(from, to);
  }
  return map;
}

export async function bacaSkuMap(buffer) {
  if (!buffer) return new Map();
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buffer);
  const ws = wb.worksheets[0];
  if (!ws || wb.worksheets.length > 1 || ws.actualRowCount > 20001) throw new Error('File pemetaan SKU tidak valid atau terlalu besar');
  const headers = ws.getRow(1).values.slice(1).map(v => String(v ?? '').trim().toLowerCase());
  const a = headers.indexOf('sku_marketplace'); const b = headers.indexOf('kode_sku');
  if (a < 0 || b < 0) throw new Error('Kolom sku_marketplace dan kode_sku wajib ada pada pemetaan');
  const entries = [];
  for (let r = 2; r <= ws.actualRowCount; r++) entries.push({ sku_marketplace: ws.getRow(r).getCell(a + 1).text, kode_sku: ws.getRow(r).getCell(b + 1).text });
  return buatSkuMap(entries);
}

export function templateSkuMap() {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('pemetaan_sku');
  ws.addRow(['sku_marketplace', 'kode_sku']);
  return wb.xlsx.writeBuffer();
}

export function resolveSku(value, map) { return map?.get(keySku(value)) || String(value ?? '').trim(); }
