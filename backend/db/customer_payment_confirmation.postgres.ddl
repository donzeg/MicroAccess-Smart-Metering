CREATE FUNCTION msm_portal_notify_payment_confirmed() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO msm_portal_notifications(email, event_key, title, message, href, delivery_status)
    VALUES (NEW.email, 'paid/' || NEW.id, 'Payment confirmed',
      'We confirmed your ₦' || to_char(NEW.amount_kobo::numeric / 100, 'FM9999999990.00') ||
      ' payment. Open your purchase to track when the credit reaches your meter.',
      '/?order=' || NEW.id, 'in_app') ON CONFLICT DO NOTHING;
  RETURN NEW;
END
$$;

CREATE TRIGGER msm_portal_payment_confirmed AFTER UPDATE OF status ON msm_customer_orders
  FOR EACH ROW WHEN (NEW.status = 'paid' AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION msm_portal_notify_payment_confirmed();
