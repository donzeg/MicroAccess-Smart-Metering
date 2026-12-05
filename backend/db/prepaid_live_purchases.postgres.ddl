CREATE TABLE prepaid_live_purchases (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL,
  provider_customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  meter_number TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  tariff_kobo_per_kwh INTEGER NOT NULL CHECK (tariff_kobo_per_kwh > 0),
  approval_reference TEXT NOT NULL UNIQUE,
  funding_mode TEXT NOT NULL DEFAULT 'simulated_transfer' CHECK (funding_mode = 'simulated_transfer'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reported_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  simulated_transfer_reference TEXT UNIQUE,
  verified_by TEXT,
  balance_before_ngn NUMERIC(14,2),
  credited_at TIMESTAMPTZ,
  provider_transaction_id TEXT UNIQUE,
  provider_posted_at TIMESTAMPTZ,
  balance_after_ngn NUMERIC(14,2),
  review_reason TEXT,
  CHECK (
    (verified_at IS NULL AND simulated_transfer_reference IS NULL AND verified_by IS NULL AND balance_before_ngn IS NULL)
    OR (verified_at IS NOT NULL AND reported_at IS NOT NULL AND simulated_transfer_reference IS NOT NULL
        AND verified_by IS NOT NULL AND balance_before_ngn IS NOT NULL)
  ),
  CHECK (
    (credited_at IS NULL AND provider_transaction_id IS NULL AND provider_posted_at IS NULL AND balance_after_ngn IS NULL)
    OR (credited_at IS NOT NULL AND verified_at IS NOT NULL AND provider_transaction_id IS NOT NULL
        AND provider_posted_at IS NOT NULL AND balance_after_ngn IS NOT NULL)
  )
);

CREATE INDEX prepaid_live_purchases_account_time
  ON prepaid_live_purchases (provider_customer_id, meter_number, created_at DESC, id DESC);
