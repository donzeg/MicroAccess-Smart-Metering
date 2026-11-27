# SteamaCo Controlled Write Activation

## Current rule

All provider writes are disabled. The authenticated account may advertise
create, edit, message or unsafe-command capabilities, but those flags do not
authorize MSM to use them.

The application currently exposes read-only evidence and a non-executable
payment-test preparation response. It does not provide a browser or API action
that can post a SteamaCo payment, change provider configuration, send a message
or operate a meter.

## Payment test gate

Before one controlled `PAY` test can be implemented and separately authorized:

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
