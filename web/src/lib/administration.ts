export const roleLabels = { owner:'Owner',admin:'Administrator',payments:'Finance reviewer',approver:'Finance approver',
  operator:'Site operations',support:'Customer support',management:'Management',audit:'Auditor' } as const;
export type StaffRole = keyof typeof roleLabels;
export const adminViews = { overview:'Management overview',users:'Users & roles',sites:'Sites & floors',settings:'Application settings',
  approvals:'Approvals',audit:'Audit history',integrations:'Integrations' } as const;
export type AdminView = keyof typeof adminViews;
export interface StaffAccess {
  actor:string; roles:StaffRole[]; sites:string[] | null; owner:boolean; finance:boolean; review:boolean; approve:boolean;
  buildings:boolean; support:boolean; administrators:boolean; management:boolean;
}
export const purchaseAccess = (access:StaffAccess) => access.finance || access.buildings || access.support;
export const changeLabels: Record<string,string> = {transfer:'Bank transfer',bank_refund:'Bank refund',meter_reversal:'Meter reversal',
  collection:'Collection account',policy:'Payment rules',sender:'Customer email sender',tariff:'Site tariff',branding:'Branding'};
export const summaryLabels = { payments:'Confirmed payments',credits:'Credit posted',refunds:'Bank refunds',reversals:'Meter reversals',
  receipts_expected:'Reported and confirmed purchases',credit_gap:'Confirmed payments awaiting credit',bank_deposits:'Imported bank deposits',
  unmatched_deposits:'Unmatched bank deposits',payment_review:'Payments to review',
  credit_pending:'Paid orders awaiting credit',meter_delay:'Meters with delayed readings',support_open:'Open support cases' } as const;
export interface AdminWorkspace {
  access: StaffAccess; accessByView:Record<AdminView,boolean>; view:AdminView; site:string; from:string; to:string;
  sites:{key:string;site_name:string;display_name:string;floors:string[]}[];
  staff?:{username:string;active:boolean;permissions:StaffRole[];sites:string[]|null}[]; ownerName?:string|null; manageStaff?:boolean;
  customers?:{email:string;site_name:string|null;meters:number;registered:number;suspended:boolean}[];
  meters?:{siteName:string;meterNumber:string;connectivity:string;lastReadingAt:string|null}[]; inventoryAt?:string|null;
  brand?:{name:string;address:string}; policy?:{minimumKobo:number;maximumKobo:number;secondApprovalKobo:number;manualEnabled:boolean;gatewayEnabled:boolean};
  collection?:{bankName:string;accountName:string;accountNumber:string}|null; sender?:{from:string|null}|null;
  tariff?:{tariffKobo:number}|null;
  history?:{id:string;name:string;site_key:string;effective_at:string;changed_by:string;value:Record<string,unknown>}[];
  changes?:{id:string;kind:string;state:string;target:string;site_name:string|null;reason:string;payload:Record<string,unknown>;
    requested_by:string;requested_at:string;decided_by:string|null;decided_at:string|null;decision_note:string|null;canDecide:boolean}[];
  audit?:{id:string;actor:string;action:string;target:string;detail:object;created_at:string;site_name:string|null}[];
  integrations?:{meterInventoryAt:string|null;emailConfigured:boolean;automaticPaymentConfigured:boolean;manualPaymentConfigured:boolean;
    mail:{queued:number;failures:number;last_delivery:string|null}};
  summary?:Record<keyof typeof summaryLabels,number | string | null>;
}
