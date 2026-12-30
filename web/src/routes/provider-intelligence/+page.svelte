<script lang="ts">
	import { Activity, CircleAlert, CircleCheck, Database, FileText, RadioTower, ShieldCheck, TriangleAlert, Waypoints } from '@lucide/svelte';
	import AppShell from '#lib/components/AppShell.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import { formatDateTime } from '#lib/format.js';
	import type { PageProps } from './$types';

	type IntelligenceTab = 'connectivity' | 'readiness' | 'energy' | 'reporting' | 'api';

	let { data }: PageProps = $props();
	let activeTab = $state<IntelligenceTab>('connectivity');
	let readinessFilter = $state<'attention' | 'all' | 'ready'>('attention');
	let resourceFilter = $state<'all' | 'available' | 'empty' | 'unavailable'>('all');
	let availabilityPage = $state(1);
	let availabilityPageSize = $state(10);
	let readinessPage = $state(1);
	let readinessPageSize = $state(10);
	let energyPage = $state(1);
	let energyPageSize = $state(8);
	let reportPage = $state(1);
	let reportPageSize = $state(6);
	let resourcePage = $state(1);
	let resourcePageSize = $state(9);
	let snapshot = $derived(data.snapshot);
	let payments = $derived(snapshot?.energyAndFinance.invalidPayments ?? []);
	let selectedPayment = $derived(data.payment && data.payment !== 'all' ? data.payment : null);
	let selected = $derived(payments.find(payment=>payment.id===selectedPayment));
	let paymentPage = $state(1);
	let paymentPageSize = $state(10);
	let visiblePayments = $derived(selectedPayment ? (selected ? [selected] : [])
		: payments.slice((paymentPage-1)*paymentPageSize,paymentPage*paymentPageSize));
	let paymentUnavailable = $derived(snapshot?.resources.find(item=>item.key==='invalidPayments')?.state==='unavailable');
	$effect(()=>{
		if (data.payment) activeTab='energy';
	});
	let onboarding = $derived((snapshot?.onboarding.assessments ?? []).filter((meter) =>
		readinessFilter === 'all' || (readinessFilter === 'ready' ? meter.readiness === 'ready_for_observation' : meter.readiness === 'needs_attention')
	));
	let pagedOnboarding = $derived(onboarding.slice((readinessPage - 1) * readinessPageSize, readinessPage * readinessPageSize));
	let resources = $derived((snapshot?.resources ?? []).filter((resource) => resourceFilter === 'all' || resource.state === resourceFilter));
	let pagedResources = $derived(resources.slice((resourcePage - 1) * resourcePageSize, resourcePage * resourcePageSize));
	let availability = $derived(snapshot?.connectivity.availability ?? []);
	let pagedAvailability = $derived(availability.slice((availabilityPage - 1) * availabilityPageSize, availabilityPage * availabilityPageSize));
	let energySeries = $derived(snapshot?.energyAndFinance.series ?? []);
	let pagedEnergySeries = $derived(energySeries.slice((energyPage - 1) * energyPageSize, energyPage * energyPageSize));
	let reports = $derived(snapshot?.energyAndFinance.providerReports ?? []);
	let pagedReports = $derived(reports.slice((reportPage - 1) * reportPageSize, reportPage * reportPageSize));
	const issueLabel = (value: string) => value.split('_').map((part) => part[0]?.toUpperCase() + part.slice(1)).join(' ');
	const selectReadinessFilter = (value: typeof readinessFilter) => { readinessFilter = value; readinessPage = 1; };
	const selectResourceFilter = (value: typeof resourceFilter) => { resourceFilter = value; resourcePage = 1; };
</script>

<svelte:head><title>Provider intelligence | MicroAccess Smart Metering</title></svelte:head>

<AppShell active="intelligence">
	<PageHeader
		eyebrow="SteamaCo capability observatory"
		title="Provider intelligence"
		description="Read-only visibility across connectivity, onboarding, topology, energy, reports and payment evidence exposed to the MicroAccess tenant."
		refreshHref={`/provider-intelligence?days=${data.days}&refresh=true${data.payment ? '&payment='+encodeURIComponent(data.payment) : ''}`}
	/>

	{#if data.error}
		<section class="state error"><CircleAlert size={20} /><div><strong>Provider intelligence could not be loaded</strong><span>{data.error.message}</span></div></section>
	{:else if snapshot}
		<section class="range-bar">
			<div><span>Evidence window</span><strong>{data.days} days</strong><small>Updated {formatDateTime(snapshot.dataSource.retrievedAt)}</small></div>
			<nav aria-label="Evidence window">
				<a class:active={data.days === 7} href="/provider-intelligence?days=7">7 days</a>
				<a class:active={data.days === 30} href="/provider-intelligence?days=30">30 days</a>
				<a class:active={data.days === 90} href="/provider-intelligence?days=90">90 days</a>
			</nav>
			<span class="read-only"><ShieldCheck size={14} /> Provider writes disabled</span>
		</section>

		<section class="summary-grid">
			<article><Database size={20} /><div><span>Resources checked</span><strong>{snapshot.summary.resourcesChecked}</strong><small>{snapshot.summary.resourcesAvailable} available · {snapshot.summary.resourcesEmpty} empty</small></div></article>
			<article><RadioTower size={20} /><div><span>Meters online</span><strong>{snapshot.summary.metersOnline}<small> / {snapshot.summary.metersObserved}</small></strong><small>{snapshot.summary.metersNeverOnline} never online</small></div></article>
			<article class:warn={snapshot.summary.metersNeedingOnboardingAttention > 0}><TriangleAlert size={20} /><div><span>Onboarding attention</span><strong>{snapshot.summary.metersNeedingOnboardingAttention}</strong><small>{snapshot.onboarding.readyForObservation} ready for observation</small></div></article>
			<article><Waypoints size={20} /><div><span>Topology records</span><strong>{snapshot.topology.feederCount + snapshot.topology.inverterCount}</strong><small>{snapshot.topology.feederCount} feeders · {snapshot.topology.inverterCount} inverters</small></div></article>
			<article><Activity size={20} /><div><span>Provider alerts</span><strong>{snapshot.summary.providerAlerts}</strong><small>{snapshot.connectivity.dlmsEventCount} DLMS events observed</small></div></article>
		</section>

		<div class="workspace-tabs" aria-label="Provider intelligence sections" role="tablist">
			<button class:active={activeTab === 'connectivity'} role="tab" aria-selected={activeTab === 'connectivity'} aria-controls="connectivity-panel" onclick={() => activeTab = 'connectivity'}><RadioTower size={16} /><span>Connectivity</span><b>{availability.length}</b></button>
			<button class:active={activeTab === 'readiness'} role="tab" aria-selected={activeTab === 'readiness'} aria-controls="readiness-panel" onclick={() => activeTab = 'readiness'}><TriangleAlert size={16} /><span>Meter readiness</span><b>{snapshot.onboarding.needsAttention}</b></button>
			<button class:active={activeTab === 'energy'} role="tab" aria-selected={activeTab === 'energy'} aria-controls="energy-panel" onclick={() => activeTab = 'energy'}><Activity size={16} /><span>Energy & finance</span><b>{energySeries.length}</b></button>
			<button class:active={activeTab === 'reporting'} role="tab" aria-selected={activeTab === 'reporting'} aria-controls="reporting-panel" onclick={() => activeTab = 'reporting'}><FileText size={16} /><span>Reports & backfill</span><b>{reports.length}</b></button>
			<button class:active={activeTab === 'api'} role="tab" aria-selected={activeTab === 'api'} aria-controls="api-panel" onclick={() => activeTab = 'api'}><Database size={16} /><span>Tenant API</span><b>{snapshot.resources.length}</b></button>
		</div>

		{#if activeTab === 'connectivity'}
			<section id="connectivity-panel" class="panel tab-panel" role="tabpanel">
				<header><div><p>Connectivity evidence</p><h2>Network and availability</h2></div><span class="section-count">{availability.length} meter series</span></header>
				<div class="metric-row"><span>Gateways</span><strong>{snapshot.connectivity.gatewayCount}</strong></div>
				<div class="metric-row"><span>Communication methods</span><strong>{snapshot.connectivity.communicationMethods.join(', ') || 'Not returned'}</strong></div>
				<div class="metric-row"><span>Network providers</span><strong>{snapshot.connectivity.networkProviders.join(', ') || 'Not returned'}</strong></div>
				<div class="series-list">
					{#each pagedAvailability as series (series.key)}
						<div><span>{series.label}</span><strong class={series.state}>{series.state === 'available' ? `${series.pointCount} points` : series.state}</strong></div>
					{:else}<p class="empty">No meter availability series were returned.</p>{/each}
				</div>
				<Pagination total={availability.length} page={availabilityPage} pageSize={availabilityPageSize} pageSizeOptions={[10, 20, 40]} onPageChange={(value) => availabilityPage = value} onPageSizeChange={(value) => { availabilityPageSize = value; availabilityPage = 1; }} />
			</section>
		{:else if activeTab === 'readiness'}
			<section id="readiness-panel" class="panel tab-panel" role="tabpanel">
				<header><div><p>Meter readiness</p><h2>Onboarding assessment</h2></div><div class="filters"><button class:active={readinessFilter === 'attention'} onclick={() => selectReadinessFilter('attention')}>Attention</button><button class:active={readinessFilter === 'ready'} onclick={() => selectReadinessFilter('ready')}>Ready</button><button class:active={readinessFilter === 'all'} onclick={() => selectReadinessFilter('all')}>All</button></div></header>
				<div class="table-wrap"><table>
					<thead><tr><th>Meter</th><th>Role</th><th>Customer</th><th>Connectivity</th><th>Readiness evidence</th></tr></thead>
					<tbody>{#each pagedOnboarding as meter (meter.providerId)}<tr>
						<td data-label="Meter"><a href={`/meters/${meter.providerId}`}><strong>{meter.meterNumber || meter.name}</strong><span>{meter.name}</span></a></td>
						<td data-label="Role">{issueLabel(meter.operationalRole)}</td><td data-label="Customer">{meter.customerName ?? 'Unassigned'}</td>
						<td data-label="Connectivity"><span class="status" class:good={meter.connectivity === 'online'}>{issueLabel(meter.connectivity)}</span></td>
						<td data-label="Evidence"><div class="chips">{#each meter.issues as issue}<span>{issueLabel(issue)}</span>{:else}<span class="good"><CircleCheck size={12} /> Ready for observation</span>{/each}</div></td>
					</tr>{:else}<tr><td colspan="5" class="empty">No meters match this readiness filter.</td></tr>{/each}</tbody>
				</table></div>
				<Pagination total={onboarding.length} page={readinessPage} pageSize={readinessPageSize} onPageChange={(value) => readinessPage = value} onPageSizeChange={(value) => { readinessPageSize = value; readinessPage = 1; }} />
			</section>
		{:else if activeTab === 'energy'}
			<section id="energy-panel" class="panel tab-panel" role="tabpanel">
				<header><div><p>SteamaCo</p><h2>Invalid payments</h2></div>
					{#if selectedPayment}<a href="/provider-intelligence?payment=all">View all payments</a>{/if}
				</header>
				{#if paymentUnavailable}
					<p class="unavailable">Payment records are temporarily unavailable. Refresh to try again.</p>
				{:else if selectedPayment && !selected}
					<p class="empty">This payment is no longer in the provider list. Check its status before retrying.</p>
				{:else if visiblePayments.length}
					<div class="table-wrap register">
						<table class="payments">
							<thead><tr><th>Payment</th><th>Customer & site</th><th>Meter at payment</th><th>Amount</th><th>Reason</th></tr></thead>
							<tbody>
								{#each visiblePayments as payment (payment.id)}
									<tr>
										<td data-label="Payment"><div>
											<a href={'/provider-intelligence?payment='+encodeURIComponent(payment.id)}>
												<strong>{payment.reference || 'Reference unavailable'}</strong>
											</a>
											<span>{formatDateTime(payment.timestamp)} {payment.timestamp ? 'WAT' : ''}</span>
											<span>{payment.provider ?? ''} · {payment.id}</span>
										</div></td>
										<td data-label="Customer & site"><div>
											<strong>{payment.customerName || payment.customerId || 'Customer unknown'}</strong>
											<span>{payment.site || 'Site unknown'}</span>
										</div></td>
										<td data-label="Meter"><div>
											{#if payment.meterNumber}<strong>{payment.meterNumber}</strong>
											{:else}<span class="status">Unmatched — needs review</span>{/if}
										</div></td>
										<td data-label="Amount"><strong>{payment.amount ? (payment.currency ?? '')+' '+payment.amount : 'Unavailable'}</strong></td>
										<td data-label="Reason">{payment.reason}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					{#if !selectedPayment}
						<Pagination total={payments.length} page={paymentPage} pageSize={paymentPageSize}
							onPageChange={(value)=>paymentPage=value} onPageSizeChange={(value)=>{paymentPageSize=value;paymentPage=1;}} />
					{/if}
				{:else}<p class="empty">SteamaCo returned no invalid payments.</p>{/if}
				<header><div><p>Energy and finance</p><h2>Documented time-series evidence</h2></div><span class="section-count">{energySeries.length} evidence series</span></header>
				<div class="metric-row"><span>PAY transactions</span><strong>{snapshot.energyAndFinance.paymentTransactionCount}</strong></div>
				<div class="metric-row"><span>Usage-charge transactions</span><strong>{snapshot.energyAndFinance.usageChargeTransactionCount}</strong></div>

				<div class="series-list">
					{#each pagedEnergySeries as series (series.key)}
						<div><span>{series.label}</span><strong class={series.state}>{series.state === 'available' ? `${series.pointCount} points` : series.state}</strong></div>
					{:else}<p class="empty">No energy or finance series were returned.</p>{/each}
				</div>
				<Pagination total={energySeries.length} page={energyPage} pageSize={energyPageSize} pageSizeOptions={[8, 16, 24]} onPageChange={(value) => energyPage = value} onPageSizeChange={(value) => { energyPageSize = value; energyPage = 1; }} />
			</section>
		{:else if activeTab === 'reporting'}
			<section id="reporting-panel" class="panel tab-panel" role="tabpanel">
				<header><div><p>Reporting and backfill evidence</p><h2>Provider report register</h2></div><span class="read-note">Read-only · creation disabled</span></header>
				<div class="resource-grid reports">{#each pagedReports as report (report.id)}<article>
					<div><span>{issueLabel(report.reportType)}</span><strong>{report.name}</strong><code>{report.author ?? 'Provider author not returned'}</code></div>
					<p class="available">available</p>
				</article>{:else}<p class="empty">No existing provider reports were returned. MSM historical archives remain the source for local backfill and reporting.</p>{/each}</div>
				<Pagination total={reports.length} page={reportPage} pageSize={reportPageSize} pageSizeOptions={[6, 9, 12]} onPageChange={(value) => reportPage = value} onPageSizeChange={(value) => { reportPageSize = value; reportPage = 1; }} />
			</section>
		{:else}
			<section id="api-panel" class="panel tab-panel" role="tabpanel">
				<header><div><p>Tenant API evidence</p><h2>Resource availability register</h2></div><div class="filters"><button class:active={resourceFilter === 'all'} onclick={() => selectResourceFilter('all')}>All</button><button class:active={resourceFilter === 'available'} onclick={() => selectResourceFilter('available')}>Available</button><button class:active={resourceFilter === 'empty'} onclick={() => selectResourceFilter('empty')}>Empty</button><button class:active={resourceFilter === 'unavailable'} onclick={() => selectResourceFilter('unavailable')}>Unavailable</button></div></header>
				<div class="resource-grid">{#each pagedResources as resource (resource.key)}<article>
					<div><span>{issueLabel(resource.category)}</span><strong>{resource.label}</strong><code>{resource.path}</code></div>
					<p class={resource.state}>{resource.state}</p><b>{resource.recordCount}</b>
				</article>{:else}<p class="empty">No resources match this status filter.</p>{/each}</div>
				<Pagination total={resources.length} page={resourcePage} pageSize={resourcePageSize} pageSizeOptions={[9, 18, 27]} onPageChange={(value) => resourcePage = value} onPageSizeChange={(value) => { resourcePageSize = value; resourcePage = 1; }} />
				{#if snapshot.warnings.length > 0}<div class="warnings">{#each snapshot.warnings as warning}<span>{warning}</span>{/each}</div>{/if}
			</section>
		{/if}
	{/if}
</AppShell>

<style>
	.payments td { overflow-wrap:anywhere; }
	.payments td a strong, .panel header a { color:var(--blue); text-decoration:underline; }
	.payments td:last-child { text-transform:capitalize; }
	.payments td > div { min-width:0; }
	.state,.panel,.range-bar,.summary-grid article,.workspace-tabs,.warnings{box-sizing:border-box;border:1px solid var(--line);border-radius:1rem;background:var(--surface);box-shadow:var(--shadow-sm)}
	.state{display:flex;gap:.75rem;padding:1rem;color:var(--danger)}.state strong,.state span{display:block}.state span{margin-top:.2rem;font-size: var(--type-meta)}
	.range-bar{display:flex;align-items:center;gap:1rem;margin-bottom:.75rem;padding:.8rem 1rem}.range-bar>div{margin-right:auto}.range-bar span,.range-bar strong,.range-bar small{display:block}.range-bar span,.range-bar small{color:var(--text-muted);font-size: var(--type-meta)}.range-bar strong{color:var(--navy);font-size: var(--type-small)}.range-bar nav{display:flex;gap:.3rem}.range-bar a,.filters button{padding:.42rem .58rem;border:1px solid var(--line);border-radius:.55rem;background:var(--surface);color:var(--text-muted);font-size: var(--type-meta);font-weight:800;text-decoration:none;cursor:pointer}.range-bar a.active,.filters button.active{border-color:var(--sky);background:var(--pale-blue);color:var(--blue)}.range-bar .read-only{display:flex;align-items:center;gap:.32rem;padding:.34rem .52rem;border-radius:999px;background:color-mix(in srgb,var(--success) 10%,transparent);color:var(--success);font-weight:800}
	.summary-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.65rem;margin-bottom:.75rem}.summary-grid article{display:flex;min-width:0;gap:.65rem;padding:.85rem;color:var(--blue)}.summary-grid article.warn{color:var(--warning)}.summary-grid span,.summary-grid strong,.summary-grid small{display:block}.summary-grid span{color:var(--text-muted);font-size: var(--type-meta)}.summary-grid strong{margin-top:.15rem;color:var(--navy);font-size:1.2rem}.summary-grid strong small{display:inline;font-size: var(--type-meta)}.summary-grid small{margin-top:.12rem;color:var(--text-muted);font-size: var(--type-meta)}
	.workspace-tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.35rem;margin-bottom:.75rem;padding:.35rem}.workspace-tabs button{display:flex;align-items:center;justify-content:center;min-width:0;gap:.38rem;padding:.65rem .55rem;border:1px solid transparent;border-radius:.7rem;background:transparent;color:var(--text-muted);font:inherit;font-size: var(--type-meta);font-weight:850;cursor:pointer}.workspace-tabs button:hover{background:var(--surface-soft);color:var(--blue)}.workspace-tabs button.active{border-color:var(--sky);background:var(--pale-blue);color:var(--blue);box-shadow:inset 0 -2px 0 var(--sky)}.workspace-tabs button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.workspace-tabs button b{display:inline-grid;min-width:1.3rem;height:1.3rem;place-items:center;padding:0 .25rem;border-radius:999px;background:color-mix(in srgb,currentColor 10%,transparent);font-size: var(--type-meta)}
	.panel{min-width:0;padding:1rem}.tab-panel{margin-bottom:.75rem}.panel header{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.75rem}.panel header p{margin:0 0 .25rem;color:var(--steel);font-size: var(--type-meta);font-weight:900;letter-spacing:.08em;text-transform:uppercase}.panel h2{margin:0;color:var(--navy);font-size:1rem}.section-count{color:var(--text-muted);font-size: var(--type-meta);font-weight:800}.metric-row,.series-list>div{display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.55rem 0;border-top:1px solid var(--line-soft);font-size: var(--type-meta)}.metric-row span,.series-list span{color:var(--text-muted)}.metric-row strong,.series-list strong{color:var(--navy);text-align:right}.available{color:var(--success)!important}.empty{color:var(--text-muted)!important}.unavailable{color:var(--danger)!important}.series-list{margin-top:.3rem}
	.filters{display:flex;flex-wrap:wrap;gap:.3rem}.table-wrap{overflow:auto;border:1px solid var(--line-soft);border-radius:.75rem}table{width:100%;border-collapse:collapse;font-size: var(--type-meta)}th{padding:.65rem;background:var(--surface-soft);color:var(--text-muted);font-size: var(--type-meta);text-align:left;text-transform:uppercase;white-space:nowrap}td{padding:.68rem;border-top:1px solid var(--line-soft);color:var(--text);vertical-align:top}td a{color:inherit;text-decoration:none}td strong,td span{display:block}td strong{color:var(--navy)}td span{margin-top:.12rem;color:var(--text-muted);font-size: var(--type-meta)}.status{display:inline-block;padding:.22rem .4rem;border-radius:999px;background:color-mix(in srgb,var(--warning) 12%,transparent);color:var(--warning)}.status.good,.chips span.good{color:var(--success)}.chips{display:flex;flex-wrap:wrap;gap:.25rem}.chips span{display:inline-flex;align-items:center;gap:.2rem;margin:0;padding:.22rem .4rem;border-radius:999px;background:var(--surface-soft);color:var(--text-muted);font-size: var(--type-meta)}.register{margin-bottom:.75rem}
	.resource-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}.resource-grid article{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:.55rem;padding:.7rem;border:1px solid var(--line-soft);border-radius:.7rem}.resource-grid span,.resource-grid strong,.resource-grid code{display:block}.resource-grid span{color:var(--steel);font-size: var(--type-meta);font-weight:900;text-transform:uppercase}.resource-grid strong{margin-top:.12rem;color:var(--navy);font-size: var(--type-meta)}.resource-grid code{margin-top:.18rem;color:var(--text-muted);font-size: var(--type-meta);overflow-wrap:anywhere}.resource-grid p{margin:0;font-size: var(--type-meta);font-weight:850;text-transform:uppercase}.resource-grid b{color:var(--navy);font-size: var(--type-body)}.resource-grid.reports article{grid-template-columns:minmax(0,1fr) auto}.read-note{color:var(--text-muted);font-size: var(--type-meta);font-weight:800}.warnings{display:grid;gap:.3rem;margin-top:.75rem;padding:.8rem;color:var(--warning);font-size: var(--type-meta);box-shadow:none}
	@media(max-width:1199px){.summary-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.workspace-tabs{display:flex;overflow-x:auto;scrollbar-width:thin}.workspace-tabs button{flex:0 0 10.5rem}.resource-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
	@media(max-width:799px){.range-bar,.panel header{align-items:stretch;flex-direction:column}.range-bar>div{margin-right:0}.range-bar nav{display:grid;grid-template-columns:repeat(3,1fr)}.range-bar a{text-align:center}.summary-grid,.resource-grid{grid-template-columns:1fr}.workspace-tabs button{flex-basis:9.5rem;justify-content:flex-start}.table-wrap{overflow:visible;border:0}table,tbody,tr,td{display:block;width:100%;box-sizing:border-box}thead{display:none}tbody{display:grid;gap:.6rem}tr{border:1px solid var(--line);border-radius:.75rem;overflow:hidden}td{display:grid;grid-template-columns:minmax(7rem,36%) minmax(0,1fr);gap:.5rem}td::before{content:attr(data-label);color:var(--text-muted);font-size: var(--type-meta);font-weight:850;text-transform:uppercase}.empty{display:block}.empty::before{display:none}}
</style>
