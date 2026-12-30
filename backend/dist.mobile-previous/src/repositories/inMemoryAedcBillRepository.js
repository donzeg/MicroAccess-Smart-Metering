"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InMemoryAedcBillRepository = void 0;
const aedcBill_js_1 = require("../types/aedcBill.js");
const clone = (record) => ({ ...record });
class InMemoryAedcBillRepository {
    records = [];
    async create(record) {
        if (this.records.some((existing) => existing.accountNumber === record.accountNumber && existing.billNumber === record.billNumber)) {
            throw new aedcBill_js_1.AedcBillConflictError();
        }
        this.records.push(clone(record));
        return clone(record);
    }
    async list(limit, id) {
        return this.records
            .filter(record => !id || record.id === id)
            .sort((left, right) => right.billingPeriodEnd.localeCompare(left.billingPeriodEnd))
            .slice(0, limit)
            .map(clone);
    }
    async latest() {
        return (await this.list(1))[0] ?? null;
    }
}
exports.InMemoryAedcBillRepository = InMemoryAedcBillRepository;
