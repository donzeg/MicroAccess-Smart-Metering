ALTER TABLE msm_customer_meters
  ADD COLUMN occupancy_from TIMESTAMPTZ,
  ADD COLUMN occupancy_to TIMESTAMPTZ,
  ADD COLUMN site_name TEXT,
  ADD COLUMN ended_by TEXT,
  ADD COLUMN end_reason TEXT,
  ADD COLUMN low_balance_kobo INTEGER CHECK (low_balance_kobo >= 0),
  ADD COLUMN watch_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN below_threshold BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN readings_delayed BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE msm_customer_meters SET occupancy_from=issued_at WHERE occupancy_from IS NULL;
ALTER TABLE msm_customer_meters ALTER COLUMN occupancy_from SET NOT NULL,
  ALTER COLUMN occupancy_from SET DEFAULT NOW(),
  DROP CONSTRAINT msm_customer_meters_provider_customer_id_key,
  DROP CONSTRAINT msm_customer_meters_meter_number_key,
  ADD CHECK (occupancy_to IS NULL OR occupancy_to >= occupancy_from);
CREATE UNIQUE INDEX msm_portal_active_physical ON msm_customer_meters(meter_number) WHERE active;
CREATE UNIQUE INDEX msm_portal_active_provider ON msm_customer_meters(provider_customer_id) WHERE active;
CREATE INDEX msm_portal_watch ON msm_customer_meters(watch_at) WHERE active AND verified_at IS NOT NULL;

ALTER TABLE msm_customer_orders ADD COLUMN customer_instruction TEXT;
ALTER TABLE msm_customer_orders DROP CONSTRAINT msm_customer_orders_status_check,
  ADD CHECK (status IN ('awaiting_payment','payment_reported','payment_closed','payment_review','paid','posting','credit_review','credited','refund_hold'));
CREATE INDEX msm_portal_orders_reported_ref ON msm_customer_orders(transfer_reference)
  WHERE transfer_reference IS NOT NULL;

CREATE TABLE msm_portal_staff (
  username TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('payments','support')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  session_version UUID NOT NULL DEFAULT gen_random_uuid()
);
CREATE TABLE msm_portal_audit (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  detail JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE msm_portal_preferences (
  email TEXT PRIMARY KEY,
  optional_email BOOLEAN NOT NULL DEFAULT FALSE,
  monthly_summary BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE msm_portal_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  event_key TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  href TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivery_status TEXT NOT NULL DEFAULT 'in_app',
  resend_id TEXT UNIQUE,
  delivery_check TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (email,event_key)
);
CREATE INDEX msm_portal_inbox ON msm_portal_notifications(email,created_at DESC);
CREATE INDEX msm_portal_email_queue ON msm_portal_notifications(delivery_check)
  WHERE delivery_status IN ('queued','sent','delivery_delayed');

CREATE FUNCTION msm_portal_notify_purchase() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE heading TEXT;
DECLARE body TEXT;
DECLARE kind TEXT;
DECLARE value TEXT;
BEGIN
  IF NEW.status = OLD.status AND NEW.customer_instruction IS NOT DISTINCT FROM OLD.customer_instruction THEN
    RETURN NEW;
  END IF;
  value := to_char(NEW.amount_kobo::numeric / 100, 'FM9999999990.00');
  CASE NEW.status
    WHEN 'payment_reported' THEN
      kind := 'reported'; heading := 'Payment report received';
      body := 'We received your transfer details for ₦' || value || '. MSM will check the bank statement.';
    WHEN 'payment_review' THEN
      kind := 'payment-review'; heading := 'Payment needs attention';
      body := COALESCE(NEW.customer_instruction, 'MSM is checking this payment. Open your purchase for updates.');
    WHEN 'payment_closed' THEN
      IF NEW.customer_instruction IS NULL THEN RETURN NEW; END IF;
      kind := 'payment-closed'; heading := 'Payment review closed'; body := NEW.customer_instruction;
    WHEN 'credit_review' THEN
      kind := 'credit-delay'; heading := 'Meter credit is taking longer than expected';
      body := 'Your payment was confirmed. MSM is checking the credit with SteamaCo.';
    WHEN 'credited' THEN
      kind := 'receipt'; heading := 'Meter top-up complete';
      body := '₦' || value || ' credited to meter ' || NEW.digital_number || ' (' ||
        round(NEW.amount_kobo::numeric / NEW.tariff_kobo, 2) || ' kWh equivalent). SteamaCo transaction ' ||
        NEW.provider_transaction_id || '. Order ' || NEW.reference || '.';
    ELSE RETURN NEW;
  END CASE;
  INSERT INTO msm_portal_notifications(email,event_key,title,message,href,delivery_status)
    VALUES (NEW.email,kind || '/' || NEW.id ||
      CASE WHEN kind IN ('reported','payment-review') THEN '/' || extract(epoch from now())::text ELSE '' END,
      heading,body,'/?order=' || NEW.id,'queued') ON CONFLICT DO NOTHING;
  RETURN NEW;
END
$$;
CREATE TRIGGER msm_portal_purchase_notification AFTER UPDATE OF status,customer_instruction ON msm_customer_orders
  FOR EACH ROW EXECUTE FUNCTION msm_portal_notify_purchase();

CREATE TABLE msm_portal_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  digital_number TEXT NOT NULL REFERENCES msm_customer_meters(digital_number),
  order_id UUID REFERENCES msm_customer_orders(id),
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','waiting_customer','resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX msm_portal_cases_owner ON msm_portal_cases(email,updated_at DESC);
CREATE TABLE msm_portal_case_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES msm_portal_cases(id),
  author TEXT NOT NULL,
  from_staff BOOLEAN NOT NULL,
  message TEXT NOT NULL,
  file_type TEXT,
  file_data BYTEA,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX msm_portal_case_thread ON msm_portal_case_messages(case_id,created_at);
CREATE TABLE msm_portal_notices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('maintenance','outage','restored','tariff')),
  digital_number TEXT REFERENCES msm_customer_meters(digital_number),
  site_name TEXT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  effective_at TIMESTAMPTZ NOT NULL,
  published_by TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE msm_portal_bank_entries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  reference TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  payer TEXT NOT NULL,
  booked_on DATE NOT NULL,
  import_id UUID NOT NULL,
  imported_by TEXT NOT NULL,
  UNIQUE(bank_name,account_number,reference)
);
CREATE TABLE msm_portal_daily_closes (
  booked_on DATE PRIMARY KEY,
  actor TEXT NOT NULL,
  note TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  closed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE msm_portal_refunds (
  order_id UUID PRIMARY KEY REFERENCES msm_customer_orders(id),
  reason TEXT NOT NULL,
  opened_by TEXT NOT NULL,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  bank_reference TEXT UNIQUE,
  bank_returned_at TIMESTAMPTZ,
  bank_recorded_by TEXT,
  reversal_id TEXT UNIQUE,
  reversed_at TIMESTAMPTZ,
  reversal_recorded_by TEXT
);
