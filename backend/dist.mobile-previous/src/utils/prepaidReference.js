"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isPrepaidTestReference = void 0;
const isPrepaidTestReference = (reference) => /^MSM-TEST-[0-9A-F]{8}(?:-[0-9A-F]{4}){3}-[0-9A-F]{12}$/i.test(reference);
exports.isPrepaidTestReference = isPrepaidTestReference;
