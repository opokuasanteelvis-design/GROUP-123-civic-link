const path = require('node:path');
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require(require.resolve('supertest', {
  paths: [path.resolve(__dirname, '../backend/node_modules')],
}));

// Configure isolated in-memory SQLite database for automated tests
process.env.NODE_ENV = 'test';
process.env.DB_DRIVER = 'sqlite';
process.env.SQLITE_PATH = ':memory:';
process.env.SMS_PROVIDER = 'mock';

const db = require('../backend/src/db');
const { seedDemoData } = require('../backend/src/seed');
const app = require('../backend/src/app');

describe('CivicLink API Automated Tests', () => {
  let reporter1Token = '';
  let reporter2Token = '';
  let adminToken = '';
  let adminUserId = null;
  let createdReportId = null;

  before(async () => {
    await db.initDb();
    await seedDemoData();

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@civiclink.edu',
      password: 'AdminPass123!',
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.token;
    adminUserId = adminLogin.body.user.id;

    const r1 = await request(app).post('/api/auth/register').send({
      full_name: 'Kofi Boateng',
      email: 'kofi.test@civiclink.edu',
      phone: '+233200000010',
      password: 'Password123!',
    });
    assert.equal(r1.status, 201);
    reporter1Token = r1.body.token;

    const r2 = await request(app).post('/api/auth/register').send({
      full_name: 'Esi Osei',
      email: 'esi.test@civiclink.edu',
      password: 'Password123!',
    });
    assert.equal(r2.status, 201);
    reporter2Token = r2.body.token;
  });

  after(async () => {
    await db.closeDb();
  });

  it('TC-10: rejects unauthenticated access to protected report endpoints', async () => {
    const res = await request(app).get('/api/reports/mine');
    assert.equal(res.status, 401);
  });

  it('TC-01 & TC-07: creates a report with valid fields, generates reference code, and triggers SMS sandbox', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${reporter1Token}`)
      .send({
        category: 'Water / Leaking Pipe',
        title: 'Leaking pipe outside Library',
        description: 'Water is pooling on the pavement near the main library entrance.',
        environment: 'Campus',
        location_text: 'Main Library Entrance',
      });

    assert.equal(res.status, 201);
    assert.match(res.body.report.reference_code, /^CL-\d{4}-[A-F0-9]{6}$/);
    assert.equal(res.body.report.status, 'Submitted');
    assert.equal(res.body.sms.delivered, true);
    assert.equal(res.body.sms.mode, 'mock');
    createdReportId = res.body.report.id;
  });

  it('TC-02: rejects report submission when title is blank', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${reporter1Token}`)
      .send({
        category: 'Road / Pothole',
        title: '   ',
        description: 'Large pothole near main gate.',
        environment: 'Community',
      });

    assert.equal(res.status, 400);
    assert.match(res.body.error, /Title is required/i);
  });

  it('TC-03: prevents another reporter from viewing a private report', async () => {
    const res = await request(app)
      .get(`/api/reports/${createdReportId}`)
      .set('Authorization', `Bearer ${reporter2Token}`);

    assert.equal(res.status, 403);
  });

  it('TC-04: prevents a reporter from calling admin status-update endpoint', async () => {
    const res = await request(app)
      .patch(`/api/admin/reports/${createdReportId}`)
      .set('Authorization', `Bearer ${reporter1Token}`)
      .send({ status: 'Resolved' });

    assert.equal(res.status, 403);
  });

  it('TC-05 & TC-06: allows admin to assign report, update status, and record status history', async () => {
    const res = await request(app)
      .patch(`/api/admin/reports/${createdReportId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'In Progress',
        assigned_to: adminUserId,
        note: 'Plumbing team dispatched.',
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.report.status, 'In Progress');
    assert.equal(res.body.report.assigned_to, adminUserId);
    assert.equal(res.body.history.length, 2);
    assert.equal(res.body.history[1].old_status, 'Submitted');
    assert.equal(res.body.history[1].new_status, 'In Progress');
  });

  it('TC-08: preserves saved report when HTTP SMS sandbox fails or is unreachable', async () => {
    const originalProvider = process.env.SMS_PROVIDER;
    const originalUrl = process.env.SMS_SANDBOX_URL;
    const config = require('../backend/src/config');
    config.sms.provider = 'http';
    config.sms.sandboxUrl = 'http://127.0.0.1:59999/unreachable';

    const res = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${reporter1Token}`)
      .send({
        category: 'Waste / Sanitation',
        title: 'Overflowing bin at Hostel B',
        description: 'Waste bin has not been cleared since yesterday.',
        environment: 'Campus',
      });

    config.sms.provider = originalProvider || 'mock';
    config.sms.sandboxUrl = originalUrl || '';

    assert.equal(res.status, 201);
    assert.ok(res.body.report.id);
    assert.equal(res.body.sms.delivered, false);
  });
});
