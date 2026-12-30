"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PgCustomerMeterRepository = void 0;
class PgCustomerMeterRepository {
    pool;
    constructor(pool) {
        this.pool = pool;
    }
    async findByCustomerId(customerId) {
        const result = await this.pool.query(`
      SELECT customer_id, meter_id, meter_serial, label
      FROM customer_meter_map
      WHERE customer_id = $1
      ORDER BY meter_id ASC
      `, [customerId]);
        return result.rows.map((row) => ({
            customerId: row.customer_id,
            meterId: row.meter_id,
            meterSerial: row.meter_serial,
            label: row.label
        }));
    }
}
exports.PgCustomerMeterRepository = PgCustomerMeterRepository;
