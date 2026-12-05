CREATE OR REPLACE FUNCTION msm_portal_notify_purchase() RETURNS TRIGGER LANGUAGE plpgsql AS $$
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
      body := 'We received your transfer details for ₦' || value || '. MicroAccess will check the bank statement.';
    WHEN 'payment_review' THEN
      kind := 'payment-review'; heading := 'Payment needs attention';
      body := COALESCE(NEW.customer_instruction, 'MicroAccess is checking this payment. Open your purchase for updates.');
    WHEN 'payment_closed' THEN
      IF NEW.customer_instruction IS NULL THEN RETURN NEW; END IF;
      kind := 'payment-closed'; heading := 'Payment review closed'; body := NEW.customer_instruction;
    WHEN 'credit_review' THEN
      kind := 'credit-delay'; heading := 'Meter credit is taking longer than expected';
      body := 'Your payment was confirmed. MicroAccess is checking when the credit will appear on your meter.';
    WHEN 'credited' THEN
      kind := 'receipt'; heading := 'Meter top-up complete';
      body := '₦' || value || ' credited to meter ' || NEW.digital_number || ' (' ||
        round(NEW.amount_kobo::numeric / NEW.tariff_kobo, 2) || ' kWh equivalent). MicroAccess order ' || NEW.reference || '.';
    ELSE RETURN NEW;
  END CASE;
  INSERT INTO msm_portal_notifications(email,event_key,title,message,href,delivery_status)
    VALUES (NEW.email,kind || '/' || NEW.id ||
      CASE WHEN kind IN ('reported','payment-review') THEN '/' || extract(epoch from now())::text ELSE '' END,
      heading,body,'/?order=' || NEW.id,'queued') ON CONFLICT DO NOTHING;
  RETURN NEW;
END
$$;
-- Update the customer inbox and any unsent copies without resending prior notices.
UPDATE msm_portal_notifications n SET message =
  '₦' || to_char(o.amount_kobo::numeric / 100, 'FM9999999990.00') ||
  ' credited to meter ' || o.digital_number || ' (' ||
  round(o.amount_kobo::numeric / o.tariff_kobo, 2) ||
  ' kWh equivalent). MicroAccess order ' || o.reference || '.'
FROM msm_customer_orders o WHERE n.event_key='receipt/' || o.id;

UPDATE msm_portal_notifications SET message=
  'Your payment was confirmed. MicroAccess is checking when the credit will appear on your meter.'
WHERE event_key LIKE 'credit-delay/%' AND message LIKE '%SteamaCo%';

UPDATE msm_portal_notifications SET message=replace(message,'MSM will check the bank statement.','MicroAccess will check the bank statement.')
WHERE event_key LIKE 'reported/%' AND message LIKE '%MSM will check the bank statement.%';
