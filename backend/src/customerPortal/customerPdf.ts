import { companyBrand } from '../administration/settings.js';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const colors = {
  navy: '#001d46', blue: '#0058d6', muted: '#526982',
  line: '#d7e5f5', soft: '#f2f7ff', green: '#087a2d', white: '#ffffff'
};
const margin = 42;
const pageFooter = 777;
const richText = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', currencyDisplay: 'narrowSymbol' });
const energyFormat = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 3 });
const timestampFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos'
});
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Africa/Lagos' });

export const pdfMoney = (amount: number | null) => amount === null ? 'Unavailable' : richText.format(amount);
export const pdfEnergy = (value: number | null) => value === null ? '—' : energyFormat.format(value);
export const pdfTime = (value: Date | string | null) => value ? timestampFormat.format(new Date(value)) + ' WAT' : 'Unavailable';
export const pdfDate = (day: string) => dateFormat.format(new Date(day + 'T12:00:00+01:00'));

interface DocumentOptions {
  title: string;
  branding?: typeof companyBrand;
  accountName: string;
  meterNumber: string;
  period?: { from: string; to: string };
}
interface DocumentTable {
  columns: { title: string; width: number; numeric?: boolean }[];
  rows: string[][];
}

export async function customerPdf(options: DocumentOptions, contents:
  { amount: string; fields: [string, string][]; notes?: string[] }
  | { table: DocumentTable; notes: string[] }) {
  const brand = options.branding ?? companyBrand;
  const rendered = new PDFDocument({
    size: 'A4', margin, autoFirstPage: false, lang: 'en-NG',
    info: { Title: options.title, Author: brand.name + ' Smart Metering', Subject: brand.name + ' customer records' }
  });
  const chunks: Buffer[] = [];
  const ready = new Promise<Buffer>((resolve, reject) => {
    rendered.on('data', chunk => chunks.push(chunk));
    rendered.on('end', () => resolve(Buffer.concat(chunks)));
    rendered.on('error', reject);
  });
  rendered.registerFont('regular', path.resolve('assets', 'fonts', 'NotoSans-Regular.ttf'));
  rendered.registerFont('bold', path.resolve('assets', 'fonts', 'NotoSans-Bold.ttf'));
  const logo = brand.logo ? Buffer.from(brand.logo,'base64') : path.resolve('assets', 'microaccess-login-logo.png');
  const prepared = pdfTime(new Date());
  let page = 0;
  let y = margin;
  let width = 0;

  function line(x: number, top: number, text: string, size: number, color = colors.navy, bold = false, available = width) {
    rendered.font(bold ? 'bold' : 'regular').fontSize(size).fillColor(color)
      .text(text, x, top, { width: available });
  }

  function newPage() {
    rendered.addPage();
    page++;
    width = rendered.page.width - margin * 2;
    rendered.image(logo, margin, margin - 5, { fit: [167, 56] });
    rendered.font('regular').fontSize(9).fillColor(colors.muted)
      .text(brand.address, margin + width - 205, margin, { width: 205, align: 'right', lineGap: 1 });
    rendered.moveTo(margin, 108).lineTo(margin + width, 108).lineWidth(1).strokeColor(colors.line).stroke();
    rendered.rect(margin, 109, 42, 3).fill(colors.blue);
    line(margin, 128, options.title, 24, colors.navy, true);
    line(margin, 167, options.accountName, 11, colors.navy, true);
    y = rendered.y + 3;
    line(margin, y, 'Issued meter number  ' + options.meterNumber, 10, colors.muted);
    y = rendered.y + 4;
    if (options.period) {
      line(margin, y, 'Period  ' + pdfDate(options.period.from) + ' to ' + pdfDate(options.period.to), 10, colors.muted);
      y = rendered.y + 4;
    }
    y += 14;
    const bodyY = y;
    rendered.moveTo(margin, pageFooter).lineTo(margin + width, pageFooter).lineWidth(.7).strokeColor(colors.line).stroke();
    line(margin, pageFooter + 8, brand.name + ' Smart Metering  ·  ' + prepared, 8, colors.muted, false, width - 52);
    rendered.font('regular').fontSize(8).fillColor(colors.muted)
      .text('Page ' + page, margin + width - 52, pageFooter + 8, { width: 52, align: 'right' });
    y = bodyY;
  }

  function rowHeight(values: string[], columns: DocumentTable['columns'], head: boolean) {
    rendered.font(head ? 'bold' : 'regular').fontSize(9);
    return Math.max(12, ...values.map((value, i) =>
      rendered.heightOfString(value, { width: width * columns[i].width - 16 })
    )) + 14;
  }

  function tableRow(values: string[], columns: DocumentTable['columns'], head: boolean, striped: boolean) {
    const height = rowHeight(values, columns, head);
    if (head || striped) rendered.rect(margin, y, width, height).fill(head ? colors.navy : colors.soft);
    rendered.font(head ? 'bold' : 'regular').fontSize(9).fillColor(head ? colors.white : colors.navy);
    let x = margin;
    values.forEach((value, i) => {
      const cellWidth = width * columns[i].width;
      rendered.text(value, x + 8, y + 7, { width: cellWidth - 16, align: columns[i].numeric ? 'right' : 'left' });
      x += cellWidth;
    });
    y += height;
  }

  function notes(texts: string[]) {
    if (!texts.length) return;
    y += 15;
    for (const text of texts) {
      rendered.font('regular').fontSize(9);
      if (y + rendered.heightOfString(text, { width }) + 8 > pageFooter - 16) newPage();
      line(margin, y, text, 9, colors.muted);
      y = rendered.y + 6;
    }
  }

  newPage();
  if ('amount' in contents) {
    rendered.roundedRect(margin, y, width, 67, 8).fill(colors.soft);
    line(margin + 15, y + 10, 'Credit applied', 10, colors.muted, true, width - 30);
    line(margin + 15, y + 28, contents.amount, 23, colors.green, true, width - 30);
    y += 82;
    const columns = [{ title: '', width: .32 }, { title: '', width: .68 }];
    for (const [index, fields] of contents.fields.entries()) tableRow(fields, columns, false, index % 2 !== 0);
    notes(contents.notes ?? []);
  } else {
    const { columns, rows } = contents.table;
    const titles = columns.map(column => column.title);
    if (rows.length) {
      tableRow(titles, columns, true, false);
      for (const [index, row] of rows.entries()) {
        if (y + rowHeight(row, columns, false) > pageFooter - 16) {
          newPage();
          tableRow(titles, columns, true, false);
        }
        tableRow(row, columns, false, index % 2 === 0);
      }
    }
    notes(contents.notes);
  }
  rendered.end();
  return ready;
}
