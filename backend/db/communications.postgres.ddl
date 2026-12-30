ALTER TABLE msm_portal_cases ADD COLUMN assigned_to text REFERENCES msm_portal_staff(username),
  ADD COLUMN announcement boolean NOT NULL DEFAULT false;

CREATE INDEX msm_case_announcements ON msm_portal_cases(email,digital_number,created_at DESC)
  WHERE announcement;

CREATE INDEX msm_cases_assignee ON msm_portal_cases(assigned_to,updated_at DESC)
  WHERE status <> 'resolved';
