const config = require('./config');
const db = require('./db');
const { seedDemoData } = require('./seed');
const app = require('./app');

async function startServer() {
  try {
    await db.initDb();
    await seedDemoData();
    app.listen(config.port, () => {
      console.log(`CivicLink running at http://localhost:${config.port} (DB: ${config.dbDriver}, SMS: ${config.sms.provider})`);
    });
  } catch (err) {
    console.error('Failed to start CivicLink server:', err);
    process.exit(1);
  }
}

startServer();
