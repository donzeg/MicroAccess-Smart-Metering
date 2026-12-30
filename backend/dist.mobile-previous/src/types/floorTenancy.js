"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FloorTenancyConflictError = exports.FloorPositionNotFoundError = void 0;
class FloorPositionNotFoundError extends Error {
    constructor() {
        super('floor_position_not_found');
        this.name = 'FloorPositionNotFoundError';
    }
}
exports.FloorPositionNotFoundError = FloorPositionNotFoundError;
class FloorTenancyConflictError extends Error {
    constructor() {
        super('floor_tenancy_effective_date_conflict');
        this.name = 'FloorTenancyConflictError';
    }
}
exports.FloorTenancyConflictError = FloorTenancyConflictError;
