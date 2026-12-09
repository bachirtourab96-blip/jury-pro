import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Response } from 'express';

const fontsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'fonts');
const NAVY = '#0b1a33';
const GOLD = '#c9a227';

export type Col = { header: string; width: number; align?: 'left' | 'right' | 'center' };

export class Report {
  doc: PDFKit.PDFDocument;
  private regular = 'Helvetica';
  private bold = 'Helvetica-Bold';

  constructor(res: Response, filename: string, public title: string, public subtitle: string, landscape = false) {
    this.doc = new PDFDocument({ size: 'A4', layout: landscape ? 'landscape' : 'portrait', margin: 40, bufferPages: true,
      info: { Title: title, Author: 'JURY PRO' } });
    const r = path.join(fontsDir, 'DejaVuSans.ttf');
    const b = path.join(fontsDir, 'DejaVuSans-Bold.ttf');
    if (fs.existsSync(r) && fs.existsSync(b)) {
      this.doc.registerFont('R', r);
      this.doc.registerFont('B', b);
      this.regular = 'R';
      this.bold = 'B';
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    this.doc.pipe(res);
    this.header();
  }

  get width() {
    return this.doc.page.width - 80;
  }

  private header() {
    const d = this.doc;
    d.rect(0, 0, d.page.width, 70).fill(NAVY);
    d.fillColor(GOLD).font(this.bold).fontSize(18).text('JURY PRO', 40, 20);
    d.fillColor('#ffffff').font(this.regular).fontSize(10).text(this.subtitle, 40, 44, { width: this.width });
    d.fillColor('#000').moveDown(0);
    d.y = 90;
    d.font(this.bold).fontSize(15).fillColor(NAVY).text(this.title, 40, d.y, { width: this.width });
    d.moveDown(0.5);
  }

  h2(t: string) {
    this.ensure(40);
    this.doc.moveDown(0.6).font(this.bold).fontSize(12).fillColor(NAVY).text(t, 40);
    this.doc.moveTo(40, this.doc.y + 2).lineTo(40 + this.width, this.doc.y + 2).strokeColor(GOLD).lineWidth(1).stroke();
    this.doc.moveDown(0.5);
  }

  p(t: string, opts: { bold?: boolean; size?: number; color?: string } = {}) {
    this.ensure(20);
    this.doc.font(opts.bold ? this.bold : this.regular).fontSize(opts.size ?? 10).fillColor(opts.color ?? '#222').text(t, 40, undefined, { width: this.width });
  }

  kv(rows: [string, string][]) {
    for (const [k, v] of rows) {
      this.ensure(16);
      const y = this.doc.y;
      this.doc.font(this.bold).fontSize(10).fillColor('#444').text(k, 40, y, { width: 150 });
      this.doc.font(this.regular).fillColor('#111').text(v || '—', 195, y, { width: this.width - 155 });
    }
  }

  private ensure(h: number) {
    if (this.doc.y + h > this.doc.page.height - 50) {
      this.doc.addPage();
      this.doc.y = 40;
    }
  }

  table(cols: Col[], rows: (string | number | null | undefined)[][], opts: { highlight?: (i: number) => boolean } = {}) {
    const d = this.doc;
    const total = cols.reduce((s, c) => s + c.width, 0);
    const scale = this.width / total;
    const ws = cols.map((c) => c.width * scale);
    const drawHead = () => {
      this.ensure(24);
      let x = 40;
      const y = d.y;
      d.rect(40, y, this.width, 20).fill(NAVY);
      cols.forEach((c, i) => {
        d.font(this.bold).fontSize(8.5).fillColor('#fff').text(c.header, x + 4, y + 6, { width: ws[i] - 8, align: c.align ?? 'left', lineBreak: false, ellipsis: true });
        x += ws[i];
      });
      d.y = y + 20;
    };
    drawHead();
    rows.forEach((r, ri) => {
      const h = Math.max(18, ...r.map((v, i) => d.font(this.regular).fontSize(9).heightOfString(String(v ?? '—'), { width: ws[i] - 8 }) + 8));
      if (d.y + h > d.page.height - 50) {
        d.addPage();
        d.y = 40;
        drawHead();
      }
      const y = d.y;
      if (opts.highlight?.(ri)) d.rect(40, y, this.width, h).fill('#fbf3d5');
      else if (ri % 2) d.rect(40, y, this.width, h).fill('#f3f5f9');
      let x = 40;
      r.forEach((v, i) => {
        d.font(this.regular).fontSize(9).fillColor('#111').text(String(v ?? '—'), x + 4, y + 4, { width: ws[i] - 8, align: cols[i].align ?? 'left' });
        x += ws[i];
      });
      d.y = y + h;
    });
    d.moveDown(0.5);
  }

  end() {
    const d = this.doc;
    const range = d.bufferedPageRange();
    const stamp = new Date().toLocaleString('fr-FR', { timeZone: process.env.TZ || 'Africa/Djibouti' });
    for (let i = range.start; i < range.start + range.count; i++) {
      d.switchToPage(i);
      d.page.margins.bottom = 0;
      d.font(this.regular).fontSize(8).fillColor('#888')
        .text(`Généré le ${stamp} — page ${i + 1}/${range.count}`, 40, d.page.height - 30, { width: this.width, align: 'center', lineBreak: false });
    }
    d.end();
  }
}
