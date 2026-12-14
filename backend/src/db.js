const fs = require('fs');
const path = require('path');
const config = require('./config');

let mysqlPool = null;
let sqliteDb = null;

/**
 * Initialize the configured database driver (mysql or sqlite).
 */
async function initDb() {
  if (config.dbDriver === 'mysql') {
    if (mysqlPool) return;
    const mysql = require('mysql2/promise');
    mysqlPool = mysql.createPool({
      host: config.mysql.host,
      port: config.mysql.port,
      user: config.mysql.user,
      password: config.mysql.password,
      database: config.mysql.database,
      waitForConnections: true,
      connectionLimit: 10,
    });
    await mysqlPool.query('SELECT 1');
    return;
  }

  if (sqliteDb) return;
  const { DatabaseSync } = require('node:sqlite');
  if (config.sqlitePath !== ':memory:') {
    fs.mkdirSync(path.dirname(config.sqlitePath), { recursive: true });
  }
  sqliteDb = new DatabaseSync(config.sqlitePath);
  sqliteDb.exec('PRAGMA foreign_keys = ON;');
  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      phone TEXT,
      profile_photo TEXT,
      role TEXT NOT NULL DEFAULT 'reporter' CHECK (role IN ('reporter', 'admin')),
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_code TEXT NOT NULL UNIQUE,
      reporter_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      environment TEXT NOT NULL DEFAULT 'Campus' CHECK (environment IN ('Campus', 'Community')),
      location_text TEXT,
      latitude REAL,
      longitude REAL,
      photo_path TEXT,
      status TEXT NOT NULL DEFAULT 'Submitted' CHECK (
        status IN ('Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Rejected')
      ),
      assigned_to INTEGER,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE RESTRICT,
      FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER NOT NULL,
      changed_by INTEGER NOT NULL,
      old_status TEXT,
      new_status TEXT NOT NULL,
      note TEXT,
      changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
      FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE RESTRICT
    );
  `);

  // Safe migration for existing local SQLite databases
  const userCols = sqliteDb.prepare('PRAGMA table_info(users)').all();
  if (!userCols.some((c) => c.name === 'profile_photo')) {
    sqliteDb.exec('ALTER TABLE users ADD COLUMN profile_photo TEXT;');
  }
}

/**
 * Execute a SELECT query and return an array of row objects.
 */
async function query(sql, params = []) {
  await initDb();
  if (config.dbDriver === 'mysql') {
    const [rows] = await mysqlPool.execute(sql, params);
    return rows;
  }
  const stmt = sqliteDb.prepare(sql);
  return stmt.all(...params);
}

/**
 * Execute an INSERT, UPDATE, or DELETE statement and return { insertId, affectedRows }.
 */
async function execute(sql, params = []) {
  await initDb();
  if (config.dbDriver === 'mysql') {
    const [result] = await mysqlPool.execute(sql, params);
    return {
      insertId: result.insertId,
      affectedRows: result.affectedRows,
    };
  }
  const stmt = sqliteDb.prepare(sql);
  const info = stmt.run(...params);
  return {
    insertId: Number(info.lastInsertRowid),
    affectedRows: Number(info.changes),
  };
}

/**
 * Close active database connections (used in tests and graceful shutdown).
 */
async function closeDb() {
  if (mysqlPool) {
    await mysqlPool.end();
    mysqlPool = null;
  }
  if (sqliteDb) {
    sqliteDb.close();
    sqliteDb = null;
  }
}

module.exports = {
  initDb,
  query,
  execute,
  closeDb,
};
