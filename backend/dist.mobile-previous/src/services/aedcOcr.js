"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseInvoice = parseInvoice;
exports.readInvoice = readInvoice;
const canvas_1 = require("@napi-rs/canvas");
const tesseract_js_1 = require("tesseract.js");
const node_path_1 = require("node:path");
const zod_1 = require("zod");
const aedcBillService_js_1 = require("./aedcBillService.js");
const aedcInput_js_1 = require("./aedcInput.js");
const financeRecords_js_1 = require("./financeRecords.js");
const date = (text) => {
    const parts = text?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!parts)
        return '';
    const value = parts[3] + '-' + parts[2].padStart(2, '0') + '-' + parts[1].padStart(2, '0');
    return zod_1.z.iso.date().safeParse(value).success ? value : '';
};
function parseInvoice(summary, customer, readings, historyText) {
    const find = (pattern) => summary.match(pattern)?.[1]?.trim();
    const money = (label) => {
        const value = find(new RegExp('^' + label + '\\s+[^\\d\\n-]*(-?[\\d,]+\\.\\d{2})\\s*$', 'im'));
        return value ? Number(value.replaceAll(',', '')) : undefined;
    };
    const period = summary.match(/Billing Range\s+([\d/]+)\s*[-–]\s*([\d/]+)/i);
    const account = customer.match(/\b(\d{10,15})\s+(\d{8,12})\b/);
    const units = readings.match(/(\d{4,}(?:\.\d+)?)\s+(\d{4,}(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)/);
    const charge = readings.match(/Electricity bill\s+[\d.]+\s*kwh\s+([\d.]+)\s+\D*([\d,]+\.\d{2})/i);
    const vat = readings.match(/VAT\s+([\d.]+)%[^\n]*?\s+\D*([\d,]+\.\d{2})\s*$/im);
    const bill = {
        billNumber: find(/Bill Number\s+(\d+)/i),
        billingCycle: find(/Billing Cycle\s+([A-Za-z]+ \d{4})/i),
        billingPeriodStart: date(period?.[1]), billingPeriodEnd: date(period?.[2]),
        dueDate: date(find(/Due Date\s+([\d/]+)/i)),
        currentBillNgn: money('Current Bill'), paymentNgn: money('Payment'),
        netArrearsNgn: money('Net Arrears'), totalAmountDueNgn: money('Total Amount Due'),
        accountNumber: account?.[2], meterNumber: account?.[1],
        latestActualReadingKwh: units && Number(units[1]), previousActualReadingKwh: units && Number(units[2]),
        multiplier: units && Number(units[3]), billedUnitsKwh: units && Number(units[4]),
        tariffNgnPerKwh: charge && Number(charge[1]), energyChargeNgn: charge && Number(charge[2].replaceAll(',', '')),
        vatRatePercent: vat && Number(vat[1]), vatAmountNgn: vat && Number(vat[2].replaceAll(',', ''))
    };
    const history = historyText.split('\n').flatMap(line => {
        const amounts = Array.from(line.matchAll(/([\d/]+)\s+\D*([\d,]+\.\d{2})/g));
        if (amounts.length !== 2)
            return [];
        return amounts.map((match, i) => ({
            kind: i === 0 ? 'bill' : 'payment', date: date(match[1]),
            amountKobo: Math.round(Number(match[2].replaceAll(',', '')) * 100)
        }));
    }).slice(0, 12);
    return { bill, history };
}
async function invoiceImage(file, mime) {
    if (mime !== 'application/pdf') {
        const image = await (0, canvas_1.loadImage)(file);
        if (image.width * image.height > 25_000_000)
            throw new financeRecords_js_1.FinanceError('Use a photo under 25 megapixels.');
        const scale = Math.min(2, 2800 / Math.max(image.width, image.height));
        const canvas = (0, canvas_1.createCanvas)(Math.round(image.width * scale), Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        context.filter = 'grayscale(1) contrast(1.6)';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas;
    }
    const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const task = getDocument({ data: new Uint8Array(file), isEvalSupported: false, maxImageSize: 25_000_000 });
    try {
        const pdf = await task.promise;
        const page = await pdf.getPage(1);
        const size = page.getViewport({ scale: 1 });
        if (!size.width || !size.height)
            throw new financeRecords_js_1.FinanceError('The PDF has no readable page.');
        const operations = await page.getOperatorList();
        // A scanned page can contain a single full-page image. Use its original pixels where available.
        const images = operations.fnArray.flatMap((op, i) => op === OPS.paintImageXObject ? [operations.argsArray[i][0]] : []);
        if (images.length === 1 && operations.fnArray.every(op => [OPS.save, OPS.restore, OPS.transform, OPS.dependency, OPS.paintImageXObject].includes(op))) {
            const source = page.objs.has(images[0]) ? page.objs.get(images[0]) : undefined;
            if (source?.data?.length === source.width * source.height * 3 && source.width * source.height <= 25_000_000) {
                const raw = (0, canvas_1.createCanvas)(source.width, source.height);
                const ctx = raw.getContext('2d');
                const pixels = ctx.createImageData(source.width, source.height);
                for (let i = 0, j = 0; i < source.data.length; i += 3, j += 4) {
                    pixels.data[j] = source.data[i];
                    pixels.data[j + 1] = source.data[i + 1];
                    pixels.data[j + 2] = source.data[i + 2];
                    pixels.data[j + 3] = 255;
                }
                ctx.putImageData(pixels, 0, 0);
                return invoiceImage(raw.toBuffer('image/png'), 'image/png');
            }
        }
        const viewport = page.getViewport({ scale: 2200 / Math.max(size.width, size.height) });
        const canvas = (0, canvas_1.createCanvas)(Math.ceil(viewport.width), Math.ceil(viewport.height));
        await page.render({ canvas: canvas, viewport }).promise;
        return canvas;
    }
    finally {
        await task.destroy();
    }
}
let busy = false;
async function readInvoice(file, mime, name) {
    if (busy)
        throw new financeRecords_js_1.FinanceError('Another bill is being read. Try again in a moment.');
    busy = true;
    try {
        const canvas = await invoiceImage(file, mime);
        const bytes = canvas.toBuffer('image/png');
        const worker = await (0, tesseract_js_1.createWorker)('eng', 1, {
            langPath: (0, node_path_1.join)((0, node_path_1.dirname)(require.resolve('@tesseract.js-data/eng')), '4.0.0'), cacheMethod: 'none'
        });
        try {
            await worker.setParameters({ tessedit_pageseg_mode: tesseract_js_1.PSM.SINGLE_BLOCK });
            // Read the AEDC panels individually so the two history columns cannot mix with the summary.
            async function panel(x, y, w, h) {
                const rectangle = { left: Math.round(x * canvas.width), top: Math.round(y * canvas.height),
                    width: Math.round(w * canvas.width), height: Math.round(h * canvas.height) };
                return (await worker.recognize(bytes, { rectangle })).data.text;
            }
            const summary = await panel(0, .087, .475, .232);
            const customer = await panel(0, .315, .58, .095);
            const readings = await panel(0, .511, .87, .22);
            const history = await panel(.467, .078, .387, .201);
            const billRows = await panel(.478, .126, .19, .14);
            const middle = await panel(.477, .193, .19, .035);
            const lastRow = await panel(.478, .232, .182, .047);
            const payments = await panel(.66, .126, .184, .14);
            const result = parseInvoice(summary, customer, readings, history);
            if (!result.bill.billNumber || !result.bill.currentBillNgn) {
                const full = await panel(0, 0, 1, 1);
                const fallback = parseInvoice(full, full, full, full);
                for (const [key, value] of Object.entries(fallback.bill)) {
                    if (value && !result.bill[key])
                        Object.assign(result.bill, { [key]: value });
                }
                if (fallback.history.length > result.history.length)
                    result.history = fallback.history;
            }
            for (const [kind, rows] of [['bill', billRows + '\n' + lastRow + '\n' + middle], ['payment', payments]]) {
                const found = new Map();
                for (const match of rows.matchAll(/(\d{1,2}\/\d{1,2}\/\d{4})\s+\D*([\d,]+\.\d{2})/g)) {
                    const printedDate = date(match[1]);
                    if (printedDate && !found.has(printedDate))
                        found.set(printedDate, Math.round(Number(match[2].replaceAll(',', '')) * 100));
                }
                if (found.size < 4)
                    continue;
                const previous = result.history.filter(row => row.kind === kind);
                result.history = result.history.filter(row => row.kind !== kind);
                const remaining = [...found.values()];
                for (const [printedDate, amountKobo] of found)
                    result.history.push({ kind, date: printedDate, amountKobo });
                for (const row of previous) {
                    const index = remaining.indexOf(row.amountKobo);
                    if (index >= 0)
                        remaining.splice(index, 1);
                    else if (found.size < 6 && result.history.filter(entry => entry.kind === kind).length < 6) {
                        result.history.push({ ...row, date: '' });
                    }
                }
            }
            result.history.sort((a, b) => a.kind.localeCompare(b.kind) || a.date.localeCompare(b.date));
            const bill = { ...result.bill, sourceReference: name };
            const checked = aedcInput_js_1.billInput.safeParse(bill);
            const checks = checked.success ? (0, aedcBillService_js_1.assessAedcBill)({
                ...checked.data, id: 'draft', recordedBy: '', createdAt: '', updatedAt: ''
            }).validation.checks : [];
            return { ...result, bill, complete: checked.success, checks };
        }
        finally {
            await worker.terminate();
        }
    }
    finally {
        busy = false;
    }
}
