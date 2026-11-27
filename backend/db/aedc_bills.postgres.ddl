-- AEDC supplier invoices are retained exactly as presented on the physical
-- bill. Arithmetic validation is calculated by the application and does not
-- rewrite the source values.

CREATE TABLE IF NOT EXISTS aedc_bills (
  id UUID PRIMARY KEY,
  bill_number TEXT NOT NULL,
  account_number TEXT NOT NULL,
  meter_number TEXT NOT NULL,
  billing_period_start DATE NOT NULL,
  billing_period_end DATE NOT NULL,
  billing_cycle TEXT NOT NULL,
  due_date DATE NULL,
  previous_actual_reading_kwh NUMERIC(20,6) NOT NULL CHECK (previous_actual_reading_kwh >= 0),
  latest_actual_reading_kwh NUMERIC(20,6) NOT NULL CHECK (latest_actual_reading_kwh >= previous_actual_reading_kwh),
  multiplier NUMERIC(12,6) NOT NULL CHECK (multiplier > 0),
  billed_units_kwh NUMERIC(20,6) NOT NULL CHECK (billed_units_kwh >= 0),
  tariff_ngn_per_kwh NUMERIC(18,6) NOT NULL CHECK (tariff_ngn_per_kwh > 0),
  vat_rate_percent NUMERIC(9,6) NOT NULL CHECK (vat_rate_percent >= 0),
  energy_charge_ngn NUMERIC(20,2) NOT NULL CHECK (energy_charge_ngn >= 0),
  vat_amount_ngn NUMERIC(20,2) NOT NULL CHECK (vat_amount_ngn >= 0),
  current_bill_ngn NUMERIC(20,2) NOT NULL CHECK (current_bill_ngn >= 0),
  payment_ngn NUMERIC(20,2) NOT NULL CHECK (payment_ngn >= 0),
  net_arrears_ngn NUMERIC(20,2) NOT NULL,
  total_amount_due_ngn NUMERIC(20,2) NOT NULL,
  source_reference TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  recorded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  CHECK (billing_period_end >= billing_period_start),
  UNIQUE (account_number, bill_number)
);

CREATE INDEX IF NOT EXISTS idx_aedc_bills_latest
  ON aedc_bills (billing_period_end DESC, created_at DESC);
