# MSM Implementation Register

## Status date

27 November 2026

This is the current implementation record for the development application. It
separates capabilities that exist in the repository from those that have been
confirmed against the live SteamaCo tenant and those that remain deliberately
disabled.

## Status vocabulary

- **Implemented**: present in the application and covered by automated checks.
- **Live validation pending**: implemented, but the deployed page or provider
  response still needs a recorded live confirmation.
- **Observed read-only**: retrieved from SteamaCo without changing provider
  data.
- **Disabled by design**: no provider mutation is executable.
- **Pending**: not yet implemented or dependent on field/vendor evidence.

## Current application capabilities

| Area | Current status | Evidence and remaining work |
|---|---|---|
| Provider account and capability scope | Implemented and live validated | Provider Intelligence reads `/my-account/` and reports tenant capability flags without exposing credentials |
| Customer, meter and site views | Implemented and previously live-observed | Operations, meter, customer, floor and source-energy workspaces use authenticated SteamaCo reads |
| Connectivity intelligence | Implemented and live validated | Provider alerts, DLMS events, gateways, communications methods, network providers and per-meter availability are consolidated |
| Meter onboarding | Implemented and live validated | Each observed meter is assessed for assignment, role, connectivity, reading, communication method and network provider evidence |
| Topology intelligence | Implemented and live validated | Sites, utilities, feeders, inverters and tags are reported; physical installation facts remain field evidence |
| Energy and operational analytics | Implemented and live validated | Import energy, reactive energy, online-meter counts, communications, grid metrics, residual balance, response efficiency, revenue and forecasts are probed read-only |
| Provider alerts in management feed | Implemented and live validated | SteamaCo alert counts, invalid payments and unavailable documented resources feed the Alerts workspace |
| Provider reports | Read register live validated; creation disabled | Existing `/reports/` records are visible. POST report generation and output polling remain gated until the output-delivery contract is verified |
| Historical archive and local reporting | Implemented and live page validated | Branded PDF/Excel and data CSV include AEDC supplier-bill and provider onboarding/intelligence reports; provider AMI backfill still requires a controlled report-output test |
| Provider PAY/UCH/invalid-payment evidence | Implemented and live validated read-only | Transaction and invalid-payment counts are visible; local purchases are not automatically treated as provider-confirmed |
| AEDC physical bill register | Implemented and live page validated | Supplier bill facts, arithmetic checks and management-page summaries are present; the physical invoice still needs to be entered as a bill record |
| Tariff | Implemented at NGN 209.50/kWh before VAT | Provider mismatch continues to be shown until all SteamaCo customer records agree |
| Payment posting contract | Corrected and safety-gated | Payload uses `amount`, `category: PAY` and stable `reference`; uncertain failures cannot be blindly retried or reconciled |
| Controlled payment test preparation | Implemented; non-executable | Validates named customer, balance baseline, low-value amount, test reference and approval reference; produces a request preview only |
| Payment reconciliation | Evidence-gated | A failed purchase remains failed until a provider transaction or provider confirmation reference is supplied |
| Messaging writes | Disabled by design | Requires consent, channel delivery evidence, templates and retry policy |
| Customer/meter/configuration writes | Disabled by design | Requires field contract, approval, audit and rollback semantics |
| Device commands | Disabled by design | Requires a named device, current state, dual approval, command outcome and rollback plan |

## Live validation evidence — 27 November 2026

- The deployed Provider Intelligence API returned **20** documented root
  resource groups: **12 available, 8 valid but empty, 0 unavailable**.
- Connectivity and energy intelligence returned **42** time-series checks:
  **37 with data, 5 valid but empty, 0 unavailable**.
- The live tenant observation contained **31 meters**, including **2 online**,
  **11 never online**, and **29 requiring at least one onboarding follow-up**.
- The provider report register returned **11 report definitions/records**.
- Provider mutations remain disabled. The controlled payment feature produces
  validation evidence and a request preview only.
- Authenticated page checks passed for the dashboard, Provider Intelligence,
  AEDC Bills and the provider-intelligence report. All referenced login-page
  web assets loaded successfully.

## Physical and external dependencies

1. Observe the relocated grid meter and confirm the dedicated grid stream.
2. Observe the dedicated generator meter after installation before separating
   generator energy from shared conventional supply.
3. Compare affected-meter connectivity before and after the external-antenna
   trial.
4. Confirm the remaining NGN 203 customer tariff records have been corrected
   in SteamaCo.
5. Use a named non-production customer and explicitly approved low-value amount
   before any SteamaCo `PAY` mutation is implemented or executed.
6. Confirm how generated SteamaCo reports expose completion, download and
   failure states before AMI backfill automation is built.

## Deferred business boundary

BOI remains outside application-change scope until the business and electrical
reconnection discussion is agreed. The current AEDC bill boundary is therefore
not yet directly comparable with MSM's current measured operating boundary.
