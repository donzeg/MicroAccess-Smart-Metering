CREATE TABLE prepaid_test_purchases (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL,
  provider_customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  meter_number TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  tariff_kobo_per_kwh INTEGER NOT NULL CHECK (tariff_kobo_per_kwh > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reported_at TIMESTAMPTZ,
  credited_at TIMESTAMPTZ,
  bank_reference TEXT UNIQUE,
  simulated_transaction_id TEXT UNIQUE,
  verified_by TEXT,
  CHECK (
    (credited_at IS NULL AND bank_reference IS NULL AND simulated_transaction_id IS NULL AND verified_by IS NULL)
    OR
    (credited_at IS NOT NULL AND reported_at IS NOT NULL AND bank_reference IS NOT NULL
      AND simulated_transaction_id IS NOT NULL AND verified_by IS NOT NULL)
  )
);

CREATE INDEX prepaid_test_purchases_account_time
  ON prepaid_test_purchases (provider_customer_id, meter_number, created_at DESC, id DESC);

CREATE INDEX prepaid_test_purchases_session_time
  ON prepaid_test_purchases (session_id, created_at DESC, id DESC);
