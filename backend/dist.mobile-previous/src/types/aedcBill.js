"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AedcBillConflictError = void 0;
class AedcBillConflictError extends Error {
    constructor() {
        super('aedc_bill_already_recorded');
        this.name = 'AedcBillConflictError';
    }
}
exports.AedcBillConflictError = AedcBillConflictError;
