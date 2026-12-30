"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AedcBillService = exports.assessAedcBill = void 0;
const node_crypto_1 = require("node:crypto");
const round = (value, decimalPlaces) => {
    const factor = 10 ** decimalPlaces;
    return Math.round((value + Number.EPSILON) * factor) / factor;
};
const check = (key, label, expected, recorded, unit) => {
    const decimalPlaces = unit === 'NGN' ? 2 : 3;
    const variance = round(recorded - expected, decimalPlaces);
    const tolerance = unit === 'NGN' ? 0.01 : 0.001;
    return {
        key,
        label,
        expected: round(expected, decimalPlaces),
        recorded: round(recorded, decimalPlaces),
        variance,
        unit,
        matched: Math.abs(variance) <= tolerance
    };
};
const assessAedcBill = (record, checkedAt = new Date().toISOString()) => {
    const calculatedUnits = (record.latestActualReadingKwh - record.previousActualReadingKwh) * record.multiplier;
    const calculatedEnergyCharge = record.billedUnitsKwh * record.tariffNgnPerKwh;
    const calculatedVat = record.energyChargeNgn * (record.vatRatePercent / 100);
    const calculatedCurrentBill = record.energyChargeNgn + record.vatAmountNgn;
    const calculatedAmountDue = record.currentBillNgn + record.netArrearsNgn;
    const checks = [
        check('meter_units', 'Meter readings to billed units', calculatedUnits, record.billedUnitsKwh, 'kWh'),
        check('energy_charge', 'Billed units at stated tariff', calculatedEnergyCharge, record.energyChargeNgn, 'NGN'),
        check('vat', 'VAT on energy charge', calculatedVat, record.vatAmountNgn, 'NGN'),
        check('current_bill', 'Energy charge plus VAT', calculatedCurrentBill, record.currentBillNgn, 'NGN'),
        check('amount_due', 'Current bill plus net arrears', calculatedAmountDue, record.totalAmountDueNgn, 'NGN')
    ];
    return {
        ...record,
        validation: {
            status: checks.every((item) => item.matched) ? 'matched' : 'review_required',
            checkedAt,
            checks
        }
    };
};
exports.assessAedcBill = assessAedcBill;
class AedcBillService {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async record(input, actorReference) {
        const now = new Date().toISOString();
        const record = await this.repository.create({
            id: (0, node_crypto_1.randomUUID)(),
            ...input,
            recordedBy: actorReference,
            createdAt: now,
            updatedAt: now
        });
        return (0, exports.assessAedcBill)(record, now);
    }
    async list(limit = 24, id) {
        const checkedAt = new Date().toISOString();
        return (await this.repository.list(limit, id)).map((record) => (0, exports.assessAedcBill)(record, checkedAt));
    }
    async latest() {
        const record = await this.repository.latest();
        return record ? (0, exports.assessAedcBill)(record) : null;
    }
}
exports.AedcBillService = AedcBillService;
