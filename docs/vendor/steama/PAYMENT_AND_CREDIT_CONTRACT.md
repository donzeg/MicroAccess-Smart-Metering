# SteamaCo Payment and Credit Integration Contract

## 1. Evidence reviewed

This contract reconciles the following authenticated or vendor-provided
sources reviewed on 25 November 2026:

- SteamaCo, *Payment Integrations for Customers* (seven-page vendor guide);
- Documentation: Customers;
- Documentation: Customer Transactions;
- Documentation: Transactions;
- Documentation: Customer Account Balances;
- Documentation: Invalid Payments;
- Documentation: Payment Counts;
- Documentation: Residual Energy Balance;
- Documentation: Residual Energy Balance kWh;
- authenticated API root and collection `OPTIONS` metadata.

No payment, credit, reversal or other mutation was submitted during this
review.

## 2. Supported integration models

The vendor guide describes two models:

1. **Forward payments through the SteamaCo API.** MicroAccess processes a
   payment with its chosen payment provider and forwards the successful payment
   to SteamaCo to update the corresponding consumer balance.
2. **Direct payment-provider integration.** SteamaCo integrates with the
   payment provider. The supplied guide names this option but does not specify
   its implementation contract.

MSM can use model 1. It does not require SteamaCo to integrate directly with
the selected payment gateway.

## 3. Confirmed forward-payment contract

### 3.1 Authentication

Programmatic calls use token authentication obtained from:

`POST /get-token/`

The token is sent as:

`Authorization: Token <token>`

Session authentication is intended for the browsable API/documentation, not
for the MSM backend.

### 3.2 Customer resolution

Before posting, MSM must map its service account/customer to the SteamaCo
customer ID. The vendor guide recommends regularly synchronizing customer data
from:

`GET /customers/`

MSM must store the provider customer ID as a governed external identifier; a
telephone number alone must not be the final transaction key.

### 3.3 Payment submission

Confirmed endpoint:

`POST /customers/{customer_id}/transactions/`

Confirmed request:

```json
{
  "amount": "100.00",
  "category": "PAY",
  "reference": "MSM-PAYMENT-REFERENCE"
}
```

Confirmed rules:

- `customer_id` identifies the consumer balance to update;
- `amount` is the payment value with up to two decimal places;
- `category` must be `PAY` for a payment;
- a `PAY` amount cannot be negative;
- `reference` is optional;
- SteamaCo generates a reference when none is supplied;
- for direct API integrations, SteamaCo does not validate reference
  uniqueness;
- successful creation returns HTTP `201` and a transaction record containing
  its provider ID, URL, timestamp, amount, category and reference;
- unsuccessful requests return an error response.

This is sufficient to define the basic MSM-to-SteamaCo customer-balance credit
request. The inherited prototype body containing `payment_method` and
`description` is not the documented contract and must not be used.

### 3.4 Read and reconciliation routes

| Purpose | Route |
|---|---|
| Customer transaction history | `GET /customers/{customer_id}/transactions/` |
| Individual customer transaction | `GET /customers/{customer_id}/transactions/{transaction_id}/` |
| Global provider ledger | `GET /transactions/` |
| Filter global ledger by reference | `GET /transactions/?reference=...` |
| Filter global ledger by customer/category/time | Documented transaction query parameters |
| Customer balance history | `GET /customers/{customer_id}/balances/` |
| Invalid payment exceptions | `GET, POST /payments/invalid/` |
| Site payment-count trend | `GET /sites/{site_id}/paymentcounts/` |
| Remaining value/energy trends | Residual Energy Balance and Residual Energy Balance kWh routes |

### 3.5 Reversal

The customer-transactions documentation defines reversal creation by posting
the original transaction ID:

```json
{
  "reverses": "3497"
}
```

The response is a new `REV` transaction with a negative amount and links back
to the original transaction. MSM must retain both records and must not edit the
original amount or category.

## 4. What is answered and what remains

### 4.1 Answered by the supplied material

The material answers:

- which endpoint receives a customer payment;
- how MSM authenticates;
- how the customer is identified;
- that the amount is currency value to two decimal places;
- that the category is `PAY`;
- that the operation updates the consumer balance;
- the success status and response shape;
- how to read the resulting transaction;
- how a reversal is represented;
- how account balance, payment counts, invalid payments and residual balance
  can be read for reconciliation.

These points no longer require vendor clarification before MSM designs model 1.

### 4.2 Known constraint, not an unanswered question

SteamaCo explicitly states that it does not validate reference uniqueness for
direct API integrations. Therefore MSM must not assume provider-side
idempotency.

MSM must:

- generate an immutable payment reference;
- enforce uniqueness in the MSM database;
- submit the same reference on any controlled retry;
- query the provider ledger by reference before retrying;
- treat a timeout after submission as **credit uncertain**, not failed;
- prohibit blind automatic retry when provider commit is unknown;
- move ambiguous items to reconciliation;
- detect and escalate duplicate provider transactions.

The lack of provider-enforced uniqueness is a design constraint. Asking the
vendor whether uniqueness exists is unnecessary unless SteamaCo offers a new
idempotency mechanism outside the supplied documentation.

### 4.3 Remaining implementation validations

These are controlled-test requirements rather than missing basic API fields:

1. verify a named test payment changes the expected customer balance exactly
   once;
2. observe the behavior for duplicate references;
3. observe validation-error payloads and status codes;
4. simulate or safely test timeout/reconciliation handling;
5. verify the `REV` effect on the original balance;
6. confirm how a balance update affects the configured meter/control mode;
7. confirm whether STS customers return token information and how that token is
   delivered;
8. record applicable rate limits from the vendor policy;
9. verify any payment-provider value used for the selected gateway.

Items 6 and 7 are only required for customer configurations that rely on
physical-device credit or STS token delivery. They do not invalidate the
documented customer-balance payment contract.

## 5. MSM activation sequence

1. Keep SteamaCo access server-side.
2. Synchronize and govern customer/provider identifiers.
3. Implement the MSM purchase, gateway verification and ledger states.
4. Implement the documented `PAY` request exactly.
5. Add immutable reference, uncertainty and reconciliation controls.
6. Run controlled tests against a named test customer.
7. Capture before/after customer balance and provider transaction evidence.
8. Test reversal and duplicate handling.
9. Obtain finance and operational acceptance.
10. Enable production posting behind a feature flag with monitoring and an
    immediate disable control.

## 6. Decision

The basic SteamaCo payment-posting interface is sufficiently documented for
MSM implementation and controlled testing. Production activation remains
gated by MicroAccess's idempotency, reconciliation, ledger, authorization and
device-outcome controls—not by uncertainty about the basic endpoint or payload.
