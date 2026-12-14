const bcrypt = require('bcryptjs');
const db = require('./db');

/**
 * Seed non-sensitive demonstration accounts and a sample report if the database is empty.
 */
async function seedDemoData() {
  const existingUsers = await db.query('SELECT id FROM users LIMIT 1');
  if (existingUsers.length > 0) {
    return;
  }

  const adminHash = await bcrypt.hash('AdminPass123!', 10);
  const reporterHash = await bcrypt.hash('ReporterPass123!', 10);

  const adminRes = await db.execute(
    'INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)',
    ['Campus Admin', 'admin@civiclink.edu', adminHash, '+233200000001', 'admin']
  );

  const reporterRes = await db.execute(
    'INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)',
    ['Ama Mensah', 'ama.mensah@civiclink.edu', reporterHash, '+233200000002', 'reporter']
  );

  const reportRes = await db.execute(
    `INSERT INTO reports (
      reference_code, reporter_id, category, title, description,
      environment, location_text, status, assigned_to
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'CL-2026-0001',
      reporterRes.insertId,
      'Streetlight / Lighting',
      'Faulty streetlight near Science Block walkway',
      'The streetlight beside the east walkway has been flickering and off for three nights.',
      'Campus',
      'Science Block East Walkway',
      'Under Review',
      adminRes.insertId,
    ]
  );

  await db.execute(
    'INSERT INTO status_history (report_id, changed_by, old_status, new_status, note) VALUES (?, ?, ?, ?, ?)',
    [reportRes.insertId, reporterRes.insertId, null, 'Submitted', 'Report submitted by reporter.']
  );

  await db.execute(
    'INSERT INTO status_history (report_id, changed_by, old_status, new_status, note) VALUES (?, ?, ?, ?, ?)',
    [
      reportRes.insertId,
      adminRes.insertId,
      'Submitted',
      'Under Review',
      'Queued for campus electrical maintenance inspection.',
    ]
  );
}

module.exports = { seedDemoData };
