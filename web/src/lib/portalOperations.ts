import type { StaffAccess } from './administration.js';
export interface PortalMessage {
  id: string; from_staff: boolean; file_type: string | null; message: string; created_at: string;
}
export interface PortalCase {
  id: string; email: string; digital_number: string; order_id: string | null; order_reference: string | null;
  announcement: boolean; assigned_to: string | null; site_name: string | null;
  subject: string; status: string; updated_at: string;
}
export interface PortalWorkspace {
  access: StaffAccess;
  cases: PortalCase[];
  recipients: { digital_number: string; customer_name: string; site_name: string | null }[];
  agents: { username: string; sites: string[] | null; verified: boolean }[];
  sites: string[];
  notices: { id: string; kind: string; title: string; digital_number: string | null; site_name: string | null; effective_at: string; published_by: string }[];
  refunds: { order_id: string; reference: string; reason: string; amount_kobo: number; opened_by: string;
    status: string; provider_transaction_id:string|null; bank_approval: string | null; meter_approval: string | null; bank_reference: string | null; bank_returned_at: string | null; reversal_id: string | null; reversed_at: string | null }[];
}
export interface PortalFinance {
  date: string;
  debits: { id:string; reference:string; amount_kobo:number; beneficiary:string; result:string }[];
  deposits: { id: string; reference: string; amount_kobo: number; payer: string; bank_name: string;
    account_ending: string; order_id: string | null; order_reference: string | null; provider_transaction_id: string | null; result: string }[];
  unmatchedOrders: { id: string; reference: string; amount_kobo: number; status: string; transfer_reference: string }[];
  close: { actor: string; note: string; closed_at: string; snapshot: { debits?: unknown[]; deposits: unknown[]; unmatchedOrders: unknown[] } } | null;
}
export interface PortalAlert {
  target: string; kind: 'order' | 'meter' | 'delivery'; label: string; reason: string;
}
export function portalAlertHref(alert: PortalAlert) {
  if (alert.kind === 'order') return '/prepaid-purchases?id=' + encodeURIComponent(alert.target);
  if (alert.kind === 'meter') return '/prepaid-purchases?view=meters&meter=' + encodeURIComponent(alert.target);
  return '/prepaid-purchases?view=alerts';
}
