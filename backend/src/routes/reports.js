const path = require('path');
const fs = require('fs');
const express = require('express');
const multer = require('multer');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { generateReferenceCode } = require('../utils/referenceCode');
const { sendSmsNotification } = require('../services/smsService');

const router = express.Router();

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, WEBP, or GIF images are allowed.'));
    }
    return cb(null, true);
  },
});

const ALLOWED_ENVIRONMENTS = new Set(['Campus', 'Community']);

async function getAccessibleReport(reportId, user) {
  const rows = await db.query(
    `SELECT r.*, u.full_name AS reporter_name, u.email AS reporter_email,
            a.full_name AS assignee_name
     FROM reports r
     JOIN users u ON u.id = r.reporter_id
     LEFT JOIN users a ON a.id = r.assigned_to
     WHERE r.id = ?`,
    [reportId]
  );
  if (rows.length === 0) return { status: 404, error: 'Report not found.' };
  const report = rows[0];
  if (user.role !== 'admin' && report.reporter_id !== user.id) {
    return { status: 403, error: 'You are not authorized to view this report.' };
  }
  return { report };
}

router.post('/', requireAuth, upload.single('photo'), async (req, res, next) => {
  try {
    const category = String(req.body.category || '').trim();
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const environment = String(req.body.environment || 'Campus').trim();
    const locationText = req.body.location_text ? String(req.body.location_text).trim() : null;
    const latitude = req.body.latitude ? Number(req.body.latitude) : null;
    const longitude = req.body.longitude ? Number(req.body.longitude) : null;

    if (!category) {
      return res.status(400).json({ error: 'Category is required.' });
    }
    if (!title || title.length < 3) {
      return res.status(400).json({ error: 'Title is required (at least 3 characters).' });
    }
    if (!description || description.length < 5) {
      return res.status(400).json({ error: 'Description is required (at least 5 characters).' });
    }
    if (!ALLOWED_ENVIRONMENTS.has(environment)) {
      return res.status(400).json({ error: 'Environment must be Campus or Community.' });
    }

    const photoPath = req.file ? `/uploads/${req.file.filename}` : null;
    const referenceCode = generateReferenceCode();

    const insertRes = await db.execute(
      `INSERT INTO reports (
        reference_code, reporter_id, category, title, description,
        environment, location_text, latitude, longitude, photo_path, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        referenceCode,
        req.user.id,
        category,
        title,
        description,
        environment,
        locationText,
        Number.isFinite(latitude) ? latitude : null,
        Number.isFinite(longitude) ? longitude : null,
        photoPath,
        'Submitted',
      ]
    );

    await db.execute(
      'INSERT INTO status_history (report_id, changed_by, old_status, new_status, note) VALUES (?, ?, ?, ?, ?)',
      [insertRes.insertId, req.user.id, null, 'Submitted', 'Report submitted by reporter.']
    );

    const reporterRows = await db.query('SELECT phone FROM users WHERE id = ?', [req.user.id]);
    const reporterPhone = reporterRows[0]?.phone || null;

    const smsResult = await sendSmsNotification({
      to: reporterPhone,
      event: 'REPORT_SUBMITTED',
      referenceCode,
      message: `CivicLink: Your report "${title}" (${referenceCode}) has been received.`,
    });

    const createdRows = await db.query('SELECT * FROM reports WHERE id = ?', [insertRes.insertId]);
    return res.status(201).json({
      report: createdRows[0],
      sms: smsResult,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const conditions = ['r.reporter_id = ?'];
    const params = [req.user.id];

    if (req.query.reference_code) {
      conditions.push('r.reference_code LIKE ?');
      params.push(`%${String(req.query.reference_code).trim()}%`);
    }

    const reports = await db.query(
      `SELECT r.*, a.full_name AS assignee_name
       FROM reports r
       LEFT JOIN users a ON a.id = r.assigned_to
       WHERE ${conditions.join(' AND ')}
       ORDER BY r.updated_at DESC, r.id DESC`,
      params
    );
    return res.json({ reports });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'Invalid report ID.' });
    }
    const result = await getAccessibleReport(reportId, req.user);
    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json({ report: result.report });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/history', requireAuth, async (req, res, next) => {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'Invalid report ID.' });
    }
    const result = await getAccessibleReport(reportId, req.user);
    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }

    const history = await db.query(
      `SELECT sh.*, u.full_name AS changed_by_name, u.role AS changed_by_role
       FROM status_history sh
       JOIN users u ON u.id = sh.changed_by
       WHERE sh.report_id = ?
       ORDER BY sh.changed_at ASC, sh.id ASC`,
      [reportId]
    );
    return res.json({ history });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
