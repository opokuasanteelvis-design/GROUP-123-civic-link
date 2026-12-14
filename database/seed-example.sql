-- CivicLink Example Seed Data (Non-sensitive demonstration records)
-- Passwords below are bcrypt hashes for:
--   admin@civiclink.edu      -> AdminPass123!
--   ama.mensah@civiclink.edu -> ReporterPass123!

USE civiclink;

INSERT INTO users (full_name, email, password_hash, phone, role)
VALUES
  ('Campus Admin', 'admin@civiclink.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+233200000001', 'admin'),
  ('Ama Mensah', 'ama.mensah@civiclink.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+233200000002', 'reporter')
ON DUPLICATE KEY UPDATE email = VALUES(email);

INSERT INTO reports (
  reference_code,
  reporter_id,
  category,
  title,
  description,
  environment,
  location_text,
  status,
  assigned_to
)
SELECT
  'CL-2026-0001',
  r.id,
  'Streetlight / Lighting',
  'Faulty streetlight near Science Block walkway',
  'The streetlight beside the east walkway has been flickering and off for three nights.',
  'Campus',
  'Science Block East Walkway',
  'Under Review',
  a.id
FROM users r
JOIN users a ON a.email = 'admin@civiclink.edu'
WHERE r.email = 'ama.mensah@civiclink.edu'
  AND NOT EXISTS (SELECT 1 FROM reports WHERE reference_code = 'CL-2026-0001');

INSERT INTO status_history (report_id, changed_by, old_status, new_status, note)
SELECT
  rep.id,
  u.id,
  NULL,
  'Submitted',
  'Report submitted by reporter.'
FROM reports rep
JOIN users u ON u.email = 'ama.mensah@civiclink.edu'
WHERE rep.reference_code = 'CL-2026-0001'
  AND NOT EXISTS (SELECT 1 FROM status_history WHERE report_id = rep.id AND new_status = 'Submitted');

INSERT INTO status_history (report_id, changed_by, old_status, new_status, note)
SELECT
  rep.id,
  a.id,
  'Submitted',
  'Under Review',
  'Queued for campus electrical maintenance inspection.'
FROM reports rep
JOIN users a ON a.email = 'admin@civiclink.edu'
WHERE rep.reference_code = 'CL-2026-0001'
  AND NOT EXISTS (SELECT 1 FROM status_history WHERE report_id = rep.id AND new_status = 'Under Review');
