import type { CollectionsLedger } from '#lib/collections.js';
import type { EnergyMix, FloorAnalysis, OperationsOverview, RevenueAnalysis } from '#lib/types.js';

export interface ExecutiveFinance {
	collections: (CollectionsLedger & { series: { start: string; grossKobo: number; refundedKobo: number }[] }) | null;
	suppliers: {
		months: { month: string; bills: number; amountNgn: number }[];
		latest: { billingCycle: string; billedUnitsKwh: number; totalAmountDueNgn: number } | null;
	} | null;
	failures: string[];
}

export interface ExecutiveEnergy {
	operations: Pick<OperationsOverview, 'dataSource' | 'summary' | 'exceptions'> | null;
	energyMix: Pick<EnergyMix, 'dataSource' | 'summary' | 'sourceTopology' | 'buckets'> | null;
	revenue: Pick<RevenueAnalysis, 'dataSource' | 'summary' | 'tariff' | 'sourceTopology' | 'buckets'> | null;
	floorAnalysis: {
		dataSource: FloorAnalysis['dataSource'];
		floors: Pick<FloorAnalysis['floors'][number], 'key' | 'label' | 'positionCount' | 'reportingPositionCount' | 'usageKwh' | 'estimatedValueNgn'>[];
	} | null;
	failures: string[];
}
