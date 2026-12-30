"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InMemoryCustomerMeterRepository = void 0;
const customerMeterMap_js_1 = require("../data/customerMeterMap.js");
class InMemoryCustomerMeterRepository {
    links;
    constructor(seedData = customerMeterMap_js_1.customerMeterLinks) {
        this.links = seedData.map((entry) => ({ ...entry }));
    }
    async findByCustomerId(customerId) {
        return this.links.filter((entry) => entry.customerId === customerId).map((entry) => ({ ...entry }));
    }
}
exports.InMemoryCustomerMeterRepository = InMemoryCustomerMeterRepository;
