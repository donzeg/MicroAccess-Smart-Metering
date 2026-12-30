"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const settings_js_1 = require("../../src/administration/settings.js");
const integrations_js_1 = require("../../src/customerPortal/integrations.js");
const address = 'notifications@example.test';
function settings(sender) {
    const query = vitest_1.vi.fn(async (_sql, args) => ({
        rows: args[0] === 'sender' && sender ? [{ value: sender }] : []
    }));
    return { query };
}
(0, vitest_1.describe)('email sender', () => {
    (0, vitest_1.afterEach)(() => vitest_1.vi.unstubAllGlobals());
    (0, vitest_1.it)('uses the installation name for existing address-only configurations', async () => {
        (0, vitest_1.expect)(await (0, settings_js_1.emailFrom)(settings(), address)).toBe('MicroAccess Smart Metering <notifications@example.test>');
        (0, vitest_1.expect)(await (0, settings_js_1.emailFrom)(settings({ from: 'old@example.test' }), address)).toBe('MicroAccess Smart Metering <old@example.test>');
    });
    (0, vitest_1.it)('uses the same configured name for reports, notifications and customer verification', async () => {
        const from = await (0, settings_js_1.emailFrom)(settings({ from: address, name: 'Meter Services' }), address);
        const send = vitest_1.vi.fn(async (_url, _init) => Response.json({ id: 'test' }));
        vitest_1.vi.stubGlobal('fetch', send);
        const mail = (0, integrations_js_1.resendPortalEmail)('test', from);
        await mail.send('staff@example.test', 'Report', 'Report text', 'report', { html: '<p>Report</p>', attachments: [] });
        await mail.send('customer@example.test', 'Receipt', 'Receipt text', 'receipt');
        await (0, integrations_js_1.sendCustomerCode)('test', from, 'customer@example.test', '123456');
        (0, vitest_1.expect)(send.mock.calls.map(([, options]) => JSON.parse(String(options.body)).from))
            .toEqual(Array(3).fill('Meter Services <notifications@example.test>'));
    });
    (0, vitest_1.it)('rejects names that could add another address or header', () => {
        for (const name of ['', 'Name <other@example.test>', 'Name\r\nBcc: other@example.test']) {
            (0, vitest_1.expect)(settings_js_1.senderName.safeParse(name).success).toBe(false);
        }
    });
});
