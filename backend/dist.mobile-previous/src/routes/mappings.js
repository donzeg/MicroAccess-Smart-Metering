"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerMappingRoutes = void 0;
const registerMappingRoutes = async (app) => {
    app.get('/api/v1/customers/:customerId/meters', { onRequest: [app.verifyJwt, app.requireRoles(['management', 'customer']), app.rateLimitGuard('reads')] }, async (request, reply) => {
        const customerId = request.params.customerId;
        const user = request.user;
        if (user?.role === 'customer' && user.customerId !== customerId) {
            return reply.code(403).send({ message: 'Forbidden' });
        }
        const meters = await app.customerMeterRepository.findByCustomerId(customerId);
        if (meters.length === 0) {
            return reply.code(404).send({ message: 'No meter mappings found for customer' });
        }
        return {
            customerId,
            meters
        };
    });
};
exports.registerMappingRoutes = registerMappingRoutes;
