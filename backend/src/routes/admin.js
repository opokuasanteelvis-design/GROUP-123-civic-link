const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { sendSmsNotification } = require('../services/smsService');

const router = express.Router();

const ALLOWED_STATUSES = new Set([
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
]);

router.use(requireAuth, requireAdmin);

router.get('/assignees', async (_req, res, next) => {
  try {
    const assignees = await db.query(
      "SELECT id, full_name, email FROM users WHERE role = 'admin' ORDER BY full_name ASC"
    );
    return res.json({ assignees });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', async (_req, res, next) => {
  try {
    const users = await db.query(
      'SELECT id, full_name, email, phone, profile_photo, role, created_at FROM users ORDER BY created_at DESC, id DESC'
    );
    return res.json({ users });
  } catch (err) {
    return next(err);
  }
});

router.get('/reports', async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.query.status && ALLOWED_STATUSES.has(String(req.query.status))) {
      conditions.push('r.status = ?');
      params.push(String(req.query.status));
    }

    if (req.query.environment && ['Campus', 'Community'].includes(String(req.query.environment))) {
      conditions.push('r.environment = ?');
      params.push(String(req.query.environment));
    }

    if (req.query.search) {
      const term = `%${String(req.query.search).trim()}%`;
      conditions.push('(r.reference_code LIKE ? OR r.title LIKE ? OR r.category LIKE ? OR u.full_name LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const reports = await db.query(
      `SELECT r.*, u.full_name AS reporter_name, u.email AS reporter_email,
              a.full_name AS assignee_name
       FROM reports r
       JOIN users u ON u.id = r.reporter_id
       LEFT JOIN users a ON a.id = r.assigned_to
       ${whereClause}
       ORDER BY r.created_at DESC, r.id DESC`,
      params
    );

    return res.json({ reports });
  } catch (err) {
    return next(err);
  }
});

router.patch('/reports/:id', async (req, res, next) => {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'Invalid report ID.' });
    }

    const existingRows = await db.query(
      `SELECT r.*, u.phone AS reporter_phone
       FROM reports r
       JOIN users u ON u.id = r.reporter_id
       WHERE r.id = ?`,
      [reportId]
    );
    if (existingRows.length === 0) {
      return res.status(404).json({ error: 'Report not found.' });
    }
    const current = existingRows[0];

    const newStatus = req.body.status ? String(req.body.status).trim() : current.status;
    if (!ALLOWED_STATUSES.has(newStatus)) {
      return res.status(400).json({ error: 'Invalid status value.' });
    }

    const note = req.body.note !== undefined ? String(req.body.note).trim() : '';
    if (newStatus === 'Rejected' && !note) {
      return res.status(400).json({ error: 'A reason/note is required when rejecting a report.' });
    }

    let assignedTo = current.assigned_to;
    if (req.body.assigned_to !== undefined) {
      if (req.body.assigned_to === null || req.body.assigned_to === '') {
        assignedTo = null;
      } else {
        const assigneeId = Number(req.body.assigned_to);
        const assigneeRows = await db.query('SELECT id FROM users WHERE id = ?', [assigneeId]);
        if (assigneeRows.length === 0) {
          return res.status(400).json({ error: 'Assigned user does not exist.' });
        }
        assignedTo = assigneeId;
      }
    }

    await db.execute(
      `UPDATE reports
       SET status = ?, assigned_to = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [newStatus, assignedTo, reportId]
    );

    await db.execute(
      'INSERT INTO status_history (report_id, changed_by, old_status, new_status, note) VALUES (?, ?, ?, ?, ?)',
      [
        reportId,
        req.user.id,
        current.status,
        newStatus,
        note || (assignedTo !== current.assigned_to ? 'Assignment updated by administrator.' : 'Status updated by administrator.'),
      ]
    );

    const smsResult = await sendSmsNotification({
      to: current.reporter_phone,
      event: 'STATUS_UPDATED',
      referenceCode: current.reference_code,
      message: `CivicLink: Report ${current.reference_code} status is now "${newStatus}".`,
    });

    const updatedRows = await db.query(
      `SELECT r.*, u.full_name AS reporter_name, u.email AS reporter_email,
              a.full_name AS assignee_name
       FROM reports r
       JOIN users u ON u.id = r.reporter_id
       LEFT JOIN users a ON a.id = r.assigned_to
       WHERE r.id = ?`,
      [reportId]
    );

    const history = await db.query(
      `SELECT sh.*, u.full_name AS changed_by_name, u.role AS changed_by_role
       FROM status_history sh
       JOIN users u ON u.id = sh.changed_by
       WHERE sh.report_id = ?
       ORDER BY sh.changed_at ASC, sh.id ASC`,
      [reportId]
    );

    return res.json({
      report: updatedRows[0],
      history,
      sms: smsResult,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
