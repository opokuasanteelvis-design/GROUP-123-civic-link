const path = require('path');
const fs = require('fs');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const db = require('../db');
const config = require('../config');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const PROFILE_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/profiles');
fs.mkdirSync(PROFILE_UPLOAD_DIR, { recursive: true });

const profileStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, PROFILE_UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `user-${req.user.id}-${Date.now()}${safeExt}`);
  },
});

const profileUpload = multer({
  storage: profileStorage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, WEBP, or GIF images are allowed.'));
    }
    return cb(null, true);
  },
});

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

router.post('/register', async (req, res, next) => {
  try {
    const fullName = String(req.body.full_name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const phone = req.body.phone ? String(req.body.phone).trim() : null;

    if (!fullName || fullName.length < 2) {
      return res.status(400).json({ error: 'Full name is required (at least 2 characters).' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const existing = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await db.execute(
      'INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)',
      [fullName, email, passwordHash, phone, 'reporter']
    );

    const user = {
      id: result.insertId,
      full_name: fullName,
      email,
      phone,
      profile_photo: null,
      role: 'reporter',
    };

    const token = signToken(user);
    return res.status(201).json({ token, user });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const rows = await db.query(
      'SELECT id, full_name, email, password_hash, phone, profile_photo, role FROM users WHERE email = ?',
      [email]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const found = rows[0];
    const valid = await bcrypt.compare(password, found.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = {
      id: found.id,
      full_name: found.full_name,
      email: found.email,
      phone: found.phone,
      profile_photo: found.profile_photo || null,
      role: found.role,
    };

    const token = signToken(user);
    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const rows = await db.query(
      'SELECT id, full_name, email, phone, profile_photo, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.post('/profile-photo', requireAuth, profileUpload.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select an image file to upload.' });
    }

    const photoPath = `/uploads/profiles/${req.file.filename}`;
    await db.execute('UPDATE users SET profile_photo = ? WHERE id = ?', [photoPath, req.user.id]);

    const rows = await db.query(
      'SELECT id, full_name, email, phone, profile_photo, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    return res.json({ user: rows[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
