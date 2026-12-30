CREATE TABLE msm_customer_device_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  session_version UUID,
  token_digest BYTEA NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '90 days'
);
CREATE INDEX msm_customer_device_sessions_email ON msm_customer_device_sessions(email);
CREATE INDEX msm_customer_device_sessions_expiry ON msm_customer_device_sessions(expires_at);
