# MicroAccess Energy Management System: Multi-Tenant Product Scope

## 1. Purpose and status

This document defines the proposed future scope for evolving MicroAccess Smart Metering (MSM) into a reusable, multi-tenant energy-management product. It uses the current Na-Aka Hub deployment as the first operating reference while separating current capabilities from future product commitments.

**Status: proposed product scope for review.** This is not an implementation authorization, delivery estimate, approved architecture, or claim that the listed features already exist. The companion [End-to-End Current-State Assessment](END_TO_END_CURRENT_STATE_ASSESSMENT.md) records the inspected baseline and the material gaps.

**Working ownership assumption:** MicroAccess owns and operates the product; Na-Aka Hub is the present pilot/customer environment. The legal product owner and commercial relationship should be confirmed before external tenant onboarding.

## 2. Product vision

Provide organizations that own or manage buildings and energy systems with one secure workspace to understand, operate, reconcile and improve energy supply and cost across multiple sites. The product should connect metering, solar, utility supply, generators, changeover state, customer/service accounts, financial records and operational decisions in a single evidence-backed view.

The product should help a management team answer:

- What energy was generated, imported, consumed, distributed and left unexplained during this period?
- Which source supplied each site, building, floor or service position, and how complete is the evidence?
- What did utility supply and generator operation actually cost? What value is estimated from measured consumption?
- Which readings, meters, payments, invoices, assignments or assets need attention?
- How did solar and generator performance change, and what action can safely improve cost or reliability?
- Can finance reconcile customer collections, supplier payments, fuel purchases, refunds and provider credit to their supporting records?

The interface should prioritize charts, trends, source diagrams and decision queues for executives, while retaining drill-down tables and evidence for finance and operations. A headline value must expose its period, unit, source, completeness and whether it is actual, provider-reported, calculated, estimated or pending verification.

## 3. Product boundaries and vocabulary

The data model must distinguish these entities:

| Term | Meaning |
|---|---|
| **Platform organization / SaaS tenant** | A company, estate manager, landlord, campus, hospital or other customer organization using the MicroAccess product. This is the primary data-isolation boundary. |
| **Site** | A physical location owned or managed by one platform organization. An organization may have multiple sites. |
| **Building / energy boundary** | A building, plant, campus segment or other defined supply and measurement boundary within a site. |
| **Service position / account** | A permanent connection or billable position receiving energy. It may be a tenant shop, office, common area or plant load. |
| **Occupant / energy customer** | A person or business occupying a service position or being billed for energy. It is not the platform organization. |
| **Asset** | An energy source or system such as solar array/inverter, utility supply, generator, changeover, distribution board, meter or communications device. |
| **Meter / telemetry device** | A device that reports an energy register, interval, state, location or other measurement. A meter may be replaced while its service position remains. |

This scope is electricity-first. The architecture should avoid assumptions that prevent future use for other utilities, but gas, water and non-electrical asset management are not part of the initial delivery unless separately approved.

## 4. Users and access model

### MicroAccess product operations

- Platform owner/operator: create and suspend organizations, configure plans and shared integrations, view service health, and provide time-limited audited support.
- Integration/support staff: investigate connector and synchronization issues with tenant-approved scope; support access must be visible and auditable.

### Organization users

- Organization owner/admin: manage the organization, sites, users and configuration.
- Executive/management: cross-site dashboards, trends, exceptions and financial summaries; read access by default.
- Site/facility manager: assigned-site assets, meters, exceptions, work and operating summaries.
- Energy/meter operator: meter inventory, source topology, readings, communications and field work.
- Finance/revenue officer: invoices, tariffs, bills, payments, collections, fuel/operating costs and reconciliation queues.
- Approver: approve defined financial or operational changes with separation of duties.
- Support/auditor: narrowly scoped investigation and evidence access.

### Occupants and service customers

Where enabled, an occupant can view only their own service positions, statements, payment history, notices, and permitted support requests. Customer access must not reveal other occupants or organization-wide finance data.

Permissions are granted by organization and optionally narrowed to sites/buildings/service positions. A user may have different roles at different sites. MicroAccess support must not implicitly become an organization owner.

## 5. Functional scope

### 5.1 Organization, sites and product operations

- Organization registration, verification, status, contact, timezone, currency and service preferences.
- Multiple sites and buildings per organization with clear lifecycle and commissioning status.
- Site hierarchy: site → energy boundary/building → floor/area → permanent service position.
- Tenant-safe onboarding/import, integration setup, user invitation, audit, suspension, export and offboarding.
- Product entitlements and subscription plan support after commercial policy is approved; licensing must not erase customer data or interrupt a safe financial workflow without an approved transition.
- Organization-scoped branding, report identity, retention policy and notification preferences.

### 5.2 Energy source and asset management

Represent and connect:

- Solar arrays, inverters and generation meters.
- Utility/AEDC supplies, supplier accounts, grid meters and bills.
- Generator sets, generator meters, tracking devices and fuel measurement.
- Changeover devices/state, distribution boards, transformers, feeders and downstream meter groups.
- Bulk/source meters, tenant/customer meters, common-area meters and service accounts.

Each asset should have an organization and site owner, stable internal identity, type, make/model, status, installation/commissioning history, telemetry/integration mappings and topology relationships. Meter placement, CT ratio/orientation, multiplier, units, register type, source role and replacement history must be effective-dated. Asset diagrams should show the measured boundary and expose unmetered or inferred links.

### 5.3 Generator and Teltonika telemetry

Integrate the deployed Teltonika tracker for each generator where the exact device and data subscription support it:

- Last known location, timestamp, movement and connectivity/freshness.
- Ignition on/off event history and calculated runtime, with timezone and event-gap handling.
- Generator-to-device and generator-to-meter association.
- Fuel tank level and refuelling/consumption trends only when a compatible fuel probe, calibrated level sensor or validated CAN fuel field is installed and its units/accuracy are confirmed.
- Runtime and fuel-efficiency calculations only when run hours, fuel readings and generator output have aligned coverage and known measurement semantics.
- Exceptions for telemetry loss, implausible jumps, prolonged idle/run, low fuel or meter/runtime mismatch.

GPS plus ignition alone does not measure fuel. “Fuel used,” “fuel theft,” or efficiency conclusions must not be asserted from location or ignition data alone. Remote start/stop, immobilization or other generator control is excluded from this scope.

### 5.4 Smart metering and data quality

- Inventory, identity, installation, provider mapping, communication type, SIM/network metadata, assignment and status for all meters.
- Read latest values and history from SteamaCo and other approved providers through isolated tenant credentials and connector configurations.
- Support cumulative registers and interval data with explicit units, timezone, multiplier, provider timestamp and receipt timestamp.
- Store raw source evidence and normalized readings with provenance, idempotent ingestion, correction history and retention rules.
- Detect stale/late readings, gaps, duplicates, resets, register decreases, incorrect multipliers, implausible spikes, connectivity failures and suspected tampering indicators.
- Show data completeness and confidence beside every chart, KPI, cost, report and reconciliation result.
- Keep confirmed zero readings distinct from missing values.
- Support approved imports/backfills with batch provenance and resumable progress.

Tamper or abnormal-consumption indicators create an investigation case; they do not establish intent or theft by themselves.

### 5.5 Energy reconciliation and supply operations

- Compare energy entering a defined boundary (utility, solar, generator) with energy measured downstream over aligned windows.
- Compare solar, conventional supply and generator contributions with source meter coverage and changeover state.
- Reconcile bulk readings against floor, tenant, common-area and plant consumption.
- Quantify known differences, unmetered consumption, estimated portions, timing mismatch, data gaps and unexplained residuals separately.
- Provide daily/monthly/source/site reports and drill-down to source readings, assignments, topology and quality status.
- Track site commissioning, meter relocation, CT checks, antenna/connectivity work and generator-meter installation as field evidence and acceptance tasks.

Reconciliation should use only meters that measure the same electrical boundary and a compatible time window. A residual is a discrepancy to investigate, not automatically a loss or theft.

### 5.6 Energy financial management

Maintain distinct actual, derived and estimated records:

- AEDC and other supplier invoices, billed units, tariffs, taxes, arrears, due dates, payments and meter/account relationships.
- Actual generator fuel purchases, supplier, quantity, unit, cost, receipt and generator/site allocation.
- Generator maintenance and operating costs where an approved source and allocation policy exist.
- Solar capital and recurring service costs, with reporting period and allocation policy.
- Time-versioned tariffs, taxes, tariff class, service-account assignment, discounts and approved adjustments.
- Energy valuation and avoided-cost estimates with explicit assumptions; never present these automatically as collected revenue or realized savings.
- Customer/occupant bills, prepaid purchase history, cash collections, fees, refunds, reversals and provider-credit state.
- Cost and revenue allocation by organization, site, building, floor, service account or department using approved allocation rules.
- Reconciliation of gateway, bank statement, provider transactions, customer orders, invoices and the internal ledger, with evidence, unmatched items, approval and correction history.
- Financial reporting in the organization's configured currency with auditable exchange-rate and VAT handling if additional currencies are introduced.

Financial facts should flow into an immutable, balanced ledger or an explicitly approved equivalent. Payment captured, provider credit completed, energy consumed, amount billed, cash received, supplier cost incurred, refund paid and estimated savings are separate events. No silent overwrite or “reconciled” status without evidence.

### 5.7 Customer and service-account operations

- Customer and organization records, service accounts, occupant/holder assignments, occupancy dates and meter assignment history.
- Prepaid and postpaid workflows with separate rules and auditable state transitions.
- Bills/statements, payment options, receipts, notices, support cases, move-in/move-out and meter changes where the organization enables them.
- Collection/reconciliation work queues for payment review, unmatched transfers, gateway disputes, refunds, reversals, provider-credit delays and failed posting.
- Approval thresholds and separation of duties for financial changes.
- Customer data access, notices, and consent appropriate to the organization's chosen operating model.

### 5.8 Executive intelligence, reports and automation

Executive overview should lead with visual information: energy-source share and trend, consumption and cost trajectory, collections versus bills, supplier/fuel cost mix, site comparisons, coverage, operational availability, and a prioritized decision queue. It should provide compact explanatory text and direct drill-down rather than a text-only report.

Analytics may include:

- Solar performance and contribution over aligned comparable windows.
- Grid and generator usage/cost trends and generator runtime/fuel efficiency when measurements support them.
- Demand and consumption forecasts with uncertainty and source coverage.
- Unusual usage and loss/anomaly flags with a clear reason, evidence, severity and review path.
- Suggestions to shift discretionary loads to solar periods, subject to facility rules and human approval.
- Scheduled reports, threshold alerts and event notifications with delivery status and retry history.

Automation begins with read-only recommendations and notifications. Any automated billing, payment, device command or customer communication requires a separate policy, permission, approval, audit, failure/retry and rollback design.

### 5.9 Integrations

- SteamaCo for supported customer/meter/transaction/readings resources, using a versioned connector contract and explicit account permissions.
- Teltonika for GPS/ignition and, if available, validated fuel telemetry.
- Paystack, Monnify or another selected gateway, plus bank statement/import sources, after provider selection and settlement/reconciliation contract review.
- AEDC and other utility documents or APIs, with manual invoice capture available where integration is not supported.
- Email/SMS/WhatsApp or other approved communication services with channel consent and delivery evidence.
- Export/import interfaces for finance, ERP or BI systems after stable identifiers and reconciliation ownership are agreed.

Each connector needs tenant-owned credentials, rotation, health and sync state, rate limits, replay/idempotency strategy, raw provenance, schema/version handling, alerts, and a documented disable/containment path.

## 6. Cross-cutting product requirements

### Tenant isolation and security

- Every tenant-owned record and job has an organization ID; tenant context comes from authenticated, server-validated membership, never a client-supplied organization field alone.
- All reads, writes, exports, reports, background jobs, caches, files and connector mappings are tenant-scoped.
- Organization and site permissions are checked at the API and data-access boundary.
- Add database constraints or row-level controls where appropriate, plus cross-tenant negative tests.
- Separate platform support roles from customer organization roles. Support access is time-limited, purpose-limited and audited.
- Protect payment credentials, provider credentials and personal data; use least-privilege access, secret rotation, retention and deletion policy.
- Keep an append-only audit trail for identity, configuration, meter assignment, financial, approval, data-correction and support-access events.

### Reliability and operations

- Separate management app, customer app, backend, integration workers and scheduled jobs with health states that reflect real runtime capabilities.
- Deployment, migration, backup, restore, rollback and incident procedures must cover all services, including the customer portal.
- Show provider/API freshness, last successful sync, queued work, failed work, and customer-visible impact.
- Define per-tenant data retention, export, backup recovery objectives and service support expectations before subscription launch.
- Avoid exposing internal API, database, PM2 or provider credentials to browsers or customer reports.

### Accessibility and usability

- Responsive management and customer interfaces, clear keyboard operation and accessible charts/tables.
- Executives get concise visual summaries and actionable exceptions; operators can reach source evidence quickly; finance can inspect underlying transaction/document records.
- Do not use color alone to convey severity, energy source, completeness or payment state.

## 7. Phased delivery proposal

The phases are a sequencing proposal; effort and delivery dates are not estimated here.

| Phase | Outcome | Exit evidence |
|---|---|---|
| **0. Product and release baseline** | Confirm owner/customer relationship, current production mode, payment/write gates, data boundary and physical site baseline. Reconcile live code, docs and deployment process. | Approved operating-mode matrix; updated current-state register; secrets-safe deployment/config review; verified meter/source topology; customer-web deployment path; no read-only claim contradicted by enabled routes. |
| **1. Organization and tenant foundation** | Introduce organization identity and membership, tenant-scoped roles, sites, buildings, service positions, integration accounts, audit and tenant-safe query patterns. Migrate the Na-Aka Hub data with traceable mapping. | Migration and rollback evidence; each current record assigned or explicitly held for review; cross-tenant access denial tests; organization/site permission acceptance. |
| **2. Asset, topology and meter model** | Normalize energy assets, meter installations, source boundaries, changeover relationships, service accounts and effective-dated assignments. | Field-verified single-site topology; source and load meter commissioning; zero/missing and coverage rules; repeatable import/reconciliation. |
| **3. Data connectors and generator telemetry** | Harden SteamaCo ingestion and add Teltonika GPS/ignition/runtime; add fuel feed only when validated. | Versioned connector contracts; idempotent sync and health; aligned meter/runtime evidence; sensor calibration and exception acceptance. |
| **4. Energy reconciliation and finance foundation** | Build energy-boundary reconciliation and financial source records/ledger for supplier invoices, payments, provider credit, refunds, fuel, costs and adjustments. | Balanced posting/reversal rules; evidence-linked reconciliation cases; no double-counting of cash, credit, consumption or valuation; finance sign-off. |
| **5. Customer and revenue operations** | Extend tenant-safe prepaid/postpaid service workflows, customer statements, gateway/bank reconciliation, support, notifications and move lifecycle. | Approved policies; sandbox and controlled live acceptance; separation of duties; receipt/refund/reversal and failed-credit recovery evidence. |
| **6. Management intelligence and automation** | Deliver comparative executive infographics, cost and source trends, forecasting, anomaly triage, recommendation queue and scheduled reports. | KPI definitions and data lineage; quality/confidence labels; forecast evaluation; human approval controls for changes. |
| **7. Product operations and commercialization** | Add tenant provisioning, plans/entitlements, support, subscription billing, branding, exports, lifecycle controls and service operations. | Customer onboarding/offboarding rehearsal; tenant isolation/security review; backup/restore; operational support model; product acceptance by pilot organizations. |

The sequence may run in overlapping workstreams after Phase 0, but tenant isolation and write safety are gates, not optional follow-up polish.

## 8. Initial release boundaries

The first multi-tenant commercial milestone should focus on:

- Multiple organizations, each with multiple sites and scoped users.
- Electricity assets, SteamaCo meter/readings, source topology, data quality and reporting.
- Solar, utility and generator source views with evidence-based reconciliation.
- Generator GPS/ignition/runtime if the exact tracker feed is confirmed; fuel analytics only with validated measurement.
- AEDC invoice capture, actual customer collection facts and separated estimated energy valuation.
- Tenant-safe financial summaries and reconciliation queues; full general-ledger or ERP functions only if explicitly approved in the accounting scope.
- Executive visual dashboards, operations exceptions, exports and audit.

Do not include generator remote control, unverified theft determinations, unrestricted provider writes, general-purpose ERP/accounting, a native mobile app, or non-electric utility billing by default. Each requires a separate product and safety decision.

## 9. Product acceptance outcomes

The product is ready for an organization beyond Na-Aka Hub only when:

1. Two or more test organizations can use the same deployment without seeing each other's sites, people, meters, invoices, collections, reports, files or integration state.
2. Users with different roles can access exactly their permitted organizations/sites, and support access is explicit and audited.
3. Every dashboard metric can be traced to source evidence, reporting window, calculation rule, quality/coverage and actual-versus-estimated status.
4. Energy source reconciliation uses commissioned meters and aligned boundaries; incomplete intervals remain visible as incomplete.
5. Customer cash, gateway settlement, bank receipt, provider credit, bill, supplier cost, fuel cost, refund and reversal remain separate and reconcilable facts.
6. Generator location/runtime/fuel summaries clearly state data source, freshness and sensor limitations.
7. Payment and provider mutations are disabled by default, separately authorized, correctly represented in runtime health, idempotent or safely reconciled, and auditable.
8. Tenant onboarding, data export, suspension/offboarding, backup restoration and incident response have been rehearsed.
9. Management and customer web applications, backend, workers, migrations, rollback and monitoring have one tested deployment procedure.

## 10. Decisions to close before detailed design

1. **Product ownership:** confirm the legal product owner, operator, contracting entity and whether Na-Aka Hub is the first customer, an internal site, or both.
2. **Hosting/isolation:** shared app/database with strong tenant enforcement versus dedicated database/instance per customer; define residency and recovery expectations.
3. **Commercial model:** subscription basis, trial period, user/site/meter limits, support plan and billing provider.
4. **Financial accounting:** ledger/accounting standard, tax treatment, approval thresholds, period close, revenue recognition and ERP integration expectations.
5. **Customer billing model:** prepaid, postpaid or both; who is the seller of electricity; tariff, fees, taxes, deposits, refunds and dispute ownership.
6. **Source/system truth:** the SteamaCo data used for energy and customer operations, how AEDC readings are matched, and who owns meter commissioning evidence.
7. **Generator hardware:** exact Teltonika model, data plan/API, ignition wiring, location sampling, fuel sensor/CAN availability, calibration and installation responsibility.
8. **Provider choice:** Paystack/Monnify or another collection provider, supported settlement channels, fee handling, webhook verification and reconciliation source.
9. **Mobile and notifications:** responsive web/PWA versus native app; email/SMS/WhatsApp channels and consent/retention requirements.
10. **Automation boundary:** which recommendations can be automatic, which require approval, and which actions remain prohibited.

## 11. Relationship to existing documents

This proposal expands the product direction beyond the current single-estate MSM redesign. It should be reconciled with `PRODUCT_REQUIREMENTS.md`, `DOMAIN_MODEL.md`, `TARGET_ARCHITECTURE.md`, `DELIVERY_PLAN.md`, and the controlled-write policy after business decisions are approved. Until then, those existing safety gates remain relevant and this document is a future scope, not permission to activate payments, provider writes, messaging or device commands.
