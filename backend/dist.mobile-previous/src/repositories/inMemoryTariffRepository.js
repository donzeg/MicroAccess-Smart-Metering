"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InMemoryTariffRepository = void 0;
const node_crypto_1 = require("node:crypto");
const clone = (version) => ({ ...version });
class InMemoryTariffRepository {
    versionsByScope = new Map();
    async ensureBootstrap(bootstrap) {
        const existing = this.versionsByScope.get(bootstrap.scopeKey) ?? [];
        const current = existing.find((version) => version.effectiveTo === null);
        if (current)
            return clone(current);
        const version = {
            id: (0, node_crypto_1.randomUUID)(),
            scopeKey: bootstrap.scopeKey,
            tariffBand: bootstrap.tariffBand,
            retailNgnPerKwh: bootstrap.retailNgnPerKwh,
            effectiveFrom: bootstrap.effectiveFrom,
            effectiveTo: null,
            source: 'msm_configuration',
            evidenceReference: 'MSM_RETAIL_TARIFF_NGN_PER_KWH',
            providerCustomerCount: 0,
            firstObservedAt: bootstrap.observedAt,
            lastObservedAt: bootstrap.observedAt
        };
        this.versionsByScope.set(bootstrap.scopeKey, [version]);
        return clone(version);
    }
    async observeProviderTariff(observation) {
        const versions = this.versionsByScope.get(observation.scopeKey) ?? [];
        const current = versions.find((version) => version.effectiveTo === null);
        if (current &&
            current.retailNgnPerKwh === observation.retailNgnPerKwh &&
            current.tariffBand === observation.tariffBand) {
            current.lastObservedAt = observation.observedAt;
            current.providerCustomerCount = observation.providerCustomerCount;
            current.evidenceReference = 'steama_customer_tariff_consensus';
            return clone(current);
        }
        if (current)
            current.effectiveTo = observation.observedAt;
        const version = {
            id: (0, node_crypto_1.randomUUID)(),
            scopeKey: observation.scopeKey,
            tariffBand: observation.tariffBand,
            retailNgnPerKwh: observation.retailNgnPerKwh,
            effectiveFrom: observation.observedAt,
            effectiveTo: null,
            source: 'steama_observation',
            evidenceReference: 'steama_customer_tariff_consensus',
            providerCustomerCount: observation.providerCustomerCount,
            firstObservedAt: observation.observedAt,
            lastObservedAt: observation.observedAt
        };
        versions.push(version);
        versions.sort((left, right) => left.effectiveFrom.localeCompare(right.effectiveFrom));
        this.versionsByScope.set(observation.scopeKey, versions);
        return clone(version);
    }
    async getCurrent(scopeKey) {
        const current = (this.versionsByScope.get(scopeKey) ?? []).find((version) => version.effectiveTo === null);
        return current ? clone(current) : null;
    }
    async listForRange(scopeKey, from, to) {
        const fromMs = new Date(from).getTime();
        const toMs = new Date(to).getTime();
        return (this.versionsByScope.get(scopeKey) ?? [])
            .filter((version) => {
            const starts = new Date(version.effectiveFrom).getTime();
            const ends = version.effectiveTo ? new Date(version.effectiveTo).getTime() : Number.POSITIVE_INFINITY;
            return starts < toMs && ends > fromMs;
        })
            .map(clone);
    }
}
exports.InMemoryTariffRepository = InMemoryTariffRepository;
