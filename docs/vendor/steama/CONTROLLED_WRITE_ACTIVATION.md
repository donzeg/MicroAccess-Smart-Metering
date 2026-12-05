# SteamaCo Controlled Write Activation

## Current rule

Provider writes are disabled by default. The authenticated account may advertise
create, edit, message or unsafe-command capabilities, but those flags do not
authorize MSM to use them. The controlled prepaid pilot supports one
explicitly approved SteamaCo credit for the configured customer and meter.

The pilot simulates the transfer and submits a real `PAY` entry with an
`MSM-TEST-` reference. MSM excludes these test entries from cash collections,
retains the provider transaction and resulting balance for audit, and uses
read-only ledger checks to resolve uncertain outcomes. The simulation and
live-test registers keep their own receipts.

## Payment test gate

Before executing a controlled `PAY` test:

1. name the SteamaCo customer ID and test owner;
2. capture the live starting balance;
3. select a unique reference beginning `MSM-TEST-`;
4. keep the amount at or below NGN 1,000 unless a different amount is expressly
   approved;
5. record an approval reference;
6. confirm the expected balance and control-mode outcome;
7. define the lookup used after timeout or an uncertain response;
8. define the reversal route and approver;
9. record the ending balance and returned provider transaction ID.

Preparation endpoint:

`POST /api/v1/ops/steama/payment-tests/prepare`

This endpoint performs validation and returns the documented request preview.
It always returns `executable: false` and never calls a provider mutation.

## Reconciliation rule

A failed local purchase cannot become `reconciled` merely because a scheduled
job ran. Reconciliation requires:

- `providerStatus: credited`;
- a provider transaction/reference;
- the observation time;
- the evidence source; and
- an explanatory note.

Ambiguous timeouts are classified as uncertain provider outcomes and require
read-side reconciliation before any retry.

## Other write gates

| Write family | Minimum activation evidence |
|---|---|
| Customer, meter or topology configuration | Exact resource/field contract, current-state snapshot, validation, named approver, audit and rollback |
| Messaging | Customer consent, approved template, channel, delivery receipt, retry and opt-out handling |
| Relay or device command | Named test device, current relay state, dual approval, command lifecycle, device-confirmed outcome and rollback |
| Report creation | Exact report type and parameters, completion polling, output retrieval, failure handling and retention policy |

Activation is a separate implementation and authorization event. Updating this
document alone cannot enable a write.
