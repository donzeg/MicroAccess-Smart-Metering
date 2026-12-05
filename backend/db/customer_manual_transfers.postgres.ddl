ALTER TABLE msm_customer_orders
  ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'paystack'
    CHECK (payment_method IN ('paystack', 'manual_transfer')),
  ADD COLUMN transfer_account JSONB,
  ADD COLUMN transfer_reference TEXT,
  ADD COLUMN transfer_payer TEXT,
  ADD COLUMN payment_reported_at TIMESTAMPTZ,
  ADD COLUMN payment_verified_by TEXT;

ALTER TABLE msm_customer_orders
  DROP CONSTRAINT msm_customer_orders_status_check,
  ADD CONSTRAINT msm_customer_orders_status_check CHECK (status IN
    ('awaiting_payment','payment_reported','payment_closed','payment_review','paid','posting','credit_review','credited'));

CREATE UNIQUE INDEX msm_customer_manual_confirmed_transfer
  ON msm_customer_orders (transfer_reference)
  WHERE payment_method = 'manual_transfer' AND paid_at IS NOT NULL;
