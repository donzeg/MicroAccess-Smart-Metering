CREATE TABLE aedc_documents (
  id UUID PRIMARY KEY,
  actor TEXT NOT NULL,
  name TEXT NOT NULL,
  mime TEXT NOT NULL,
  contents BYTEA NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  bill_id UUID UNIQUE REFERENCES aedc_bills(id)
);

CREATE TABLE aedc_history (
  account_number TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('bill','payment')),
  printed_date DATE NOT NULL,
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo >= 0),
  source_bill UUID NOT NULL REFERENCES aedc_bills(id),
  PRIMARY KEY (account_number, kind, printed_date, amount_kobo)
);

CREATE TABLE finance_debits (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  reference TEXT NOT NULL,
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo > 0),
  beneficiary TEXT NOT NULL,
  booked_on DATE NOT NULL,
  imported_by TEXT NOT NULL,
  UNIQUE (bank_name, account_number, reference)
);

CREATE TABLE aedc_payments (
  id UUID PRIMARY KEY,
  paid_on DATE NOT NULL,
  reference TEXT NOT NULL,
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo > 0),
  proof_id UUID NOT NULL UNIQUE REFERENCES aedc_documents(id),
  recorded_by TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  debit_id BIGINT UNIQUE REFERENCES finance_debits(id),
  confirmed_by TEXT,
  confirmed_at TIMESTAMPTZ,
  voided_at TIMESTAMPTZ,
  CHECK ((debit_id IS NULL) = (confirmed_at IS NULL))
);
CREATE UNIQUE INDEX aedc_active_payment_reference ON aedc_payments(reference) WHERE voided_at IS NULL;

CREATE TABLE aedc_allocations (
  payment_id UUID NOT NULL REFERENCES aedc_payments(id),
  bill_id UUID NOT NULL REFERENCES aedc_bills(id),
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo > 0),
  PRIMARY KEY (payment_id, bill_id)
);

CREATE TABLE finance_payouts (
  deposit_id BIGINT PRIMARY KEY REFERENCES msm_portal_bank_entries(id),
  fee_kobo BIGINT NOT NULL CHECK (fee_kobo >= 0),
  confirmed_by TEXT NOT NULL,
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE finance_payout_orders (
  deposit_id BIGINT NOT NULL REFERENCES finance_payouts(deposit_id) ON DELETE CASCADE,
  order_id UUID PRIMARY KEY REFERENCES msm_customer_orders(id)
);

CREATE TABLE finance_statement_days (
  booked_on DATE PRIMARY KEY,
  actor TEXT NOT NULL,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE finance_periods (
  id UUID PRIMARY KEY,
  starts DATE NOT NULL,
  ends DATE NOT NULL,
  closed_by TEXT NOT NULL,
  closed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  snapshot JSONB NOT NULL,
  reopened_at TIMESTAMPTZ,
  CHECK (ends >= starts)
);

CREATE TABLE finance_exclusions (
  direction TEXT NOT NULL CHECK(direction IN ('debit','credit')),
  bank_id BIGINT NOT NULL,
  reason TEXT NOT NULL,
  actor TEXT NOT NULL,
  PRIMARY KEY (direction, bank_id)
);
