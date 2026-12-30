ALTER TABLE msm_staff_profiles
  ADD COLUMN assigned jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN invitation_email text,
  ADD COLUMN invitation_hash text UNIQUE,
  ADD COLUMN invitation_until timestamptz;

ALTER TABLE msm_portal_staff DROP CONSTRAINT msm_portal_staff_permissions_check;
ALTER TABLE msm_portal_staff ADD CONSTRAINT msm_portal_staff_permissions_check
  CHECK (permissions <@ ARRAY['owner','admin','payments','approver','operator','support','management','audit','revenue_reports']::text[]);
