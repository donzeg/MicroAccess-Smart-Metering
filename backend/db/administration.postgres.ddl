ALTER TABLE msm_portal_staff ADD COLUMN permissions TEXT[] NOT NULL DEFAULT '{}', ADD COLUMN sites TEXT[];
UPDATE msm_portal_staff SET permissions=ARRAY[role] WHERE cardinality(permissions)=0;
ALTER TABLE msm_portal_staff ADD CHECK (permissions <@ ARRAY['owner','admin','payments','approver','operator','support','management','audit']::text[]);
ALTER TABLE msm_portal_audit ADD COLUMN site_name TEXT;
ALTER TABLE msm_customer_orders ADD COLUMN site_name TEXT;
UPDATE msm_customer_orders o SET site_name=m.site_name FROM msm_customer_meters m WHERE o.digital_number=m.digital_number;
CREATE INDEX msm_admin_orders_site ON msm_customer_orders(lower(site_name),created_at);
CREATE INDEX msm_admin_audit_site ON msm_portal_audit(lower(site_name),created_at);
CREATE TABLE msm_admin_sites (
  key TEXT PRIMARY KEY,
  site_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  floors TEXT[] NOT NULL DEFAULT '{}'
);
INSERT INTO msm_admin_sites(key,site_name,display_name)
SELECT lower(site_name), min(site_name), min(site_name) FROM msm_customer_meters
WHERE nullif(site_name,'') IS NOT NULL GROUP BY lower(site_name);

CREATE TABLE msm_admin_changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('transfer','bank_refund','meter_reversal','collection','tariff','policy','sender')),
  target TEXT NOT NULL,
  site_name TEXT,
  payload JSONB NOT NULL,
  reason TEXT NOT NULL,
  requested_by TEXT NOT NULL,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','approved','rejected','cancelled')),
  decided_by TEXT,
  decided_at TIMESTAMPTZ,
  decision_note TEXT,
  CHECK (decided_by IS NULL OR lower(decided_by) <> lower(requested_by))
);
CREATE UNIQUE INDEX msm_admin_one_pending_change ON msm_admin_changes(kind,target) WHERE state='pending';

CREATE TABLE msm_admin_settings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL CHECK (name IN ('collection','tariff','policy','branding','sender')),
  site_key TEXT NOT NULL DEFAULT '',
  value JSONB NOT NULL,
  effective_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  changed_by TEXT NOT NULL,
  change_id UUID UNIQUE REFERENCES msm_admin_changes(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX msm_admin_settings_effective ON msm_admin_settings(name,site_key,effective_at DESC,id DESC);

CREATE TABLE msm_admin_customer_access (
  email TEXT PRIMARY KEY,
  suspended BOOLEAN NOT NULL DEFAULT FALSE,
  session_version UUID NOT NULL DEFAULT gen_random_uuid()
);
