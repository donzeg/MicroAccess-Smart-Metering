import type { SteamaMeterSummary } from './steamaOperations.js';

export type SteamaResourceState = 'available' | 'empty' | 'unavailable';

export interface SteamaResourceEvidence {
  key: string;
  label: string;
  category: 'scope' | 'connectivity' | 'topology' | 'energy' | 'finance' | 'reporting' | 'reference';
  path: string;
  state: SteamaResourceState;
  recordCount: number;
  sampleLabels: string[];
  errorCode: string | null;
}

export interface SteamaTimeSeriesEvidence {
  key: string;
  label: string;
  path: string;
  state: SteamaResourceState;
  pointCount: number;
  latestTimestamp: string | null;
  latestValues: Record<string, number | string | boolean | null>;
  errorCode: string | null;
}

export interface SteamaProviderReportEvidence {
  id: string;
  name: string;
  reportType: string;
  author: string | null;
}

export interface MeterOnboardingAssessment {
  providerId: string;
  meterNumber: string;
  name: string;
  customerName: string | null;
  operationalRole: SteamaMeterSummary['operationalRole'];
  connectivity: SteamaMeterSummary['connectivity'];
  readiness: 'ready_for_observation' | 'needs_attention';
  issues: Array<
    | 'unassigned'
    | 'unclassified_role'
    | 'never_online'
    | 'stale_or_offline'
    | 'missing_reading'
    | 'missing_communication_method'
    | 'missing_network_provider'
  >;
}

export interface InvalidPayment {
  id: string;
  customerId: string | null;
  customerName: string | null;
  site: string | null;
  meterNumber: string | null;
  reference: string | null;
  provider: string | null;
  amount: string | null;
  currency: string | null;
  reason: string;
  timestamp: string | null;
}

export interface SteamaIntelligenceSnapshot {
  dataSource: {
    provider: 'SteamaCo';
    mode: 'live_read_only';
    retrievedAt: string;
    range: { from: string; to: string; timezone: 'Africa/Lagos' };
    cached: boolean;
  };
  scope: {
    companyName: string | null;
    currency: string | null;
    capabilities: {
      canRead: boolean | null;
      canCreate: boolean | null;
      canEdit: boolean | null;
      canReport: boolean | null;
      canMessage: boolean | null;
      canManageAccounts: boolean | null;
      canSendUnsafeCommands: boolean | null;
    };
  };
  summary: {
    resourcesChecked: number;
    resourcesAvailable: number;
    resourcesEmpty: number;
    resourcesUnavailable: number;
    metersObserved: number;
    metersOnline: number;
    metersNeverOnline: number;
    metersNeedingOnboardingAttention: number;
    providerAlerts: number;
    providerReports: number;
    invalidPayments: number;
  };
  connectivity: {
    communicationMethods: string[];
    networkProviders: string[];
    gatewayCount: number;
    providerAlertCount: number;
    dlmsEventCount: number;
    availability: SteamaTimeSeriesEvidence[];
  };
  onboarding: {
    readyForObservation: number;
    needsAttention: number;
    assessments: MeterOnboardingAssessment[];
  };
  topology: {
    siteCount: number;
    feederCount: number;
    inverterCount: number;
    utilityCount: number;
    tagCount: number;
    manufacturerCount: number;
    oemCount: number;
  };
  energyAndFinance: {
    series: SteamaTimeSeriesEvidence[];
    providerReports: SteamaProviderReportEvidence[];
    providerReportCount: number;
    invalidPaymentCount: number;
    invalidPayments: InvalidPayment[];
    paymentTransactionCount: number;
    usageChargeTransactionCount: number;
  };
  resources: SteamaResourceEvidence[];
  writeReadiness: {
    providerWritesEnabled: false;
    paymentPosting: 'disabled_pending_named_test';
    messaging: 'disabled_pending_consent_and_delivery_contract';
    configuration: 'disabled_pending_approval_and_audit';
    deviceCommands: 'disabled_pending_named_device_and_rollback';
  };
  warnings: string[];
}

export interface PaymentTestPreparationInput {
  customerId: string;
  amountNgn: number;
  reference: string;
  expectedStartingBalanceNgn: number;
  approvalReference: string;
}

export interface PaymentTestPreparation {
  preparedAt: string;
  executable: false;
  readyForApproval: boolean;
  customer: {
    providerId: string;
    displayName: string | null;
    currentBalanceNgn: number | null;
    existsInObservedTenant: boolean;
  };
  checks: Array<{
    key: string;
    passed: boolean;
    message: string;
  }>;
  requestPreview: {
    method: 'POST';
    path: string;
    body: { amount: string; category: 'PAY'; reference: string };
  };
  nextStep: string;
}
