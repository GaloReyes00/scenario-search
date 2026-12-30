// db.js — opens (or creates) the SQLite database file and makes sure the table exists.
// Both API instances share this same file — one database, many API servers.

const Database = require('better-sqlite3');
const path = require('path');

// The database is just a single file: simple-stack/data.db
const db = new Database(path.join(__dirname, '..', 'data.db'));

// WAL mode lets two API instances read/write the same file safely
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    title      TEXT    NOT NULL,
    done       INTEGER NOT NULL DEFAULT 0,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
  )
`);

module.exports = db;
