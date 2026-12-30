"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InMemoryPurchaseAuditLogRepository = void 0;
const cloneEntry = (entry) => ({
    ...entry,
    metadata: { ...entry.metadata }
});
class InMemoryPurchaseAuditLogRepository {
    store = [];
    async append(entry) {
        this.store.push(cloneEntry(entry));
    }
    async listByPurchaseId(purchaseId, limit) {
        return this.list({ purchaseId, limit, offset: 0 });
    }
    async list(query) {
        const filtered = this.store.filter((entry) => {
            if (query.purchaseId && entry.purchaseId !== query.purchaseId) {
                return false;
            }
            if (query.action && entry.action !== query.action) {
                return false;
            }
            if (query.correlationId && entry.correlationId !== query.correlationId) {
                return false;
            }
            if (query.fromCreatedAt && entry.createdAt < query.fromCreatedAt) {
                return false;
            }
            if (query.toCreatedAt && entry.createdAt > query.toCreatedAt) {
                return false;
            }
            return true;
        });
        return [...filtered]
            .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
            .slice(query.offset, query.offset + query.limit)
            .map((entry) => cloneEntry(entry));
    }
}
exports.InMemoryPurchaseAuditLogRepository = InMemoryPurchaseAuditLogRepository;
