# MicroAccess Smart Metering: End-to-End Current-State Assessment

## Assessment status

- **Assessment date:** 7 December 2026
- **Evidence scope:** MSM repository working tree at commit `4ca71f4` plus its existing uncommitted changes; documentation and legacy artifacts; read-only process/port inspection recorded during this assessment.
- **Assessment type:** repository and architecture review. No application code was changed, no tests were run, no credentials or environment secrets were inspected, and no payment or provider write was attempted.
- **Naming assumption:** this document treats **MicroAccess** as the product owner and **Na-Aka Hub** as the current operating/pilot site, based on the surrounding application and conversation context. Confirm the legal owner and customer/operator relationship before commercial launch.

## Executive assessment

MSM has grown beyond the original meter-monitoring prototype. The current working tree contains a management application, a separate customer portal, a Fastify API, PostgreSQL migrations, SteamaCo integration, energy/source analytics, customer and meter operations, AEDC bill capture, purchase/collection workflows, reports, and executive views. This is a useful single-estate operating product and a credible base for a broader energy-management system.

It is **not yet a tenant-isolated multi-customer SaaS product**. The repository contains a normalized `tenants`/`sites` schema, but important live application paths still use a global management role and site-name strings. Customer portal, order, staff, and supplier-bill records are not consistently tied to a platform tenant ID. A tenant table by itself does not enforce customer isolation.

The most urgent architectural issue is a safety-contract mismatch: production is required to run in `phase1_read_only`, yet that mode also registers customer purchase and provider-credit workflows. The health capability summary says provider mutations and customer self-service are off in that mode, while a separate registered route path can accept verified payments and invoke SteamaCo credit. The actual availability depends on runtime settings, which were not inspected. Before the system is treated as read-only or opened to more customers, the code, health reporting, product documentation, and activation policy need one consistent boundary.

Financial reporting has advanced: the current worktree includes confirmed-payment, credited, refund/reversal and awaiting-credit summaries, an AEDC invoice register, energy valuation, and a revenue/cost view. These are valuable operational and commercial views. They are not yet a complete accounting system: measured or tariff-valued energy, supplier invoices, cash receipts, provider credit, generator fuel spend, and tenant billing are different facts and must remain separately traceable. No general double-entry ledger or integrated generator fuel-cost record was found in the reviewed paths.

The best next step is to retain the current single-site capabilities while defining and then implementing explicit organization, site, energy-boundary, asset, finance, and access boundaries. Generator telemetry should become a first-class integration, with fuel measurement enabled only when an appropriate calibrated sensor or validated CAN feed is available.

## Evidence and limits

This assessment separates evidence as follows:

| Label | Meaning |
|---|---|
| **Repository verified — working tree** | A source file, schema, route, UI page, configuration, or documentation artifact exists in the inspected checkout. It does not prove the code is deployed, enabled, or working against live data. |
| **Previously live observed** | A prior MSM record reports authenticated, read-only SteamaCo observations on its stated date. It is not a fresh observation from this assessment. |
| **Runtime process observed** | PM2 or a listening port was observed. This proves a process/listener existed, not that login, database queries, provider access, or a business workflow succeeded. |
| **Target / proposed** | A documented or requested future capability. It must not be described as implemented. |
| **Not verified** | Requires live, authenticated, vendor, physical, or business evidence that was not obtained in this read-only review. |

The repository was already substantially modified before this assessment. Findings describe the working tree, not a clean release tag. The last checked-in implementation register is dated 27 November 2026 and therefore predates the assessment. No regression suite, browser acceptance, provider API call, payment test, production configuration review, or database migration was performed for this document.

During the read-only runtime inspection, PM2 reported `msm-backend`, `msm-web`, and `msm-customer-web` online, with listeners on ports 3000, 4173, and 4273 respectively. This is process status only. The deployment helper `scripts/deploy-pm2.sh` starts/reloads the backend and management web but omits `msm-customer-web`, so the deployment procedure does not currently describe a complete three-application release.

## Application inventory

| Component | Current role | Assessment |
|---|---|---|
| `backend/` | Fastify/TypeScript API, PostgreSQL repositories and migrations, SteamaCo clients, operational and customer workflows | Repository contains both read-oriented operational APIs and state-changing customer/payment routes. Runtime mode and capability reporting need alignment. |
| `web/` | SvelteKit management application | Current working tree includes executive overview, energy mix, revenue and costs, AEDC bills, reports, meters, customers, floors, provider intelligence, exceptions, prepaid purchases, and administration. This is the principal staff workspace. |
| `customer-web/` | Separate SvelteKit customer portal | Contains customer sign-in/workspace and purchase-related pages. Its runtime deployment must be included and separately verified. |
| PostgreSQL migrations | Persisted application data and target organization/site foundation | Tenant-aware target tables coexist with older `msm_*` tables that use site labels and lack tenant ownership. The target schema is not yet the enforced boundary for all current features. |
| PM2 configuration | Runs backend and both web applications | Three MSM processes are declared. The supplied deployment script omits the customer web process. |
| Native mobile app | None found | The repository has a static mobile mockup, not an Android/iOS application. Treat it as design reference only. |
| Legacy root docs and HTML prototypes | Historical ideas, early architecture, and visual concepts | Useful for intent and product history, but not reliable evidence of current implementation or API behavior. |

## Capability assessment

| Product area | Present in the working tree | Current boundary / evidence gap |
|---|---|---|
| Meter and customer operations | Management pages and APIs for meters, customers, floors/positions, provider intelligence, connectivity, exceptions, and reports | A prior live register (27 Nov 2026) records 31 meters, only 2 online, 11 never online, and significant onboarding follow-up. Reconfirm current inventory and assignments before using those counts as current. |
| Energy sources and mix | Energy Mix and Executive pages show source contributions, reporting windows, source history, valuation, and data coverage | The grid-meter relocation and dedicated generator-meter installation were still physical dependencies in the implementation register. Until commissioning and source topology are evidenced, source attribution may remain incomplete or shared. |
| Reading and reporting | SteamaCo read paths, energy analysis, archive/report pages, PDF/Excel/CSV export surfaces are present | Historical live validation and export behavior are not freshly verified here. Coverage, source provenance, correction history, and tariff effective dates must accompany decision-grade figures. |
| Commercial valuation | Revenue & Costs and Executive views distinguish energy valuation, supplier bills, payments/collections, and refunds | Energy value is tariff-based and is not automatically cash revenue or savings. Actual AEDC invoice expense, received cash, provider credit, and customer energy value must stay explicitly distinct. |
| AEDC supplier bills | Bill register and summary surfaces; PostgreSQL invoice table | Invoices are recorded facts, not automatically reconciled to meter boundary, supplier account, bank settlement, or a general ledger. The reviewed table has no tenant ID and the executive route describes the bill boundary as estate-wide. |
| Customer purchase and collection | Customer portal, Paystack/manual-transfer paths, staff payment review, purchase queue, provider transaction checks, and collections summaries are present in the working tree | Configuration and end-to-end live behavior were not inspected. Collections are derived from purchase/payment/refund/credit states; they are not a complete double-entry finance ledger. State-changing provider credit requires a separately governed activation boundary. |
| Tenant/site management | A normalized target schema includes tenant and site IDs, tenant-linked utilities/accounts/meters, mappings, audit and readiness records | Existing access paths and operational tables do not consistently use these IDs. Current administration includes global management access and site-name string filters. There is no demonstrated cross-tenant isolation test or tenant lifecycle workflow. |
| Generator operations | Source labels and energy-mix support exist | No Teltonika integration, ignition event history, runtime calculation, GPS location feed, or tank-level/fuel sensor processing was found in the reviewed application paths. Generator meter installation was still pending in the previous active register. |
| Alerts and automation | Exceptions, provider alerts, and selected notification workflows exist | Forecasting, anomaly scoring, recommendations, and automatic actions must be scoped separately. An anomaly should be an investigation cue, not an unverified theft or fault conclusion. |
| SaaS product operations | No complete tenant onboarding, subscription, tenant-specific configuration, delegated support, or offboarding flow was established | Product packaging, tenant lifecycle, entitlement, data retention, backup/restore and support boundaries remain to be designed. |

## Architecture and tenant-boundary findings

### What is already a useful foundation

- The `phase1_read_only.postgres.ddl` model has `tenants`, tenant-owned sites and utilities, tenant-scoped integration accounts, customer and meter identities, service accounts, meter installations/assignments/topology, provider mappings, readiness exceptions, and tenant-aware audit/outbox records.
- The application has separate staff and customer surfaces, role distinctions, scoped payment review/approval, audit-oriented records, and site-aware operational views.
- Current provider read and intelligence services expose site, meter, energy and connectivity data that can inform a normalized asset model.
- The product requirements and domain-model documents already describe many of the right future concepts: effective-dated meter assignment, service accounts, tariff versions, reading quality, bill lifecycle, payment lifecycle, and reconciliation evidence.

### Why the current system is not yet multi-tenant

- The JWT claims inspected contain subject, role, customer ID, and session version, but no platform tenant or organization scope.
- Staff access derives roles and a nullable array of site-name strings from `msm_portal_staff`. The special `management` role is treated as owner across all sites.
- `msm_customer_meters`, `msm_customer_orders`, staff/admin settings, and AEDC bill records are not consistently attached to the normalized tenant/site IDs. Site scope is partly stored as text and compared by lowercase name.
- The target `tenants` schema and the current application tables therefore represent parallel models. Existing rows cannot be assumed safely partitioned just because the target schema has a `tenant_id` column.
- “Tenant” is overloaded in the business domain. The SaaS **organization/customer** that owns a workspace must be distinct from an **occupant/customer** who rents a shop or receives an energy service account.

**Conclusion:** do not onboard a second organization by adding a site name or sharing the current management login. First establish an enforceable tenant context across identity, queries, integration credentials, data ownership, exports, audit, and background jobs. Verify isolation with positive and negative tests before any second organization is allowed to use the same service.

## Release-safety finding requiring priority resolution

The runtime operation mode is named `phase1_read_only`, and production configuration validation requires that mode. The health route reports `providerMutationsEnabled` only for legacy mode or a specifically approved prepaid pilot, and reports `customerSelfServiceEnabled` only for legacy mode. However, `backend/src/app.ts` registers `registerCustomerPortal` whenever PostgreSQL and the SteamaCo operations service exist, including in `phase1_read_only`. That route setup supplies a `credit` callback backed by `SteamaProviderClient.submitVerifiedPayment`; the customer purchase queue can call it after its payment and account checks. Manual transfer approval also advances an order into that queue.

This means the current source has a provider-credit path that is not represented accurately by the mode name and health capability flags. Whether a specific deployment can execute it depends on runtime configuration and stored purchase policy; those were not inspected. The assessment did not call the route or trigger a write.

**Required disposition:** before describing the production service as read-only, either make customer/payment/provider-write routes impossible in that mode, or define a distinct, explicitly approved commerce mode with truthful health/capability reporting, production runbook, payment/provider gates, audit, reconciliation and rollback evidence. Review all release scripts and operations documentation against the selected boundary.

## Legacy and documentation disposition

The current `docs/` set is the best starting point, but not all status is current. `docs/product/IMPLEMENTATION_REGISTER.md` is dated 27 November 2026 and should be treated as a previous checkpoint, not a 7 December release certificate. `docs/PROJECT_REVIEW.md` captures real issues found in the inherited prototype; its P0/P1 findings must not be copied as current defects without tracing the corresponding present route. Some later work has added PostgreSQL requirements, stronger production configuration checks, payment verification, and more complete operational pages, while the phase-mode mismatch above remains visible in the current source.

Root documents such as `PROJECT_SUMMARY.md`, `TECHNICAL_ARCHITECTURE.md`, `TECH_STACK_FINAL.md`, `TECH_STACK_ON_PREM.md`, and `STEAMA_API_CATEGORIZATION.md`, plus static HTML/mobile mockups and sample CSVs, are historical product inputs. Their claims about completed functions, API routes, deployment, or production readiness are not contracts. Keep them for traceability, but point current implementation and product decisions to the `docs/` set.

## Priority gap register

| Priority | Gap | Why it blocks the product | Evidence needed to close |
|---|---|---|---|
| **P0** | Align the `phase1_read_only` promise, registered customer/payment routes, provider credit ability, deployment settings, and health output | Money and provider balance changes must not be hidden behind a mode that reports read-only | Approved mode matrix; configuration review without exposing secrets; route-level gates; automated negative tests; approved low-value payment/credit evidence only when separately authorized |
| **P0** | Create an enforceable platform-tenant boundary | Data, customer records, financial facts, integrations, reports, and permissions could otherwise be visible across organizations | Tenant-context design; tenant ownership migration; query scoping or database policy; isolation tests; tenant-safe exports/background jobs |
| **P1** | Reconcile current application schema with the tenant/site target model | Parallel schema models make the next customer/site expansion error-prone | Entity-by-entity migration map, source-of-truth decisions, backfill/reconciliation and rollback plan |
| **P1** | Commission and verify source metering | Grid, solar and generator contribution cannot be reconciled confidently when meters are absent, misplaced or shared | Signed field inventory, meter/CT orientation and multiplier, topology diagram, time-aligned source/load tests, data coverage and acceptance record |
| **P1** | Add a governed generator telemetry model | Ignition, runtime, location, fuel and energy output are currently separate/unintegrated evidence | Exact Teltonika model/protocol, ignition source, GPS contract, fuel sensor/CAN source, tank calibration, offline behavior and event timestamp validation |
| **P1** | Establish financial facts and ledger boundaries | Management needs to distinguish actual cash, AEDC invoices, energy value, generator fuel, provider credit, refunds, savings and tenant charges | Approved chart of accounts or equivalent posting model; reconciliation rules; source document lineage; period-close and correction policies |
| **P1** | Prove live site readiness and provider data quality | Prior snapshots show incomplete online/assignment coverage and physical tasks remained open | Fresh meter/customer/site snapshot, exception disposition, tariff confirmation, archive coverage and current SteamaCo contract check |
| **P2** | Define tenant provisioning, plans/entitlements, lifecycle and delegated support | Needed to operate the software as a product rather than a one-site custom installation | Product/business decisions, onboarding/offboarding, trial/subscription, support access and retention policy |
| **P2** | Define mobile and external-user strategy | A static mockup can be mistaken for a shipped app | Decide responsive web/PWA versus native mobile, offline need, notification channels and store ownership |
| **P2** | Update status documentation and deployment procedures | Current docs lag recent implementation; customer-web process is absent from the deploy helper | Evidence-based implementation register, release checklist, three-process deployment and rollback acceptance |

## Recommended next decisions

1. Confirm the legal product owner and the relationship between MicroAccess and Na-Aka Hub.
2. Approve the operating-mode boundary for customer purchases and provider credit, before more deployment or expansion.
3. Choose the initial product isolation model: shared PostgreSQL with mandatory tenant-scoped access controls, or separate databases/instances per organization. A shared database is feasible only after isolation is proven end to end.
4. Confirm how an organization, site, building, service position, occupant, and utility account relate in the first commercial customer model.
5. Identify the exact Teltonika model and fuel-level source before committing to a fuel-monitoring feature.
6. Confirm which financial outputs are required for management decisions and which are accounting-grade records requiring finance approval.

## Overall readiness judgement

**Current status:** promising single-site operational product in active development; not yet certified as a stable multi-tenant commercial product. The repository contains substantial operational functionality and a viable domain-model foundation. Release readiness remains blocked by the read-only/write-mode mismatch, incomplete tenant enforcement, unverified physical metering boundaries, absent generator telemetry, and unfinished commercial accounting boundaries. No production-readiness or tenant-isolation claim should be made until the corresponding evidence is recorded.
