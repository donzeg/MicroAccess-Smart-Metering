export type MeterConnectivity = 'online' | 'offline' | 'never_online' | 'unknown';
export type MeterFreshnessBucket =
	| 'online'
	| 'under_24_hours'
	| 'one_to_three_days'
	| 'four_to_seven_days'
	| 'eight_to_fourteen_days'
	| 'over_fourteen_days'
	| 'never_online'
	| 'unknown';
export type MeterOperationalRole =
	| 'grid_source'
	| 'solar_source'
	| 'generator_source'
	| 'distribution_or_bulk'
	| 'customer_load'
	| 'unknown';

export type EnergyMixPeriod = 'hourly' | 'daily' | 'weekly' | 'monthly';
export type EnergyMixTargetStatus = 'within_target' | 'below_target' | 'above_target' | 'no_data';

export interface AedcBillCheck {
	key: 'meter_units' | 'energy_charge' | 'vat' | 'current_bill' | 'amount_due';
	label: string;
	expected: number;
	recorded: number;
	variance: number;
	unit: 'kWh' | 'NGN';
	matched: boolean;
}

export interface AedcBill {
	id: string;
	billNumber: string;
	accountNumber: string;
	meterNumber: string;
	billingPeriodStart: string;
	billingPeriodEnd: string;
	billingCycle: string;
	dueDate: string | null;
	previousActualReadingKwh: number;
	latestActualReadingKwh: number;
	multiplier: number;
	billedUnitsKwh: number;
	tariffNgnPerKwh: number;
	vatRatePercent: number;
	energyChargeNgn: number;
	vatAmountNgn: number;
	currentBillNgn: number;
	paymentNgn: number;
	netArrearsNgn: number;
	totalAmountDueNgn: number;
	sourceReference: string;
	notes: string;
	recordedBy: string;
	createdAt: string;
	updatedAt: string;
	validation: {
		status: 'matched' | 'review_required';
		checkedAt: string;
		checks: AedcBillCheck[];
	};
}

export interface AedcBillInput {
	documentId?:string;
	correction?:{id:string;updatedAt:string;reason:string};
	history?:{kind:string;date:string;amountKobo:number|null}[];
	billNumber: string;
	accountNumber: string;
	meterNumber: string;
	billingPeriodStart: string;
	billingPeriodEnd: string;
	billingCycle: string;
	dueDate: string | null;
	previousActualReadingKwh: number;
	latestActualReadingKwh: number;
	multiplier: number;
	billedUnitsKwh: number;
	tariffNgnPerKwh: number;
	vatRatePercent: number;
	energyChargeNgn: number;
	vatAmountNgn: number;
	currentBillNgn: number;
	paymentNgn: number;
	netArrearsNgn: number;
	totalAmountDueNgn: number;
	sourceReference: string;
	notes: string;
}

export interface MeterSummary {
	providerId: string;
	meterNumber: string;
	name: string;
	model: string;
	manufacturer: string;
	siteName: string;
	customerId: string | null;
	customerName: string | null;
	assigned: boolean;
	operationalRole: MeterOperationalRole;
	roleEvidence: 'provider_label' | 'model_rule' | 'assignment' | 'unclassified';
	connectivity: MeterConnectivity;
	connectivityLabel: string;
	freshnessBucket: MeterFreshnessBucket;
	lastReadingAt: string | null;
	latestReadingKwh: number | null;
	relayOn: boolean | null;
	communicationMethod: string;
	signalStrength: number | null;
	simProvider: string;
	simIccid: string;
	phase: string;
	criticalError: boolean | null;
	lidTamper: boolean | null;
}

export interface CustomerSummary {
	providerId: string;
	firstName: string;
	lastName: string;
	displayName: string;
	accountNumber: string;
	siteName: string;
	assignedMeterNumber: string | null;
	accountBalance: number | null;
	energyBalanceKwh: number | null;
	providerEnergyBalanceKwh: number | null;
	energyBalanceSource: 'provider' | 'derived_from_monetary_balance' | 'unavailable';
	energyBalanceRateNgnPerKwh: number | null;
	energyPrice: number | null;
	tariffBand: string;
	tariffMismatch: boolean;
	controlType: string;
}

export type FloorKey =
	| 'ground-floor'
	| 'first-floor'
	| 'second-floor'
	| 'third-floor'
	| 'fourth-floor'
	| 'fifth-floor'
	| 'unclassified';

export type FloorMappingEvidence = 'structured_name' | 'legacy_code' | 'unclassified';

export type FloorTenancySource = 'provider_snapshot' | 'management_record';

export interface FloorTenancyRecord {
	id: string;
	providerCustomerId: string;
	tenantName: string;
	source: FloorTenancySource;
	effectiveFrom: string;
	effectiveTo: string | null;
	firstObservedAt: string;
	lastObservedAt: string;
	evidenceReference: string;
	createdBy: string;
}

export interface FloorPositionTenancyTimeline {
	providerCustomerId: string;
	siteKey: string;
	floorKey: FloorKey;
	floorLevel: number | null;
	positionLabel: string;
	providerPositionName: string;
	mappingEvidence: FloorMappingEvidence;
	providerTenantName: string;
	providerTenantObservedAt: string;
	currentTenantName: string | null;
	currentTenantSource: FloorTenancySource | null;
	providerDrift: boolean;
	historyTrackedFrom: string | null;
	tenancies: FloorTenancyRecord[];
}

export interface TenantUsageAttribution {
	tenantName: string;
	source: FloorTenancySource | 'unattributed';
	effectiveFrom: string | null;
	effectiveTo: string | null;
	usageKwh: number;
	estimatedValueNgn: number;
	observedIntervals: number;
}

export interface FloorPositionUsage {
	customerId: string;
	providerPositionName: string;
	positionLabel: string;
	tenantName: string;
	providerTenantName: string;
	tenantRecordSource: FloorTenancySource | null;
	providerTenantDrift: boolean;
	historyTrackedFrom: string | null;
	tenancyHistory: FloorTenancyRecord[];
	tenantUsage: TenantUsageAttribution[];
	occupancyStatus: 'named_tenant' | 'estate_placeholder' | 'not_recorded';
	floorKey: FloorKey;
	floorLabel: string;
	floorLevel: number | null;
	mappingEvidence: FloorMappingEvidence;
	meterIds: string[];
	meterNumbers: string[];
	meterCount: number;
	onlineMeterCount: number;
	usageKwh: number;
	registerRecoveredKwh: number;
	attributedUsageKwh: number;
	unattributedUsageKwh: number;
	tenantAttributionCoveragePercent: number;
	estimatedValueNgn: number;
	observedIntervals: number;
	expectedIntervals: number;
	coveragePercent: number;
	firstReadingAt: string | null;
	latestReadingAt: string | null;
}

export interface FloorUsageSummary {
	key: FloorKey;
	label: string;
	level: number | null;
	positionCount: number;
	meteredPositionCount: number;
	reportingPositionCount: number;
	meterCount: number;
	onlineMeterCount: number;
	usageKwh: number;
	registerRecoveredKwh: number;
	attributedUsageKwh: number;
	unattributedUsageKwh: number;
	tenantAttributionCoveragePercent: number;
	sharePercent: number;
	estimatedValueNgn: number;
	observedIntervals: number;
	expectedIntervals: number;
	coveragePercent: number;
}

export interface FloorUsageBucket {
	key: string;
	label: string;
	from: string;
	to: string;
	totalKwh: number;
	registerRecoveredKwh: number;
	floors: Array<{ floorKey: FloorKey; usageKwh: number }>;
}

export interface FloorAnalysis {
	dataSource: {
		provider: 'SteamaCo';
		mode: 'live_read_only';
		retrievedAt: string;
		scope: 'provider_customer_meter_directives';
		cached: boolean;
	};
	site: { name: 'Na-Aka Hub'; structure: 'Ground floor plus Floors 1–5' };
	period: EnergyMixPeriod;
	range: { from: string; to: string; timezone: 'Africa/Lagos' };
	tariff: {
		retailNgnPerKwh: number;
		tariffBand: string;
		currency: 'NGN';
		status: 'provider_synchronized' | 'configured_bootstrap' | 'provider_mismatch';
		effectiveFrom: string;
		source: 'msm_configuration' | 'steama_observation';
		versionsApplied: number;
		mismatchedCustomerCount: number;
	};
	summary: {
		totalPositions: number;
		classifiedPositions: number;
		unclassifiedPositions: number;
		meteredPositions: number;
		reportingPositions: number;
		totalMeters: number;
		onlineMeters: number;
		totalUsageKwh: number;
		registerRecoveredKwh: number;
		registerRecoveryEvents: number;
		attributedUsageKwh: number;
		unattributedUsageKwh: number;
		tenantAttributionCoveragePercent: number;
		classifiedUsageKwh: number;
		unclassifiedUsageKwh: number;
		estimatedValueNgn: number;
		observedIntervals: number;
		expectedIntervals: number;
		coveragePercent: number;
	};
	floors: FloorUsageSummary[];
	positions: FloorPositionUsage[];
	buckets: FloorUsageBucket[];
	warnings: string[];
}

export interface MeterReadingPoint {
	timestamp: string;
	readingKwh: number | null;
	usageKwh: number | null;
	anomalous: boolean;
	meterId: string;
	meterNumber: string;
	customerId: string | null;
	customerName: string | null;
}

export interface MeterHistory {
	dataSource: {
		provider: 'SteamaCo';
		mode: 'live_read_only' | 'local_archive';
		retrievedAt: string;
		scope: 'provider_recent_window' | 'local_historical_archive';
	};
	meter: { providerId: string; meterNumber: string; name: string };
	coverage: { from: string | null; to: string | null; readingCount: number };
	summary: {
		firstReadingKwh: number | null;
		latestReadingKwh: number | null;
		registerChangeKwh: number | null;
		intervalUsageKwh: number | null;
		anomalyCount: number;
	};
	readings: MeterReadingPoint[];
	warnings: string[];
}

export type MeterReportScope = 'all' | 'source' | 'bulk' | 'customer_load' | 'unclassified';

export interface MeterUsageReportRow {
	providerId: string;
	meterNumber: string;
	name: string;
	operationalRole: MeterOperationalRole;
	customerId: string | null;
	customerName: string | null;
	connectivity: MeterConnectivity;
	connectivityLabel: string;
	openingRegisterKwh: number | null;
	closingRegisterKwh: number | null;
	recordedUsageKwh: number;
	registerRecoveredKwh: number;
	usageKwh: number;
	estimatedValueNgn: number;
	observedIntervals: number;
	expectedIntervals: number;
	coveragePercent: number;
	recoveryEvents: number;
	anomalyCount: number;
	ignoredRegisterDrops: number;
	firstReadingAt: string | null;
	latestReadingAt: string | null;
}

export interface MeterUsageReport {
	dataSource: {
		provider: 'SteamaCo';
		mode: 'live_read_only';
		retrievedAt: string;
		scope: 'meter_usage_report';
	};
	range: { from: string; to: string; timezone: 'Africa/Lagos' };
	filters: { scope: MeterReportScope; meterIds: string[] };
	tariff: {
		retailNgnPerKwh: number;
		tariffBand: string;
		currency: 'NGN';
		status: 'provider_synchronized' | 'configured_bootstrap' | 'provider_mismatch';
		effectiveFrom: string;
		source: 'msm_configuration' | 'steama_observation';
		versionsApplied: number;
		mismatchedCustomerCount: number;
	};
	summary: {
		aggregateComparable: boolean;
		meterCount: number;
		reportingMeterCount: number;
		totalUsageKwh: number;
		recordedUsageKwh: number;
		registerRecoveredKwh: number;
		estimatedValueNgn: number;
		observedIntervals: number;
		expectedIntervals: number;
		coveragePercent: number;
		recoveryEvents: number;
		anomalyCount: number;
		unavailableMeterCount: number;
	};
	rows: MeterUsageReportRow[];
	warnings: string[];
}

export interface EnergyMixBucket {
	key: string;
	label: string;
	from: string;
	to: string;
	solarKwh: number;
	gridKwh: number;
	generatorKwh: number;
	totalKwh: number;
	registerRecoveredKwh: number;
	energyValueNgn: number;
	solarValueNgn: number;
	gridValueNgn: number;
	generatorValueNgn: number;
	sourceReadings: { solar: boolean; grid: boolean; generator: boolean };
	unpricedKwh: number;
	solarPercent: number;
	gridPercent: number;
	generatorPercent: number;
	matchedIntervals: number;
	expectedIntervals: number;
	coveragePercent: number;
}

export interface UsagePerformancePeriod {
	key: string;
	label: string;
	from: string;
	to: string;
	sourceKwh: number | null;
	sourceValueNgn: number | null;
	solarKwh: number | null;
	solarValueNgn: number | null;
	gridKwh: number | null;
	gridValueNgn: number | null;
	generatorKwh: number | null;
	generatorValueNgn: number | null;
	customerKwh: number | null;
	customerValueNgn: number | null;
	differenceKwh: number | null;
	differenceNgn: number | null;
	estimatedOperatingProfitNgn: number | null;
	matchedIntervals: number;
	expectedIntervals: number;
	coveragePercent: number;
	reportingMeters: number;
	customerIntervals: number;
	recoveredSourceKwh: number;
	recoveredCustomerKwh: number;
	unpricedKwh: number;
}

export interface UsagePerformance {
	dataSource: Pick<EnergyMix['dataSource'], 'retrievedAt' | 'cached'>;
	period: EnergyMixPeriod;
	range: EnergyMix['range'];
	sourceTopology: SourceTopology;
	tariff: { band: string; rates: number[] };
	summary: UsagePerformancePeriod;
	buckets: UsagePerformancePeriod[];
	customerMeters: {
		providerId: string;
		meterNumber: string;
		customerName: string | null;
		usageKwh: number | null;
		valueNgn: number | null;
		observedIntervals: number;
		status: 'reported' | 'missing' | 'unavailable';
	}[];
	usageCharges: {
		sourceNgn: number | null;
		customerNgn: number | null;
		sourceEntries: number;
		customerEntries: number;
		unmappedEntries: number;
	} | null;
}

export interface EnergyMixSourceMeter {
	providerId: string;
	meterNumber: string;
	name: string;
	role: 'solar_source' | 'grid_source' | 'generator_source';
	observedIntervals: number;
	recordedUsageKwh: number;
	registerRecoveredKwh: number;
	registerRecoveryEvents: number;
	ignoredRegisterDrops: number;
	firstReadingAt: string | null;
	latestReadingAt: string | null;
}

export interface EnergyMixPairComparison {
	configured: boolean;
	available: boolean;
	solarKwh: number;
	companionKwh: number;
	totalKwh: number;
	solarPercent: number | null;
	companionPercent: number | null;
	matchedActiveIntervals: number;
	companionActiveIntervals: number;
	coveragePercent: number;
	targetStatus: EnergyMixTargetStatus;
}

export interface SourceTopology {
	gridSourceIncludesGenerator: boolean;
	generatorSeparatelyMetered: boolean;
	generatorMeterStatus: 'unconfigured' | 'awaiting_first_reading' | 'reporting';
	sharedSupplyLabel: 'AEDC / generator supply' | 'AEDC grid' | 'Conventional supply';
	state: 'shared_aedc_generator_meter' | 'separate_aedc_and_generator_meters' | 'aedc_only';
	externalAedcReconciliation: 'unavailable_while_shared' | 'ready_for_md_meter_comparison';
}

export interface SourcePower {
  readings: {
    role: 'solar_source' | 'grid_source';
    meterNumber: string;
    name: string;
    cadenceMinutes: number;
    sample: { measuredAt: string; powerKw: number } | null;
    status: 'available' | 'missing' | 'unavailable';
  }[];
}

export interface SourceIntervals {
	from: string;
	to: string;
	meters: {
		providerId: string;
		meterNumber: string;
		status: 'available' | 'missing' | 'unavailable';
		interval: { from: string; to: string; kwh: number; sharedSupply: boolean } | null;
	}[];
}

export interface EnergyMixHour {
	from: string;
	to: string;
	solarKwh: number | null;
	gridKwh: number | null;
	generatorKwh: number | null;
}

export interface EnergyMix {
	dataSource: {
		provider: 'SteamaCo';
		mode: 'live_read_only';
		retrievedAt: string;
		scope: 'provider_meter_directives';
		cached: boolean;
	};
	period: EnergyMixPeriod;
	range: { from: string; to: string; timezone: 'Africa/Lagos' };
	target: { solarMinimumPercent: number; solarMaximumPercent: number };
	sourceTopology: SourceTopology;
	summary: {
		solarKwh: number;
		gridKwh: number;
		generatorKwh: number;
		totalKwh: number;
		registerRecoveredKwh: number;
		registerRecoveryEvents: number;
		ignoredRegisterDrops: number;
		solarPercent: number;
		gridPercent: number;
		generatorPercent: number;
		generatorConfigured: boolean;
		generatorActiveIntervals: number | null;
		estimatedGeneratorRuntimeHours: number | null;
		targetStatus: EnergyMixTargetStatus;
		solarVsGrid: EnergyMixPairComparison;
		solarVsGenerator: EnergyMixPairComparison;
		matchedIntervals: number;
		expectedIntervals: number;
		coveragePercent: number;
	};
	sourceMeters: EnergyMixSourceMeter[];
	buckets: EnergyMixBucket[];
	hourlyProfile?: EnergyMixHour[];
	warnings: string[];
}

export interface RevenueBucket {
	key: string;
	label: string;
	from: string;
	to: string;
	solarKwh: number;
	gridKwh: number;
	generatorKwh: number;
	totalKwh: number;
	registerRecoveredKwh: number;
	coveragePercent: number;
	customerUsageChargeNgn: number;
	usageChargeTransactions: number;
	sourceAccountChargeNgn: number;
	sourceAccountTransactions: number;
	solarSourceAccountChargeNgn: number;
	gridSourceAccountChargeNgn: number;
	generatorSourceAccountChargeNgn: number;
	unclassifiedUsageChargeNgn: number;
	unclassifiedUsageChargeTransactions: number;
	recordedPaymentNgn: number | null;
	paymentTransactions: number;
	solarAttributedChargeNgn: number;
	gridAttributedChargeNgn: number;
	generatorAttributedChargeNgn: number;
	energyValueNgn: number;
	accruedEnergyRevenueNgn: number;
	solarAccruedRevenueNgn: number;
	sharedSupplyAccruedRevenueNgn: number;
	generatorAccruedRevenueNgn: number;
}

export interface RevenueAnalysis {
	dataSource: {
		provider: 'SteamaCo';
		mode: 'live_read_only';
		retrievedAt: string;
		scope: 'provider_usage_charge_ledger_and_meter_directives';
		cached: boolean;
	};
	period: EnergyMixPeriod;
	range: { from: string; to: string; timezone: 'Africa/Lagos' };
	tariff: {
		retailNgnPerKwh: number;
		tariffBand: string;
		currency: 'NGN';
		status: 'provider_synchronized' | 'configured_bootstrap' | 'provider_mismatch';
		effectiveFrom: string;
		source: 'msm_configuration' | 'steama_observation';
		versionsApplied: number;
		mismatchedCustomerCount: number;
	};
	sourceTopology: SourceTopology;
	costs: {
		status: 'not_configured';
		aedcSupplierPayableNgn: null;
		generatorFuelCostNgn: null;
		solarOperatingCostNgn: null;
	};
	summary: {
		customerUsageChargeNgn: number;
		usageChargeTransactions: number;
		sourceAccountChargeNgn: number;
		sourceAccountTransactions: number;
		solarSourceAccountChargeNgn: number;
		gridSourceAccountChargeNgn: number;
		generatorSourceAccountChargeNgn: number;
		unclassifiedUsageChargeNgn: number;
		unclassifiedUsageChargeTransactions: number;
		excludedUsageChargeNgn: number;
		latestCustomerUsageChargeAt: string | null;
		latestSourceAccountChargeAt: string | null;
		recordedPaymentNgn: number | null;
		paymentTransactions: number;
		collectionsAvailable: boolean;
		energyValueNgn: number;
		accruedEnergyRevenueNgn: number;
		solarAccruedRevenueNgn: number;
		sharedSupplyAccruedRevenueNgn: number;
		generatorAccruedRevenueNgn: number;
		solarAttributedChargeNgn: number;
		gridAttributedChargeNgn: number;
		generatorAttributedChargeNgn: number;
		unallocatedCustomerChargeNgn: number;
		chargeAllocationCoveragePercent: number | null;
		solarEnergyValueNgn: number;
		gridEnergyValueNgn: number;
		generatorEnergyValueNgn: number;
		solarKwh: number;
		gridKwh: number;
		generatorKwh: number;
		totalKwh: number;
		registerRecoveredKwh: number;
		registerRecoveryEvents: number;
		ignoredRegisterDrops: number;
		solarPercent: number;
		gridPercent: number;
		generatorPercent: number;
		matchedIntervals: number;
		expectedIntervals: number;
		coveragePercent: number;
	};
	buckets: RevenueBucket[];
	warnings: string[];
}

export interface CustomerDetail extends CustomerSummary {
	dataSource: { retrievedAt: string; status: 'live' | 'cached' | 'provider_unavailable' };
	meters: Array<{ providerId: string; meterNumber: string; name: string }>;
	balances: Array<{ timestamp: string; accountBalance: number }>;
	transactions: Array<{
		providerId: string;
		timestamp: string;
		category: string;
		amount: number;
		accountBalance: number | null;
		customerId: string;
		meterNumber: string;
		reference: string;
	}>;
	transactionSummary: {
		retrievedCount: number;
		totalAmount: number;
		usageChargeAmount: number;
		paymentAmount: number;
		from: string | null;
		to: string | null;
	};
	warnings: string[];
}

export interface CountSeriesItem {
	key: string;
	label: string;
	count: number;
}

export interface OperationsException {
	key: string;
	label: string;
	severity: 'critical' | 'high' | 'medium' | 'low';
	count: number;
	action: string;
}

export interface OperationsOverview {
	dataSource: {
		provider: 'SteamaCo';
		mode: 'live_read_only';
		retrievedAt: string;
		cached: boolean;
	};
	summary: {
		totalMeters: number;
		onlineMeters: number;
		neverOnlineMeters: number;
		assignedMeters: number;
		unassignedMeters: number;
		sourceMeters: number;
		customerLoadMeters: number;
		unclassifiedMeters: number;
		totalCustomers: number;
		customersWithoutMeter: number;
		totalSites: number;
	};
	freshnessDistribution: CountSeriesItem[];
	assignmentDistribution: CountSeriesItem[];
	roleDistribution: CountSeriesItem[];
	modelDistribution: CountSeriesItem[];
	exceptions: OperationsException[];
	meters: MeterSummary[];
	customers: CustomerSummary[];
	warnings: string[];
}

export type ManagementAlertSeverity = 'critical' | 'high' | 'medium' | 'low';
export type ManagementAlertCategory =
	| 'connectivity'
	| 'safety'
	| 'assignment'
	| 'customer'
	| 'commercial'
	| 'energy'
	| 'configuration'
	| 'data_quality';

export interface ManagementAlert {
	id: string;
	title: string;
	description: string;
	severity: ManagementAlertSeverity;
	category: ManagementAlertCategory;
	affectedCount: number;
	action: string;
	href: string;
	observedAt: string;
	source: 'operations' | 'energy_mix' | 'provider_intelligence' | 'customer_portal';
}

export interface ManagementAlertFeed {
	dataSource: {
		mode: 'live_read_only';
		retrievedAt: string;
	};
	activeConditionCount: number;
	affectedRecordCount: number;
	severityCounts: Record<ManagementAlertSeverity, number>;
	alerts: ManagementAlert[];
	warnings: string[];
}

export interface DashboardError {
	code: string;
	message: string;
}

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

export interface MeterOnboardingAssessment {
	providerId: string;
	meterNumber: string;
	name: string;
	customerName: string | null;
	operationalRole: MeterOperationalRole;
	connectivity: MeterConnectivity;
	readiness: 'ready_for_observation' | 'needs_attention';
	issues: string[];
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
		capabilities: Record<string, boolean | null>;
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
		providerReports: Array<{ id: string; name: string; reportType: string; author: string | null }>;
		providerReportCount: number;
		invalidPaymentCount: number;
		invalidPayments: Array<{
			id: string; customerId: string | null; customerName: string | null; site: string | null;
			meterNumber: string | null; reference: string | null; provider: string | null;
			amount: string | null; currency: string | null; reason: string; timestamp: string | null;
		}>;
		paymentTransactionCount: number;
		usageChargeTransactionCount: number;
	};
	resources: SteamaResourceEvidence[];
	writeReadiness: {
		providerWritesEnabled: false;
		paymentPosting: string;
		messaging: string;
		configuration: string;
		deviceCommands: string;
	};
	warnings: string[];
}
