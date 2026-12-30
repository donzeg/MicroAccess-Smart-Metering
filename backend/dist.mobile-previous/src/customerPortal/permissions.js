"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.passwordHash = passwordHash;
exports.validPassword = validPassword;
exports.permit = permit;
const node_crypto_1 = require("node:crypto");
const node_util_1 = require("node:util");
const derive = (0, node_util_1.promisify)(node_crypto_1.scrypt);
const access_js_1 = require("../administration/access.js");
async function passwordHash(password, salt = (0, node_crypto_1.randomBytes)(16).toString('hex')) {
    const value = await derive(password, salt, 64);
    return salt + ':' + value.toString('hex');
}
async function validPassword(password, stored) {
    const supplied = await passwordHash(password, stored?.split(':')[0] ?? 'not-a-registered-staff-account');
    return !!stored && stored.length === supplied.length && (0, node_crypto_1.timingSafeEqual)(Buffer.from(stored), Buffer.from(supplied));
}
function permit(pool, ...roles) {
    return async (request, reply) => {
        const access = await (0, access_js_1.getStaffAccess)(pool, request);
        if (!access || (roles.length && !(0, access_js_1.can)(access, ...roles))) {
            return reply.code(403).send({ message: 'Your staff account does not have access to this action.' });
        }
        request.staffAccess = access;
    };
}
