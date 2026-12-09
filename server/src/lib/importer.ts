import ExcelJS from 'exceljs';
import { bad } from './errors.js';

const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, ' ').trim();

const HEADERS: Record<string, string[]> = {
  full_name: ['nom', 'nom complet', 'nom et prenom', 'prenom nom', 'name', 'full name', 'participant', 'candidat', 'الاسم'],
  order_no: ['ordre', 'passage', 'numero de passage', 'n de passage', 'ordre de passage', 'order', 'order no', 'running order'],
  code: ['code', 'numero', 'dossard', 'id', 'number'],
  photo_url: ['photo', 'photo url', 'image'],
  notes: ['notes', 'remarques', 'commentaire', 'comment'],
};

function mapHeader(h: string): string | null {
  const n = norm(h);
  for (const [k, list] of Object.entries(HEADERS)) if (list.includes(n)) return k;
  return null;
}

function splitCsvLine(line: string, sep: string) {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

function toRecords(table: string[][]) {
  if (!table.length) return [];
  const first = table[0].map(mapHeader);
  const hasHeader = first.some(Boolean);
  const cols = hasHeader ? first : ['full_name', 'order_no', 'photo_url'];
  const body = hasHeader ? table.slice(1) : table;
  return body
    .filter((r) => r.some((c) => c && String(c).trim()))
    .map((r) => {
      const rec: any = {};
      cols.forEach((k, i) => {
        if (!k) return;
        const v = String(r[i] ?? '').trim();
        if (!v) return;
        rec[k] = k === 'order_no' ? (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : undefined) : v;
      });
      return rec;
    })
    .filter((r) => r.full_name || r.code);
}

/** Lit un fichier CSV (séparateur , ou ;) ou Excel (.xlsx) de participants. */
export async function parseParticipantFile(buf: Buffer, filename: string) {
  if (/\.xlsx$/i.test(filename)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as any);
    const ws = wb.worksheets[0];
    if (!ws) return [];
    const table: string[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals = (row.values as any[]).slice(1).map((v) => {
        if (v && typeof v === 'object') return v.text ?? v.result ?? v.hyperlink ?? '';
        return v ?? '';
      });
      table.push(vals.map(String));
    });
    return toRecords(table);
  }
  if (/\.(csv|txt)$/i.test(filename)) {
    const text = buf.toString('utf8').replace(/^﻿/, '');
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (!lines.length) return [];
    const sep = (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0) ? ';' : ',';
    return toRecords(lines.map((l) => splitCsvLine(l, sep)));
  }
  throw bad('BAD_FORMAT', 'Format non pris en charge (CSV ou XLSX).');
}
