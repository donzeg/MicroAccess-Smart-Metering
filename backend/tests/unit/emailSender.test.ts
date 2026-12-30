import type { Pool } from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emailFrom, senderName } from '../../src/administration/settings.js';
import { resendPortalEmail, sendCustomerCode } from '../../src/customerPortal/integrations.js';

const address = 'notifications@example.test';
function settings(sender?: object) {
  const query = vi.fn(async (_sql: string, args: string[]) => ({
    rows: args[0] === 'sender' && sender ? [{value:sender}] : []
  }));
  return { query } as unknown as Pool;
}

describe('email sender', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses the installation name for existing address-only configurations', async () => {
    expect(await emailFrom(settings(),address)).toBe('MicroAccess Smart Metering <notifications@example.test>');
    expect(await emailFrom(settings({from:'old@example.test'}),address)).toBe('MicroAccess Smart Metering <old@example.test>');
  });

  it('uses the same configured name for reports, notifications and customer verification', async () => {
    const from = await emailFrom(settings({from:address,name:'Meter Services'}),address);
    const send = vi.fn(async (_url: string, _init: RequestInit) => Response.json({id:'test'}));
    vi.stubGlobal('fetch',send);
    const mail = resendPortalEmail('test',from);
    await mail.send('staff@example.test','Report','Report text','report',{html:'<p>Report</p>',attachments:[]});
    await mail.send('customer@example.test','Receipt','Receipt text','receipt');
    await sendCustomerCode('test',from,'customer@example.test','123456');
    expect(send.mock.calls.map(([,options]) => JSON.parse(String(options.body)).from))
      .toEqual(Array(3).fill('Meter Services <notifications@example.test>'));
  });

  it('rejects names that could add another address or header', () => {
    for (const name of ['','Name <other@example.test>','Name\r\nBcc: other@example.test']) {
      expect(senderName.safeParse(name).success).toBe(false);
    }
  });
});
