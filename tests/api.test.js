const path = require('node:path');
const http = require('node:http');
const request = require(require.resolve('supertest', {
  paths: [path.resolve(__dirname, '../backend/node_modules')],
}));

// Configure isolated in-memory SQLite database for automated Jest + Supertest runs
process.env.NODE_ENV = 'test';
process.env.DB_DRIVER = 'sqlite';
process.env.SQLITE_PATH = ':memory:';
process.env.SMS_PROVIDER = 'mock';

const db = require('../backend/src/db');
const { seedDemoData } = require('../backend/src/seed');
const app = require('../backend/src/app');

describe('CivicLink API Automated Tests (Jest + Supertest)', () => {
  let reporter1Token = '';
  let reporter2Token = '';
  let adminToken = '';
  let adminUserId = null;
  let createdReportId = null;

  beforeAll(async () => {
    await db.initDb();
    await seedDemoData();

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@civiclink.edu',
      password: 'AdminPass123!',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;
    adminUserId = adminLogin.body.user.id;

    const r1 = await request(app).post('/api/auth/register').send({
      full_name: 'Kofi Boateng',
      email: 'kofi.test@civiclink.edu',
      phone: '+233200000010',
      password: 'Password123!',
    });
    expect(r1.status).toBe(201);
    reporter1Token = r1.body.token;

    const r2 = await request(app).post('/api/auth/register').send({
      full_name: 'Esi Osei',
      email: 'esi.test@civiclink.edu',
      password: 'Password123!',
    });
    expect(r2.status).toBe(201);
    reporter2Token = r2.body.token;
  });

  afterAll(async () => {
    await db.closeDb();
  });

  test('AUTH-01: registers user with bcrypt hash, ignores client role escalation, and prevents duplicate emails', async () => {
    const email = 'auth.test@civiclink.edu';
    const rawPassword = 'SecurePassword123!';

    const regRes = await request(app).post('/api/auth/register').send({
      full_name: 'Yaw Mensah',
      email,
      phone: '+233200000099',
      password: rawPassword,
      role: 'admin',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.user.role).toBe('reporter');
    expect(regRes.body.user.phone).toBe('+233200000099');
    expect(regRes.body.token).toBeTruthy();

    const rows = await db.query('SELECT password_hash, role FROM users WHERE email = ?', [email]);
    expect(rows).toHaveLength(1);
    expect(rows[0].password_hash).not.toBe(rawPassword);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
    expect(rows[0].role).toBe('reporter');

    const dupRes = await request(app).post('/api/auth/register').send({
      full_name: 'Yaw Duplicate',
      email,
      password: rawPassword,
    });
    expect(dupRes.status).toBe(409);
  });

  test('AUTH-02: logs in valid reporter/admin, rejects wrong password, and enforces protected/admin routes', async () => {
    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'ama.mensah@civiclink.edu',
      password: 'WrongPassword!',
    });
    expect(badLogin.status).toBe(401);

    const meUnauth = await request(app).get('/api/auth/me');
    expect(meUnauth.status).toBe(401);

    const meReporter = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reporter1Token}`);
    expect(meReporter.status).toBe(200);
    expect(meReporter.body.user.role).toBe('reporter');

    const adminQueueAsReporter = await request(app)
      .get('/api/admin/reports')
      .set('Authorization', `Bearer ${reporter1Token}`);
    expect(adminQueueAsReporter.status).toBe(403);

    const adminQueueAsAdmin = await request(app)
      .get('/api/admin/reports')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminQueueAsAdmin.status).toBe(200);
  });

  test('AUTH-03: allows authenticated user to upload a profile photo and rejects invalid file types', async () => {
    const unauthRes = await request(app).post('/api/auth/profile-photo');
    expect(unauthRes.status).toBe(401);

    const invalidRes = await request(app)
      .post('/api/auth/profile-photo')
      .set('Authorization', `Bearer ${reporter1Token}`)
      .attach('photo', Buffer.from('not-an-image'), {
        filename: 'test.txt',
        contentType: 'text/plain',
      });
    expect(invalidRes.status).toBe(400);

    // 1x1 valid PNG bytes
    const pngBytes = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );

    const uploadRes = await request(app)
      .post('/api/auth/profile-photo')
      .set('Authorization', `Bearer ${reporter1Token}`)
      .attach('photo', pngBytes, {
        filename: 'avatar.png',
        contentType: 'image/png',
      });

    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.user.profile_photo).toMatch(/^\/uploads\/profiles\/user-\d+-\d+\.png$/);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reporter1Token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.profile_photo).toBe(uploadRes.body.user.profile_photo);
  });

  test('TC-10: rejects unauthenticated access to protected report endpoints', async () => {
    const res = await request(app).get('/api/reports/mine');
    expect(res.status).toBe(401);
  });

  test('TC-01 & TC-07: creates report, ignores spoofed reporter_id, generates reference code, and triggers simulated SMS', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${reporter1Token}`)
      .send({
        category: 'Water / Leaking Pipe',
        title: 'Leaking pipe outside Library',
        description: 'Water is pooling on the pavement near the main library entrance.',
        environment: 'Campus',
        location_text: 'Main Library Entrance',
        reporter_id: adminUserId,
      });

    expect(res.status).toBe(201);
    expect(res.body.report.reference_code).toMatch(/^CL-\d{4}-[A-F0-9]{6}$/);
    expect(res.body.report.status).toBe('Submitted');
    expect(res.body.report.reporter_id).not.toBe(adminUserId);
    expect(res.body.sms.delivered).toBe(true);
    expect(res.body.sms.simulated).toBe(true);
    expect(res.body.sms.mode).toBe('mock');
    createdReportId = res.body.report.id;
  });

  test('TC-02: rejects report submission when title is blank', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${reporter1Token}`)
      .send({
        category: 'Road / Pothole',
        title: '   ',
        description: 'Large pothole near main gate.',
        environment: 'Community',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Title is required/i);
  });

  test('TC-03: prevents another reporter from viewing a private report or its status history', async () => {
    const res = await request(app)
      .get(`/api/reports/${createdReportId}`)
      .set('Authorization', `Bearer ${reporter2Token}`);
    expect(res.status).toBe(403);

    const histRes = await request(app)
      .get(`/api/reports/${createdReportId}/history`)
      .set('Authorization', `Bearer ${reporter2Token}`);
    expect(histRes.status).toBe(403);

    const mineRes = await request(app)
      .get('/api/reports/mine?reference_code=CL-')
      .set('Authorization', `Bearer ${reporter1Token}`);
    expect(mineRes.status).toBe(200);
    expect(mineRes.body.reports.length).toBeGreaterThanOrEqual(1);
    expect(mineRes.body.reports[0].updated_at).toBeTruthy();
  });

  test('TC-04: prevents a reporter from calling admin status-update endpoint', async () => {
    const res = await request(app)
      .patch(`/api/admin/reports/${createdReportId}`)
      .set('Authorization', `Bearer ${reporter1Token}`)
      .send({ status: 'Resolved' });

    expect(res.status).toBe(403);
  });

  test('TC-05 & TC-06: allows admin to assign report, update status, and record status_history (and requires note on Reject)', async () => {
    const rejectWithoutNote = await request(app)
      .patch(`/api/admin/reports/${createdReportId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Rejected' });
    expect(rejectWithoutNote.status).toBe(400);

    const res = await request(app)
      .patch(`/api/admin/reports/${createdReportId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'In Progress',
        assigned_to: adminUserId,
        note: 'Plumbing team dispatched.',
      });

    expect(res.status).toBe(200);
    expect(res.body.report.status).toBe('In Progress');
    expect(res.body.report.assigned_to).toBe(adminUserId);
    expect(res.body.history).toHaveLength(2);
    expect(res.body.history[1].old_status).toBe('Submitted');
    expect(res.body.history[1].new_status).toBe('In Progress');
  });

  test("TC-07b: sends form-urlencoded request with apiKey header to Africa's Talking sandbox when configured", async () => {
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

      expect(res.status).toBe(201);
      expect(res.body.sms.delivered).toBe(true);
      expect(res.body.sms.simulated).toBe(false);
      expect(res.body.sms.mode).toBe('africastalking-sandbox');
      expect(capturedHeaders.apikey).toBe('test-at-sandbox-key');
      expect(capturedBody).toMatch(/username=sandbox/);
      expect(capturedBody).toMatch(/to=%2B233200000010/);
    } finally {
      Object.assign(config.sms, prev);
      await new Promise((resolve) => stubServer.close(resolve));
    }
  });

  test("TC-08: preserves saved report when Africa's Talking sandbox fails or is unreachable", async () => {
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

    expect(res.status).toBe(201);
    expect(res.body.report.id).toBeTruthy();
    expect(res.body.sms.delivered).toBe(false);
    expect(res.body.sms.simulated).toBe(false);
  });
});
