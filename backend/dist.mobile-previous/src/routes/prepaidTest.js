"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerPrepaidTestRoutes = void 0;
const node_crypto_1 = require("node:crypto");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const checkoutLifetimeSeconds = 60 * 60;
const uuid = zod_1.z.uuid();
const money = zod_1.z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/)
    .transform((value) => {
    const [naira, kobo = ''] = value.split('.');
    return Number(naira) * 100 + Number(kobo.padEnd(2, '0'));
})
    .pipe(zod_1.z.number().int().positive().max(2_147_483_647));
const checkoutClaims = zod_1.z.object({
    jti: uuid,
    sub: zod_1.z.string(),
    customerName: zod_1.z.string(),
    meterNumber: zod_1.z.string(),
    tariffKoboPerKwh: zod_1.z.number().int().positive(),
    approvalReference: zod_1.z.string().optional()
});
const createInput = zod_1.z.object({ requestId: uuid, amount: money });
const purchaseParams = zod_1.z.object({ id: uuid });
const creditInput = zod_1.z.object({
    amount: money,
    bankReference: zod_1.z.string().trim().toUpperCase().regex(/^SIM-BANK-[A-Z0-9-]{3,64}$/)
});
const liveCreditInput = zod_1.z.object({
    amount: money,
    confirmRealCredit: zod_1.z.literal(true)
});
const customerPurchase = ({ verifiedBy: _verifiedBy, bankReference: _bankReference, approvalReference: _approvalReference, reviewReason: _reviewReason, ...purchase }) => purchase;
const providerUnavailable = { code: 'provider_balance_unavailable', message: 'A fresh provider balance and the matching pilot meter are required before posting.' };
const unavailable = { code: 'live_pilot_disabled', message: 'The live credit test needs an approval reference and an exact top-up amount.' };
const registerPrepaidTestRoutes = async (app, options) => {
    const { repository, pilot, resolveAccount, jwtSecret, live } = options;
    const staff = [app.verifyJwt, app.requireRoles(['management'])];
    const audience = live ? 'msm-prepaid-live' : 'msm-prepaid-test';
    const resource = live ? 'prepaid-live' : 'prepaid-test';
    const customerPath = `/api/v1/${resource}`;
    const staffPath = `/api/v1/ops/${resource}`;
    const approval = live?.approval;
    const ready = !live || Boolean(approval);
    const checkout = (request) => {
        const header = request.headers.authorization;
        if (!header?.startsWith('Bearer '))
            return null;
        try {
            const result = checkoutClaims.safeParse(jsonwebtoken_1.default.verify(header.slice(7), jwtSecret, {
                audience, algorithms: ['HS256']
            }));
            if (!result.success || result.data.sub !== pilot.providerCustomerId || result.data.meterNumber !== pilot.meterNumber)
                return null;
            if (live && (!approval || result.data.approvalReference !== approval.reference))
                return null;
            const { jti, sub, customerName, meterNumber, tariffKoboPerKwh } = result.data;
            return { sessionId: jti, account: { providerCustomerId: sub, customerName, meterNumber, tariffKoboPerKwh } };
        }
        catch {
            return null;
        }
    };
    const expired = { code: 'checkout_session_required', message: 'Open a new checkout from Prepaid purchases.' };
    app.get(`${staffPath}/purchases`, { onRequest: [...staff, app.rateLimitGuard('reads')] }, async () => ({
        meterNumber: pilot.meterNumber,
        ready,
        approvedAmountKobo: approval?.amountKobo ?? null,
        purchases: await repository.list(pilot)
    }));
    app.post(`${staffPath}/sessions`, { onRequest: [...staff, app.rateLimitGuard('management_ops')] }, async (_request, reply) => {
        if (!ready)
            return reply.code(409).send(unavailable);
        let account;
        try {
            account = await resolveAccount();
        }
        catch {
            return reply.code(503).send({ code: 'pilot_lookup_failed', message: 'The pilot meter assignment could not be checked.' });
        }
        if (!account)
            return reply.code(409).send({
                code: 'pilot_assignment_unavailable',
                message: 'The configured pilot meter needs a matching customer assignment and a valid energy price.'
            });
        const token = jsonwebtoken_1.default.sign({
            customerName: account.customerName,
            meterNumber: account.meterNumber,
            tariffKoboPerKwh: account.tariffKoboPerKwh,
            ...(approval ? { approvalReference: approval.reference } : {})
        }, jwtSecret, {
            audience, subject: account.providerCustomerId, jwtid: (0, node_crypto_1.randomUUID)(), expiresIn: checkoutLifetimeSeconds
        });
        return reply.code(201).send({ token, expiresIn: checkoutLifetimeSeconds });
    });
    app.get(`${customerPath}/purchases`, { onRequest: [app.rateLimitGuard('reads')] }, async (request, reply) => {
        const session = checkout(request);
        if (!session)
            return reply.code(401).send(expired);
        const { customerName, meterNumber, tariffKoboPerKwh } = session.account;
        return {
            account: { customerName, meterNumber, tariffKoboPerKwh },
            transfer: approval ? { amountKobo: approval.amountKobo } : null,
            purchases: (await repository.list(pilot, session.sessionId)).map(customerPurchase)
        };
    });
    app.post(`${customerPath}/purchases`, { onRequest: [app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const session = checkout(request);
        if (!session)
            return reply.code(401).send(expired);
        const input = createInput.safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ code: 'invalid_amount', message: 'Enter a positive naira amount with up to two decimal places.' });
        if (approval && input.data.amount !== approval.amountKobo)
            return reply.code(400).send({
                code: 'amount_outside_approval', message: 'Use the amount approved for this pilot top-up.'
            });
        const purchase = await repository.create(input.data.requestId, session.sessionId, session.account, input.data.amount);
        if (!purchase)
            return reply.code(409).send({ code: 'purchase_reference_conflict', message: 'Reload the checkout to request a fresh purchase reference.' });
        return reply.code(201).send(customerPurchase(purchase));
    });
    app.post(`${customerPath}/purchases/:id/report`, { onRequest: [app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const session = checkout(request);
        if (!session)
            return reply.code(401).send(expired);
        const params = purchaseParams.safeParse(request.params);
        const purchase = params.success ? await repository.report(pilot, params.data.id, session.sessionId) : null;
        if (!purchase)
            return reply.code(404).send({ code: 'purchase_not_found', message: 'This purchase is unavailable in the current checkout session.' });
        return customerPurchase(purchase);
    });
    if (live) {
        const confirmFromLedger = async (purchase) => {
            const account = await live.readAccount().catch(() => null);
            const rows = account?.dataSource.status === 'live' && account.providerId === pilot.providerCustomerId
                ? account.transactions.filter((entry) => entry.reference === purchase.reference) : [];
            const match = rows.length === 1 ? rows[0] : null;
            if (match && match.category === 'PAY' && match.providerId && match.accountBalance !== null &&
                Math.round(match.amount * 100) === purchase.amountKobo && (!match.customerId || match.customerId === pilot.providerCustomerId)) {
                await repository.confirmLive(purchase, { id: match.providerId, postedAt: match.timestamp, balanceNgn: match.accountBalance });
            }
            else {
                await repository.reviewLive(purchase.id, rows.length
                    ? 'SteamaCo returned conflicting payment evidence. Review the provider transaction ledger.'
                    : 'SteamaCo has yet to confirm this credit. Check the provider ledger again before any further action.');
            }
            return repository.findLive(pilot, purchase.id);
        };
        app.post(`${staffPath}/purchases/:id/check`, { onRequest: [...staff, app.rateLimitGuard('management_ops')] }, async (request, reply) => {
            const parsed = purchaseParams.safeParse(request.params);
            const order = parsed.success ? await repository.findLive(pilot, parsed.data.id) : null;
            if (!order?.verifiedAt)
                return reply.code(404).send({ code: 'purchase_not_found', message: 'No verified live transfer was found for this order.' });
            return order.status === 'credited' ? order : confirmFromLedger(order);
        });
        app.post(`${staffPath}/purchases/:id/verify`, { onRequest: [...staff, app.rateLimitGuard('management_ops')] }, async (request, reply) => {
            if (!approval)
                return reply.code(409).send(unavailable);
            const params = purchaseParams.safeParse(request.params);
            const input = liveCreditInput.safeParse(request.body);
            if (!params.success || !input.success)
                return reply.code(400).send({
                    code: 'test_credit_confirmation_required', message: 'Confirm that this test will add the approved amount to the real SteamaCo balance.'
                });
            const { amount } = input.data;
            const order = await repository.findLive(pilot, params.data.id);
            if (!order?.reportedAt || order.approvalReference !== approval.reference ||
                order.amountKobo !== amount || amount !== approval.amountKobo)
                return reply.code(409).send({
                    code: 'live_purchase_mismatch', message: 'The simulated transfer must match the approved order and amount.'
                });
            if (order.verifiedAt)
                return order;
            const before = await live.readAccount().catch(() => null);
            if (!before || before.dataSource.status !== 'live' || before.providerId !== pilot.providerCustomerId ||
                before.assignedMeterNumber !== pilot.meterNumber || before.accountBalance === null)
                return reply.code(503).send(providerUnavailable);
            if (before.transactions.some((transaction) => transaction.reference === order.reference))
                return reply.code(409).send({
                    code: 'provider_reference_already_exists', message: 'This reference is already present in SteamaCo. Review it before recording the transfer.'
                });
            const claimed = await repository.claimLive(pilot, order.id, amount, request.user.sub, before.accountBalance);
            if (!claimed)
                return reply.code(409).send({
                    code: 'live_purchase_already_claimed', message: 'Another verification changed this order. Refresh its current status.'
                });
            try {
                await live.submit(pilot.providerCustomerId, amount, claimed.reference);
            }
            catch (error) {
                // A provider error may occur after the transaction committed. The ledger resolves the outcome.
                const failure = error instanceof Error && /^payment_http_\d{3}$/.test(error.message) ? error.message : 'provider_response_unavailable';
                request.log.warn({ purchaseId: claimed.id, failure }, 'Live credit submission requires provider confirmation');
            }
            return confirmFromLedger(claimed);
        });
        return;
    }
    app.post(`${staffPath}/purchases/:id/verify`, { onRequest: [...staff, app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const params = purchaseParams.safeParse(request.params);
        const input = creditInput.safeParse(request.body);
        if (!params.success || !input.success)
            return reply.code(400).send({
                code: 'invalid_test_verification', message: 'Enter the matching amount and a reference beginning with SIM-BANK-.'
            });
        try {
            // This is an atomic local simulation. The test feature has no provider write client.
            const purchase = await repository.credit(pilot, params.data.id, input.data.amount, input.data.bankReference, request.user.sub);
            if (!purchase)
                return reply.code(409).send({
                    code: 'test_credit_conflict',
                    message: 'Check that the test transfer has been reported, the amount matches, and the purchase is still awaiting verification.'
                });
            return purchase;
        }
        catch (error) {
            if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
                return reply.code(409).send({ code: 'test_bank_reference_used', message: 'This simulated bank reference is already linked to another purchase.' });
            }
            throw error;
        }
    });
};
exports.registerPrepaidTestRoutes = registerPrepaidTestRoutes;
