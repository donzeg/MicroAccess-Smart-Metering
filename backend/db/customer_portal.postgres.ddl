CREATE TABLE msm_customer_meters (
  digital_number TEXT PRIMARY KEY,
  provider_customer_id TEXT NOT NULL UNIQUE,
  meter_number TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  issued_by TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX msm_customer_meters_email ON msm_customer_meters(email) WHERE active;

CREATE TABLE msm_customer_email_codes (
  email TEXT PRIMARY KEY,
  digital_number TEXT NOT NULL,
  digest TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  attempts INTEGER NOT NULL DEFAULT 0,
  used_at TIMESTAMPTZ
);

CREATE TABLE msm_customer_orders (
  id UUID PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  digital_number TEXT NOT NULL REFERENCES msm_customer_meters(digital_number),
  provider_customer_id TEXT NOT NULL,
  meter_number TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  email TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  tariff_kobo INTEGER NOT NULL CHECK (tariff_kobo > 0),
  status TEXT NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN
    ('awaiting_payment','payment_closed','payment_review','paid','posting','credit_review','credited')),
  pay_url TEXT,
  paystack_id TEXT UNIQUE,
  paid_at TIMESTAMPTZ,
  provider_transaction_id TEXT UNIQUE,
  credited_at TIMESTAMPTZ,
  balance_after_ngn NUMERIC(16,2),
  review_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  check_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '3 minutes')
);
CREATE INDEX msm_customer_orders_email ON msm_customer_orders(email, created_at DESC);
CREATE INDEX msm_customer_orders_queue ON msm_customer_orders(check_at)
  WHERE status IN ('awaiting_payment','payment_closed','paid','posting','credit_review');
