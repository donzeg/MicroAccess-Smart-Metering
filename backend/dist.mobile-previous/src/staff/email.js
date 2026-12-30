"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatEmail = formatEmail;
const pdfkit_1 = __importDefault(require("pdfkit"));
const exceljs_1 = __importDefault(require("exceljs"));
const node_path_1 = __importDefault(require("node:path"));
const escape = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
async function pdf(report) {
    const doc = new pdfkit_1.default({ size: 'A4', margin: 42 });
    const chunks = [];
    const ready = new Promise((resolve, reject) => {
        doc.on('data', chunk => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
    });
    doc.font(node_path_1.default.resolve('assets/fonts/NotoSans-Bold.ttf')).fontSize(20).fillColor('#001d46').text(report.title);
    doc.font(node_path_1.default.resolve('assets/fonts/NotoSans-Regular.ttf')).fontSize(11).text(report.period).moveDown();
    for (const line of report.lines)
        doc.text(line, { paragraphGap: 6 });
    for (const chart of report.charts) {
        doc.moveDown().fillColor('#0058d6').text(chart.label);
        for (const [label, value] of chart.values)
            doc.fillColor('#001d46').text(label + ' · ' + value);
    }
    doc.moveDown().text(report.href, { link: report.href });
    doc.end();
    return ready;
}
async function excel(report) {
    const book = new exceljs_1.default.Workbook();
    const sheet = book.addWorksheet('Summary');
    sheet.columns = [{ width: 85 }, { width: 22 }];
    sheet.addRow([report.title]);
    sheet.addRow([report.period]);
    for (const line of report.lines)
        sheet.addRow([line]);
    for (const chart of report.charts) {
        sheet.addRow([chart.label]).font = { bold: true };
        for (const row of chart.values)
            sheet.addRow(row);
    }
    sheet.addRow([report.href]);
    return Buffer.from(await book.xlsx.writeBuffer());
}
async function formatEmail(report, attachment) {
    const { title, period, lines, charts, href } = report;
    const text = [title, period, ...lines, ...charts.flatMap(c => [c.label, ...c.values.map(v => v.join(' · '))]), href].join('\n');
    const bars = charts.map(chart => {
        const max = Math.max(1, ...chart.values.map(([, value]) => value));
        const rows = chart.values.map(([label, value]) => `<tr><td width="35%">${escape(label)}</td>
      <td><table width="${Math.round(value / max * 100)}%" role="presentation"><tr><td bgcolor="#0068ff" height="10"></td></tr></table></td>
      <td align="right">${value.toLocaleString('en-NG')}</td></tr>`).join('');
        return `<h3>${escape(chart.label)}</h3><table width="100%" cellpadding="4">${rows}</table>`;
    }).join('');
    const html = `<div style="max-width:600px;margin:auto;font:15px/1.5 Arial;color:#001d46">
    <div style="padding:20px;background:#001d46;color:white">MicroAccess Smart Metering
    <h1 style="font-size:23px">${escape(title)}</h1>${escape(period)}</div>
    ${lines.map(line => `<div style="padding:8px;border-bottom:1px solid #d7e5f5">${escape(line)}</div>`).join('')}
    ${bars}<p><a href="${escape(href)}">Open in MicroAccess</a></p></div>`;
    const attachments = [];
    if (attachment === 'pdf' || attachment === 'both')
        attachments.push({ filename: 'MicroAccess.pdf', content: (await pdf(report)).toString('base64') });
    if (attachment === 'excel' || attachment === 'both')
        attachments.push({ filename: 'MicroAccess.xlsx', content: (await excel(report)).toString('base64') });
    return { text, html, attachments };
}
