"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InMemoryPurchaseRepository = void 0;
const cloneRecord = (record) => ({
    ...record,
    transitions: record.transitions.map((transition) => ({ ...transition }))
});
class InMemoryPurchaseRepository {
    store = new Map();
    async create(record) {
        this.store.set(record.id, cloneRecord(record));
    }
    async update(record) {
        this.store.set(record.id, cloneRecord(record));
    }
    async getById(purchaseId) {
        const record = this.store.get(purchaseId);
        if (!record) {
            return null;
        }
        return cloneRecord(record);
    }
    async listByState(state, limit) {
        return this.list({ states: [state], limit, offset: 0 });
    }
    async list(query) {
        return Array.from(this.store.values())
            .filter((record) => {
            if (query.customerId && record.customerId !== query.customerId) {
                return false;
            }
            if (query.states && query.states.length > 0 && !query.states.includes(record.state)) {
                return false;
            }
            if (query.fromCreatedAt && record.createdAt < query.fromCreatedAt) {
                return false;
            }
            if (query.toCreatedAt && record.createdAt > query.toCreatedAt) {
                return false;
            }
            return true;
        })
            .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
            .slice(query.offset, query.offset + query.limit)
            .map((record) => cloneRecord(record));
    }
}
exports.InMemoryPurchaseRepository = InMemoryPurchaseRepository;
