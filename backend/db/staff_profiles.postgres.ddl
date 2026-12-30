CREATE TABLE msm_staff_profiles (
  identity text PRIMARY KEY,
  display_name text NOT NULL DEFAULT '',
  theme text,
  landing text,
  preferred_site text,
  reporting_range text NOT NULL DEFAULT 'today',
  email text,
  pending_email text,
  verification_hash text,
  verification_until timestamptz,
  verification_attempts integer NOT NULL DEFAULT 0,
  owner_password_hash text,
  owner_version uuid,
  paused boolean NOT NULL DEFAULT false,
  subscriptions jsonb NOT NULL DEFAULT '{}',
  incidents jsonb NOT NULL DEFAULT '{}',
  revision uuid NOT NULL DEFAULT gen_random_uuid()
);

CREATE TABLE msm_staff_delivery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identity text NOT NULL REFERENCES msm_staff_profiles(identity),
  revision uuid NOT NULL,
  topic text NOT NULL,
  event_key text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  created_at timestamptz NOT NULL DEFAULT now(),
  retry_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  provider_id text,
  failure text,
  UNIQUE(identity, topic, event_key)
);
CREATE INDEX msm_staff_delivery_due ON msm_staff_delivery(retry_at) WHERE status='queued';
CREATE INDEX msm_staff_delivery_history ON msm_staff_delivery(identity, created_at DESC);
