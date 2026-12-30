// server.js — a simple REST API for "tasks", backed by SQLite.
//
// Run one instance:   PORT=4001 node --env-file=.env api/server.js
// Run a second one:   PORT=4002 node --env-file=.env api/server.js
// The control plane routes traffic across all running instances.

const express = require('express');
const cors = require('./cors');
const requireApiKey = require('./auth');
const db = require('./db');

const PORT = process.env.PORT || 4001;
const app = express();

// Tag every response with which instance handled it,
// so you can watch the control plane spread traffic around.
app.use((req, res, next) => {
  res.set('X-Served-By', `api-${PORT}`);
  next();
});

app.use(cors);

// The control plane pings this to know the instance is alive (no key needed)
app.get('/health', (req, res) => {
  res.json({ status: 'ok', instance: `api-${PORT}` });
});

// Everything under /tasks needs the API key, checked before the body is read
app.use('/tasks', requireApiKey);
app.use(express.json());

// ---- CRUD ----

// List all tasks
app.get('/tasks', (req, res) => {
  const tasks = db.prepare('SELECT * FROM tasks ORDER BY id').all();
  res.json(tasks);
});

// Get one task
app.get('/tasks/:id', (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!task) return res.status(404).json({ error: 'task not found' });
  res.json(task);
});

// Create a task:  POST /tasks  {"title": "study for 415"}
app.post('/tasks', (req, res) => {
  const { title } = req.body || {};
  if (!title) return res.status(400).json({ error: 'title is required' });
  const info = db.prepare('INSERT INTO tasks (title) VALUES (?)').run(title);
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(task);
});

// Update a task:  PUT /tasks/1  {"done": true}  or  {"title": "new title"}
app.put('/tasks/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'task not found' });

  const title = req.body.title !== undefined ? req.body.title : existing.title;
  const done = req.body.done !== undefined ? (req.body.done ? 1 : 0) : existing.done;

  db.prepare('UPDATE tasks SET title = ?, done = ? WHERE id = ?').run(title, done, req.params.id);
  res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id));
});

// Delete a task
app.delete('/tasks/:id', (req, res) => {
  const info = db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'task not found' });
  res.status(204).end();
});

app.listen(PORT, () => {
  console.log(`API instance api-${PORT} listening on http://localhost:${PORT}`);
});
