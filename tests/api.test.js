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

  it('AUTH-01: registers user with hashed password, ignores client role escalation, and prevents duplicate emails', async () => {
    const email = 'auth.test@civiclink.edu';
    const rawPassword = 'SecurePassword123!';

    const regRes = await request(app).post('/api/auth/register').send({
      full_name: 'Yaw Mensah',
      email,
      phone: '+233200000099',
      password: rawPassword,
      role: 'admin', // Must be ignored by server
    });

    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.user.role, 'reporter');
    assert.equal(regRes.body.user.phone, '+233200000099');
    assert.ok(regRes.body.token);

    // Verify password is stored as a bcrypt hash, never plaintext
    const rows = await db.query('SELECT password_hash, role FROM users WHERE email = ?', [email]);
    assert.equal(rows.length, 1);
    assert.notEqual(rows[0].password_hash, rawPassword);
    assert.match(rows[0].password_hash, /^\$2[aby]\$/);
    assert.equal(rows[0].role, 'reporter');

    // Duplicate email must be rejected
    const dupRes = await request(app).post('/api/auth/register').send({
      full_name: 'Yaw Duplicate',
      email,
      password: rawPassword,
    });
    assert.equal(dupRes.status, 409);
  });

  it('AUTH-02: logs in valid reporter/admin, rejects wrong password, and enforces protected/admin routes', async () => {
    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'ama.mensah@civiclink.edu',
      password: 'WrongPassword!',
    });
    assert.equal(badLogin.status, 401);

    const meUnauth = await request(app).get('/api/auth/me');
    assert.equal(meUnauth.status, 401);

    const meReporter = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reporter1Token}`);
    assert.equal(meReporter.status, 200);
    assert.equal(meReporter.body.user.role, 'reporter');

    const adminQueueAsReporter = await request(app)
      .get('/api/admin/reports')
      .set('Authorization', `Bearer ${reporter1Token}`);
    assert.equal(adminQueueAsReporter.status, 403);

    const adminQueueAsAdmin = await request(app)
      .get('/api/admin/reports')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminQueueAsAdmin.status, 200);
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
        reporter_id: adminUserId, // Attempt to spoof another user; must be ignored
      });

    assert.equal(res.status, 201);
    assert.match(res.body.report.reference_code, /^CL-\d{4}-[A-F0-9]{6}$/);
    assert.equal(res.body.report.status, 'Submitted');
    assert.notEqual(res.body.report.reporter_id, adminUserId);
    assert.equal(res.body.sms.delivered, true);
    assert.equal(res.body.sms.simulated, true);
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

  it('TC-03: prevents another reporter from viewing a private report or its status history', async () => {
    const res = await request(app)
      .get(`/api/reports/${createdReportId}`)
      .set('Authorization', `Bearer ${reporter2Token}`);
    assert.equal(res.status, 403);

    const histRes = await request(app)
      .get(`/api/reports/${createdReportId}/history`)
      .set('Authorization', `Bearer ${reporter2Token}`);
    assert.equal(histRes.status, 403);

    const mineRes = await request(app)
      .get('/api/reports/mine?reference_code=CL-')
      .set('Authorization', `Bearer ${reporter1Token}`);
    assert.equal(mineRes.status, 200);
    assert.ok(mineRes.body.reports.length >= 1);
    assert.ok(mineRes.body.reports[0].updated_at);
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

  it("TC-07b: sends form-urlencoded request with apiKey header to Africa's Talking sandbox when configured", async () => {
    const http = require('node:http');
    let capturedHeaders = null;
    let capturedBody = '';

    const stubServer = http.createServer((req, res) => {
      capturedHeaders = req.headers;
      req.on('data', (chunk) => {
        capturedBody += chunk.toString();
      });
      req.on('end', () => {
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            SMSMessageData: {
              Message: 'Sent to 1/1 Total Cost: NGN 0.00',
              Recipients: [{ statusCode: 101, number: '+233200000010', status: 'Success' }],
            },
          })
        );
      });
    });

    await new Promise((resolve) => stubServer.listen(0, '127.0.0.1', resolve));
    const { port } = stubServer.address();

    const config = require('../backend/src/config');
    const prev = { ...config.sms };
    config.sms.provider = 'africastalking';
    config.sms.atUsername = 'sandbox';
    config.sms.atApiKey = 'test-at-sandbox-key';
    config.sms.atSandboxUrl = `http://127.0.0.1:${port}/version1/messaging`;

    try {
      const res = await request(app)
        .post('/api/reports')
        .set('Authorization', `Bearer ${reporter1Token}`)
        .send({
          category: 'Streetlight / Lighting',
          title: 'Broken lamp at Gate 2',
          description: 'Lamp post near Gate 2 is completely out.',
          environment: 'Campus',
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.sms.delivered, true);
      assert.equal(res.body.sms.simulated, false);
      assert.equal(res.body.sms.mode, 'africastalking-sandbox');
      assert.equal(capturedHeaders.apikey, 'test-at-sandbox-key');
      assert.match(capturedBody, /username=sandbox/);
      assert.match(capturedBody, /to=%2B233200000010/);
    } finally {
      Object.assign(config.sms, prev);
      await new Promise((resolve) => stubServer.close(resolve));
    }
  });

  it("TC-08: preserves saved report when Africa's Talking sandbox fails or is unreachable", async () => {
    const config = require('../backend/src/config');
    const prev = { ...config.sms };
    config.sms.provider = 'africastalking';
    config.sms.atUsername = 'sandbox';
    config.sms.atApiKey = 'test-at-sandbox-key';
    config.sms.atSandboxUrl = 'http://127.0.0.1:59999/unreachable';

    const res = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${reporter1Token}`)
      .send({
        category: 'Waste / Sanitation',
        title: 'Overflowing bin at Hostel B',
        description: 'Waste bin has not been cleared since yesterday.',
        environment: 'Campus',
      });

    Object.assign(config.sms, prev);

    assert.equal(res.status, 201);
    assert.ok(res.body.report.id);
    assert.equal(res.body.sms.delivered, false);
    assert.equal(res.body.sms.simulated, false);
  });
});
