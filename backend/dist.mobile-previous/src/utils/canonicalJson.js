"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.canonicalStringify = void 0;
const normalize = (value) => {
    if (value === null || typeof value !== 'object') {
        return value;
    }
    if (Array.isArray(value)) {
        return value.map((item) => normalize(item));
    }
    const input = value;
    const sortedKeys = Object.keys(input).sort();
    const result = {};
    for (const key of sortedKeys) {
        result[key] = normalize(input[key]);
    }
    return result;
};
const canonicalStringify = (value) => {
    return JSON.stringify(normalize(value));
};
exports.canonicalStringify = canonicalStringify;
