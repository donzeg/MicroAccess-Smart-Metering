import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import type { ManualTransferAccount } from '../customerPortal/orders.js';

export const companyBrand = {
  name: 'MicroAccess',
  address: 'Plot 1059, Abutu Garba Street\nOff Odumegwu Ojukwu Crescent\nGudu District\nAbuja, Nigeria',
  logo: null as string | null
};
export const defaultPolicy = { secondApprovalKobo: 5_000_000, minimumKobo: 1, maximumKobo: 2_147_483_647, manualEnabled: true, gatewayEnabled: true };
export const validKobo = z.number().int().min(1).max(2_147_483_647);
export const policyInput = z.object({
  secondApprovalKobo: validKobo, minimumKobo: validKobo, maximumKobo: validKobo,
  manualEnabled: z.boolean(), gatewayEnabled: z.boolean()
}).refine(value => value.minimumKobo <= value.secondApprovalKobo && value.secondApprovalKobo <= value.maximumKobo,
  'The approval threshold must be between the minimum and maximum purchase amounts.');

type Database = Pool | PoolClient;
export async function setting<T>(db: Database, name: string, fallback: T, site?: string | null): Promise<T> {
  const row = (await db.query<{ value: T }>(`SELECT value FROM msm_admin_settings WHERE name=$1
    AND (site_key='' OR site_key=$2) AND effective_at<=NOW() ORDER BY (site_key=$2 AND site_key<>'') DESC,
    effective_at DESC,id DESC LIMIT 1`, [name, site?.toLowerCase() ?? ''])).rows[0];
  return row?.value ?? fallback;
}
export const collectionAccount = (db: Database, defaults: ManualTransferAccount | null) => setting(db,'collection',defaults);
export const purchasePolicy = (db: Database) => setting(db,'policy',defaultPolicy);
export const activeBrand = (db: Database) => setting(db,'branding',companyBrand);
export const agreedTariff = (db: Database, site?: string | null) => setting<{ tariffKobo: number } | null>(db,'tariff',null,site);

export async function audit(db: Database, actor: string, action: string, target: string,
  detail: object = {}, site: string | null = null) {
  await db.query('INSERT INTO msm_portal_audit(actor,action,target,detail,site_name) VALUES($1,$2,$3,$4,$5)',
    [actor,action,target,detail,site]);
}
