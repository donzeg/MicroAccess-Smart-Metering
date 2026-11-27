# MSM Active Development Checklist

This checklist records the current development priorities for MicroAccess Smart
Metering. The application remains a development environment until its planned
operational start, so the emphasis is on building, testing and correcting the
product with real source data.

## Build now

- [x] Confirm the AEDC Band A energy rate from the November 2026 bill:
  **N209.50/kWh before VAT**.
- [x] Replace active N203/kWh bootstrap configuration and test expectations
  with N209.50/kWh.
- [ ] Confirm the live SteamaCo customer-tariff consensus is N209.50/kWh after
  the next provider refresh.
  - Live refresh on 26 November 2026 returned 10 accounts at N209.50 and 23 at
    N203. Of the assigned accounts, one remained at N203: `1st Floor -07
    Na-aka Hub`, meter `0179250930312`. MSM should continue to show a provider
    mismatch until the remaining provider records are intentionally resolved.
- [x] Add a persistent AEDC bill register for the physical invoice values:
  account, meter, billing period, readings, units, tariff, VAT, payments,
  arrears and total due.
- [x] Add transparent arithmetic checks for each bill without altering the
  values printed by AEDC.
- [x] Add an AEDC Bills workspace page for recording and reviewing invoices.
- [x] Surface the latest AEDC bill on the Revenue & Cost and Executive pages,
  clearly labelled as a supplier invoice rather than an energy reconciliation.
- [x] Strengthen the grid and solar source views around connectivity, current
  register position, freshness and data gaps.
- [x] Improve meter onboarding so new customer and bulk meters can be
  classified, assigned and checked before they appear in operational totals.
- [x] Extend alerts for stale source meters, missing readings, tariff mismatch,
  bill arithmetic variance and incomplete meter onboarding.
- [x] Add a read-only SteamaCo intelligence workspace covering documented
  account scope, connectivity, onboarding, topology, energy/finance series,
  reports and transaction evidence.
- [x] Add a non-executable controlled-payment test preparation and require
  authoritative provider evidence before reconciliation.
- [x] Extend PDF/CSV reporting with AEDC bill facts, source-meter health and
  explicit data-quality notes.

The completed items above are repository verified. On 27 November 2026, the
deployed dashboard, Provider Intelligence, AEDC Bills and provider report pages
were also checked with an authenticated session. The live provider refresh
returned 20 root resources and 42 time-series checks with no unavailable
results. Physical supplier-bill entry and the field observations below remain
separate follow-up work.

## Physical work to observe

- [ ] Observe the grid-meter relocation when completed and confirm that the
  app receives the expected dedicated grid readings.
- [ ] Observe the planned generator-meter installation when completed and only
  then separate generator energy from the currently shared conventional supply.
- [ ] Test external antennas on affected meters and compare connectivity before
  and after installation.

## Deliberately deferred

- BOI reconnection, allocation or topology changes. No application change is
  required until the business discussion has occurred and BOI agrees.
- Production cutover controls and operational reconciliation procedures.
- Using development data for business, supplier or customer reconciliation.
- Treating the current AEDC invoice as fully comparable with MSM energy totals;
  its present physical boundary includes supply not yet inside MSM's measured
  operating boundary.

## Completion evidence

Each completed software item should have:

1. the implemented page or API behavior;
2. automated tests for calculations and access rules;
3. backend typecheck, test and lint results;
4. web check and production-build results;
5. a short note describing any live-data confirmation still required.
