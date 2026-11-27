# SteamaCo Documentation Catalogue

## 1. Purpose and evidence boundary

This catalogue records every page exposed by the authenticated SteamaCo
Documentation menu reviewed on 25 November 2026. It contains 35 top-level
areas and 66 individual documentation pages.

The catalogue answers three separate questions:

1. what SteamaCo documents;
2. which HTTP operations the documentation describes; and
3. where the capability may be useful in MSM.

The documentation menu is a capability reference, not an entitlement list.
Actual tenant access is recorded separately in
[Tenant API Inventory](TENANT_API_INVENTORY.md). A documented write operation
must not be activated merely because it appears here.

Operation labels:

- **Read**: documented `GET` operation;
- **Create**: documented `POST` operation;
- **Update**: documented `PUT` or `PATCH` operation;
- **Controlled write**: changes provider data and requires MSM authorization,
  audit and validation;
- **Safety-gated write**: can affect money, customer service or physical
  equipment and requires a named test and approval gate.

## 2. Complete documentation navigation

### 2.1 Overview

| Page | Documented operations | MSM use |
|---|---|---|
| Overview (page title: Steama API) | Token acquisition plus API conventions | Authentication, filtering, sorting, pagination, rate-limit and field-selection contract |

### 2.2 Estate and activity counts

| Page | Documented operations | MSM use |
|---|---|---|
| Active Core Counts | Read site time series | Infrastructure-capacity and active-core trend |
| Active Meter Counts | Read site time series | Commissioning, estate-growth and active-versus-installed trend |
| Online Meters Counts | Read site time series | Online smart/STS estate trend and connectivity KPI |

### 2.3 Agents

| Page | Documented operations | MSM use |
|---|---|---|
| Agents | Read, create and update | Optional field-agent channel, agent credit control and identity |
| Agent Transactions | Read, create and read detail | Agent payment and credit ledger; safety-gated financial write |

### 2.4 Alerts

| Page | Documented operations | MSM use |
|---|---|---|
| Alerts | Read, create and update | Provider anomaly and operational exception intake |
| Alert Actions | Read | Alert action, reason and state-change history |

### 2.5 Availability and communications

| Page | Documented operations | MSM use |
|---|---|---|
| Availability Hours | Read entity time series | Supply availability, outage and reliability reporting |
| Communication Uptime (page title: Communications Uptime) | Read meter/bitHarvester time series | Connectivity SLA, antenna-test evidence and chronic-offline analysis |
| Communications | Read site time series | Messages sent/received and communication-silence analysis |
| Communication Methods | Read | Communication-technology reference data |

### 2.6 bitHarvesters

| Page | Documented operations | MSM use |
|---|---|---|
| bitHarvesters | Read and update | Communications-gateway inventory, configuration and health |
| bitHarvester Audit Logs | Read | Gateway configuration history |
| bitHarvester Metrics | Read | Available gateway telemetry definitions |
| bitHarvester Metric Readings | Read time series | Raw gateway telemetry |
| bitHarvester Metric Totals | Read time series | Aggregated gateway telemetry |

Updates to bitHarvesters are safety-gated because an incorrect communication
configuration can disconnect a meter estate.

### 2.7 Customers

| Page | Documented operations | MSM use |
|---|---|---|
| Customers | Read, create and update | Customer master data, provider assignment, billing configuration and CRM integration |
| Customer Account Balances | Read time series | Provider balance history and reconciliation |
| Customer Audit Logs | Read | Provider-side customer change history |
| Customer Transactions | Read, create and update | Payments, charges, credit adjustments and reversals; safety-gated financial write |

### 2.8 Directives

| Page | Documented operations | MSM use |
|---|---|---|
| Directives | Read globally and by meter/bitHarvester; create/update under bitHarvester routes | Device command/event history and, only after approval, device instructions |

Directive creation and update are safety-gated. They must not be exposed as a
generic UI action until command type, authorization, device outcome and
rollback behavior are verified.

### 2.9 Exchange rates

| Page | Documented operations | MSM use |
|---|---|---|
| Exchange Rates | Read | Conditional multi-currency reporting; NGN remains the primary MSM currency |

### 2.10 Feeders

| Page | Documented operations | MSM use |
|---|---|---|
| Feeders | Read collection/detail and calculated data metrics | Electrical topology, source grouping, feeder performance and loss analysis |
| Feeders Audit Logs (page title: Feeder Audit Logs) | Read | Feeder configuration history |

### 2.11 Forecasts

| Page | Documented operations | MSM use |
|---|---|---|
| Forecasts (page title: Inverter Forecasts) | Read inverter/site history and latest forecast | Solar and demand prediction, planning and actual-versus-forecast analysis |

### 2.12 Grid and energy analytics

| Page | Documented operations | MSM use |
|---|---|---|
| Grid Metrics | Read entity time series | Outage and grid-reliability KPIs |
| Import Energy | Read aggregate/entity time series | Imported active-energy analysis |
| Reactive Energy | Read aggregate/entity time series | Reactive import/export, power-quality and power-factor analysis |
| Residual Energy Balance | Read site time series | Aggregate customer residual balance |
| Residual Energy Balance kWh | Read site/meter time series | Remaining prepaid energy expressed in kWh |
| Response Efficiency | Read site time series | Responding/vended endpoint effectiveness |
| Revenue | Read entity time series | Provider-derived revenue comparison; not MSM cash-settlement truth |

### 2.13 Invalid payments

| Page | Documented operations | MSM use |
|---|---|---|
| Invalid Payments | Create, list and read detail | Failed or unallocated payment exception intake and reconciliation |

Creating an invalid-payment record is a controlled financial write. Raw
provider payloads must be sanitized before storage or display.

### 2.14 Inverters

| Page | Documented operations | MSM use |
|---|---|---|
| Inverters | Read, create and update | Solar inverter registry, assignment, status and configuration |
| Inverter Audit Logs | Read | Inverter change history |
| Inverter Metrics | Read | Available inverter telemetry definitions |
| Inverter Metric Readings | Read time series | Raw inverter telemetry |
| Inverter Metric Totals | Read time series | Aggregated inverter telemetry |

Inverter creation or update is a controlled asset/configuration write.

### 2.15 Messages

| Page | Documented operations | MSM use |
|---|---|---|
| Messages | Read message directories | Discover agent, gateway and customer messaging channels |
| Agent Messages | Read and send | Agent communication |
| bitHarvester Messages | Read and send | Gateway SMS/communication support |
| Customer Messages | Read and send | Customer notification and SMS channel |

Sending messages requires consent, approved templates, delivery evidence and
retry policy.

### 2.16 Meters

| Page | Documented operations | MSM use |
|---|---|---|
| Meters | Read, create and update | Meter registry, assignment, electrical model, communications, relay state and diagnostics |
| Meter Audit Logs | Read | Meter change and custody history |
| Meter Manufacturers | Read | Manufacturer reference and support enrichment |
| Meter Metrics | Read | Available meter telemetry definitions |
| Meter Metric Readings | Read time series | Raw electrical/operational measurements |
| Meter Metric Totals | Read time series | Aggregated meter measurements |
| Meter Commission Data | Create/update through meter fields | Installation and commissioning evidence |

Meter creation, configuration and commission-data writes are controlled asset
operations. Relay or control-related changes are safety-gated.

### 2.17 Account and network reference

| Page | Documented operations | MSM use |
|---|---|---|
| My Account | Read and update | Service-account scope, company, currency, timezone and capability flags |
| Network Providers | Read | SIM/mobile-network reference and connectivity analysis |

Provider account updates must remain server-side and must never be exposed to
ordinary MSM users.

### 2.18 Payments

| Page | Documented operations | MSM use |
|---|---|---|
| Payment Counts | Read site time series | Payment-volume trend and collection activity |

The payment-posting contract is documented under Customer Transactions. See
[Payment and Credit Integration Contract](PAYMENT_AND_CREDIT_CONTRACT.md).

### 2.19 Sites

| Page | Documented operations | MSM use |
|---|---|---|
| Sites | Read and update; read calculated data metrics | Site configuration, currency, timezone, tariff settings and estate totals |
| Site Metrics | Read | Available site telemetry definitions |
| Site Metric Readings | Read time series | Raw site telemetry |
| Site Metric Totals | Read time series | Aggregated site measurements |

Site updates are controlled configuration writes.

### 2.20 Stats

| Page | Documented operations | MSM use |
|---|---|---|
| Stats | Read directory | Discover provider-calculated analytical routes |

Provider statistics are secondary analytical views and must not replace raw
readings, the MSM ledger or reconciliation evidence.

### 2.21 Tags

| Page | Documented operations | MSM use |
|---|---|---|
| Tags | Read, create and update | Provider-side grouping of customers, meters and sites |
| Tag Audit Logs | Read | Tag change history |

### 2.22 Transactions

| Page | Documented operations | MSM use |
|---|---|---|
| Transactions | Read global ledger and read/update detail | Provider ledger across all customers, payment/charge analysis and reconciliation |

New payments are not created on the global collection. They are created under
`/customers/{customer_id}/transactions/`.

### 2.23 User administration

| Page | Documented operations | MSM use |
|---|---|---|
| User Administration | Read, create and update | SteamaCo operator accounts, permissions and site restrictions |

MSM authentication remains independent. SteamaCo user administration is only
for named provider-platform administration workflows.

### 2.24 Utilities

| Page | Documented operations | MSM use |
|---|---|---|
| Utilities | Read root and entity-specific utility definitions | Units, service definitions and links to consumption data |
| Utility Usage | Read entity time series | Consumption/usage series |
| Utility Readings | Read entity time series | Cumulative register, interval usage and provenance |
| Distribution Losses | Read utility time series | Source-to-downstream loss/residual analysis |

## 3. Common document structure

Across the 66 pages, SteamaCo documents 137 request examples, 1,440 schema
field references and 206 query-parameter references. Most pages use some or
all of these sections:

- Overview;
- Schema;
- Query Parameters;
- Operations;
- List;
- Read or Retrieve;
- Create or Send;
- Replace;
- Update;
- entity-specific choices, categories, statuses or actions.

This catalogue intentionally summarizes those contracts rather than copying
the vendor documentation verbatim. Field-level implementation must be checked
against the authenticated page and live `OPTIONS` metadata when an MSM feature
is activated.

The complete extracted list of documented operations, schema/table keys,
query parameters and internal page sections is maintained in
[Field and Query Reference](FIELD_AND_QUERY_REFERENCE.md).

## 4. Integration rule

MSM may consume documented read capabilities when the tenant account permits
them, the returned data is relevant and data handling is defined. Provider
writes require an explicit MSM workflow, authorization, validation, audit,
failure handling and reconciliation. Money, messaging, customer-service and
device-control writes also require a controlled test before production use.
