# SteamaCo Tenant API Inventory

## 1. Purpose and review evidence

This inventory records the API surface actually exposed to the authenticated
MicroAccess service account at `https://api.steama.co/?format=api` on
25 November 2026.

The review was non-mutating:

- token authentication was used for programmatic API access;
- the API root, `My Account` and collection `OPTIONS` metadata were read;
- no resource `POST`, `PUT`, `PATCH` or `DELETE` request was sent;
- identities, credentials, tokens, cookies and customer payloads were not
  written to this repository;
- temporary authenticated artifacts were deleted after documentation.

The API root exposes 24 collections. Nested resources documented by SteamaCo
do not necessarily appear as additional root collections; they are recorded in
[Documentation Catalogue](DOCUMENTATION_CATALOGUE.md).

The complete collection `OPTIONS` action-field metadata is preserved in
[Tenant API Schema Reference](TENANT_API_SCHEMA_REFERENCE.md).

## 2. Service-account capability flags

The current account reports these provider capabilities:

| Capability | Current value | Interpretation |
|---|---:|---|
| Read | Enabled | Tenant data may be retrieved within provider scope |
| Create | Enabled | Some documented resources may be created |
| Edit | Enabled | Some documented records may be changed |
| Report | Enabled | Provider reporting operations are permitted |
| Message | Enabled | Documented messaging operations may be available |
| Manage accounts | Enabled | Provider user-account administration is available |
| Send unsafe commands | Enabled | Sensitive commands are technically permitted; MSM must still safety-gate them |
| View dashboards | Disabled | Provider dashboard entitlement is separate from API access |
| Restricted site access | Disabled | The service account is not limited to a provider site subset |

These are upstream account flags. They must not be copied into MSM roles or
treated as approval to expose writes in the MSM user interface.

## 3. Live API-root collections

`Allow` values below were read from authenticated collection `OPTIONS`
responses. `HEAD` and `OPTIONS` are omitted from the table for readability.

| Root key | Path | Live collection methods | MSM opportunity |
|---|---|---|---|
| agents | `/agents/` | GET, POST | Optional field-agent channel |
| alerts | `/alerts/` | GET, POST | Operational exceptions and anomaly intake |
| bitharvesters | `/bitharvesters/` | GET, POST | Communications-gateway registry |
| customers | `/customers/` | GET, POST | Customer master and provider mapping |
| directives | `/directives/` | GET | Legacy/current command and event history |
| directives-v2 | `/directives-v2/` | GET | Current directive/event history |
| dlms-event-logs | `/dlms-event-logs/` | GET | Meter protocol, tamper and diagnostic events |
| exchange-rates | `/exchange-rates/` | GET | Conditional currency reference |
| feeders | `/feeders/` | GET, POST | Electrical topology and feeder analysis |
| invalid-payments | `/payments/invalid/` | GET, POST | Payment exception capture and reconciliation |
| inverters | `/inverters/` | GET, POST | Solar equipment registry |
| messages | `/messages/` | GET | Messaging-channel directory |
| meter-manufacturers | `/meters/manufacturers/` | GET | Meter manufacturer reference |
| meter-original-equipment-manufacturers | `/meter-original-equipment-manufacturers/` | GET | Meter OEM reference |
| meters | `/meters/` | GET, POST | Meter registry, assignments and diagnostics |
| my-account | `/my-account/` | GET, PUT, PATCH | Provider service-account metadata and capability flags |
| projects | `/projects/` | GET | Provider project hierarchy |
| reports | `/reports/` | GET, POST | Provider report requests and records |
| sites | `/sites/` | GET | Site hierarchy and nested analytics |
| stats | `/stats/` | GET | Provider-calculated analytics directory |
| tags | `/tags/` | GET, POST | Provider-side classification |
| transactions | `/transactions/` | GET | Global provider ledger |
| users | `/users/` | GET, POST | SteamaCo operator accounts |
| utilities | `/utilities/` | GET | Utility definitions and units |

Collection methods do not describe every detail operation. For example, a
collection may support `GET` and `POST` while its detail route supports `GET`,
`PUT` and `PATCH`. The authenticated documentation remains the source for
nested routes and request schemas.

## 4. Documentation-to-API reconciliation

The two authenticated sources serve different purposes:

| Source | What it proves | What it does not prove |
|---|---|---|
| Documentation menu | Intended routes, schemas, query parameters and examples | Current tenant entitlement or presence of tenant data |
| API root and `OPTIONS` | Collections and methods currently advertised to this service account | Safe business use, successful mutation or physical-device outcome |
| `My Account` | Current upstream capability flags | MSM employee/customer authorization |
| Safe `GET` response | The account can read a route and its current payload shape | Correctness of undocumented filters or future compatibility |
| Controlled mutation test | Request validation and observed upstream effect | General production safety without duplicate, timeout and reversal tests |

## 5. Activation classifications

### 5.1 Broad read integration candidates

These can be assessed for immediate server-side ingestion without provider
mutation:

- sites, utilities, customers and meters;
- meter, site, inverter and bitHarvester metrics;
- utility readings and usage;
- account balances and provider transactions;
- availability, communication uptime and online-meter counts;
- grid, import, reactive, residual-energy, response-efficiency and revenue
  analytics;
- alerts, audit logs, directives and DLMS event logs;
- feeders, inverters, network providers, manufacturers, OEMs and tags;
- forecasts, reports and provider statistics.

Each read integration still requires pagination, time-window, retention,
freshness, unit, timezone and data-quality handling.

### 5.2 Controlled provider writes

These require an MSM-owned workflow and audit record before activation:

- customer, meter, site, feeder, inverter, tag and provider-user creation or
  update;
- commission-data changes;
- alert creation or resolution;
- message sending;
- report creation;
- invalid-payment submission.

### 5.3 Safety-gated writes

These additionally require a dedicated test identity/device, expected-outcome
evidence, reconciliation and rollback:

- customer `PAY`, `UCU` and reversal transactions;
- agent credit transactions;
- device directives and unsafe commands;
- relay, service-state or communications changes that may affect a physical
  meter.

## 6. Ongoing verification

Before activating a resource, MSM must record:

1. documentation path and reviewed schema;
2. live collection/detail methods;
3. account and site scope;
4. representative sanitized response shape;
5. pagination and time-window behavior;
6. data owner and MSM storage policy;
7. UI/report consumer;
8. failure and retry policy;
9. write approval and audit requirements, when applicable;
10. automated contract tests.
