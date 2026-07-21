import { Router } from 'express';
import { db } from './db.js';

export const api = Router();

const today = () => new Date().toISOString().slice(0, 10);

// ---------- Mitglieder ----------
api.get('/members', (_req, res) => {
  res.json(db.prepare('SELECT * FROM members ORDER BY id').all());
});

// ---------- Dashboard ----------
api.get('/dashboard', (_req, res) => {
  const t = today();
  const todayEvents = db.prepare(
    `SELECT e.*, m.name AS member_name, m.color AS member_color, f.name AS feed_name, f.color AS feed_color
     FROM events e
     LEFT JOIN members m ON m.id = e.member_id
     LEFT JOIN calendar_feeds f ON f.id = e.feed_id
     WHERE e.date = ? ORDER BY e.start_time`
  ).all(t);
  const upcomingEvents = db.prepare(
    `SELECT e.*, m.name AS member_name, m.color AS member_color, f.name AS feed_name, f.color AS feed_color
     FROM events e
     LEFT JOIN members m ON m.id = e.member_id
     LEFT JOIN calendar_feeds f ON f.id = e.feed_id
     WHERE e.date > ? ORDER BY e.date, e.start_time LIMIT 5`
  ).all(t);
  const openTasks = db.prepare(
    `SELECT t.*, m.name AS assignee_name, m.color AS assignee_color FROM tasks t
     LEFT JOIN members m ON m.id = t.assignee_id
     WHERE t.status != 'done'
     ORDER BY CASE t.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, t.due_date LIMIT 6`
  ).all();
  const dueReminders = db.prepare(
    `SELECT * FROM reminders WHERE done = 0 AND due_date <= ? ORDER BY due_date, due_time LIMIT 6`
  ).all(t);
  const openItems = db.prepare(
    `SELECT COUNT(*) AS n FROM shopping_items WHERE done = 0`
  ).get() as { n: number };
  const openIdeas = db.prepare(`SELECT COUNT(*) AS n FROM ideas WHERE status = 'open'`).get() as { n: number };
  res.json({
    date: t,
    todayEvents,
    upcomingEvents,
    openTasks,
    dueReminders,
    stats: { openShoppingItems: openItems.n, openIdeas: openIdeas.n },
  });
});

// ---------- Kalender ----------
api.get('/events', (req, res) => {
  const { from, to } = req.query as { from?: string; to?: string };
  let sql = `SELECT e.*, m.name AS member_name, m.color AS member_color,
                    f.name AS feed_name, f.color AS feed_color
             FROM events e
             LEFT JOIN members m ON m.id = e.member_id
             LEFT JOIN calendar_feeds f ON f.id = e.feed_id`;
  const params: string[] = [];
  if (from && to) {
    sql += ' WHERE e.date BETWEEN ? AND ?';
    params.push(from, to);
  }
  sql += ' ORDER BY e.date, e.start_time';
  res.json(db.prepare(sql).all(...params));
});

api.post('/events', (req, res) => {
  const { title, date, start_time, end_time, location, member_id, notes } = req.body;
  if (!title || !date) return res.status(400).json({ error: 'title und date sind Pflichtfelder' });
  const info = db.prepare(
    'INSERT INTO events (title, date, start_time, end_time, location, member_id, notes) VALUES (?,?,?,?,?,?,?)'
  ).run(title, date, start_time ?? null, end_time ?? null, location ?? null, member_id ?? null, notes ?? null);
  res.status(201).json(db.prepare('SELECT * FROM events WHERE id = ?').get(info.lastInsertRowid));
});

api.put('/events/:id', (req, res) => {
  const cur = db.prepare('SELECT source FROM events WHERE id = ?').get(req.params.id) as { source?: string } | undefined;
  if (cur?.source === 'feed') {
    return res.status(409).json({ error: 'Termine aus abonnierten Kalendern werden im Quell-Kalender bearbeitet.' });
  }
  const { title, date, start_time, end_time, location, member_id, notes } = req.body;
  db.prepare(
    `UPDATE events SET title=?, date=?, start_time=?, end_time=?, location=?, member_id=?, notes=? WHERE id=?`
  ).run(title, date, start_time ?? null, end_time ?? null, location ?? null, member_id ?? null, notes ?? null, req.params.id);
  res.json(db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id));
});

api.delete('/events/:id', (req, res) => {
  const cur = db.prepare('SELECT source FROM events WHERE id = ?').get(req.params.id) as { source?: string } | undefined;
  if (cur?.source === 'feed') {
    return res.status(409).json({ error: 'Termine aus abonnierten Kalendern können hier nicht gelöscht werden.' });
  }
  db.prepare('DELETE FROM events WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// ---------- Aufgaben ----------
api.get('/tasks', (req, res) => {
  const { assignee, status, priority } = req.query as Record<string, string | undefined>;
  const where: string[] = [];
  const params: string[] = [];
  if (assignee) { where.push('t.assignee_id = ?'); params.push(assignee); }
  if (status) { where.push('t.status = ?'); params.push(status); }
  if (priority) { where.push('t.priority = ?'); params.push(priority); }
  const sql = `SELECT t.*, m.name AS assignee_name, m.color AS assignee_color FROM tasks t
               LEFT JOIN members m ON m.id = t.assignee_id
               ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY t.status = 'done', CASE t.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, t.due_date`;
  res.json(db.prepare(sql).all(...params));
});

api.post('/tasks', (req, res) => {
  const { title, status, priority, due_date, assignee_id, notes } = req.body;
  if (!title) return res.status(400).json({ error: 'title ist ein Pflichtfeld' });
  const info = db.prepare(
    'INSERT INTO tasks (title, status, priority, due_date, assignee_id, notes) VALUES (?,?,?,?,?,?)'
  ).run(title, status ?? 'open', priority ?? 'medium', due_date ?? null, assignee_id ?? null, notes ?? null);
  res.status(201).json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid));
});

api.put('/tasks/:id', (req, res) => {
  const cur = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!cur) return res.status(404).json({ error: 'Aufgabe nicht gefunden' });
  const next = { ...cur, ...req.body };
  db.prepare(
    'UPDATE tasks SET title=?, status=?, priority=?, due_date=?, assignee_id=?, notes=? WHERE id=?'
  ).run(next.title, next.status, next.priority, next.due_date ?? null, next.assignee_id ?? null, next.notes ?? null, req.params.id);
  res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id));
});

api.delete('/tasks/:id', (req, res) => {
  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// ---------- Einkaufslisten ----------
api.get('/shopping/lists', (_req, res) => {
  const lists = db.prepare('SELECT * FROM shopping_lists ORDER BY id').all() as Array<{ id: number }>;
  const items = db.prepare('SELECT * FROM shopping_items ORDER BY done, id').all() as Array<{ list_id: number }>;
  res.json(lists.map((l) => ({ ...l, items: items.filter((i) => i.list_id === l.id) })));
});

api.post('/shopping/lists', (req, res) => {
  if (!req.body.name) return res.status(400).json({ error: 'name ist ein Pflichtfeld' });
  const info = db.prepare('INSERT INTO shopping_lists (name) VALUES (?)').run(req.body.name);
  res.status(201).json({ id: info.lastInsertRowid, name: req.body.name, items: [] });
});

api.delete('/shopping/lists/:id', (req, res) => {
  db.prepare('DELETE FROM shopping_lists WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

api.post('/shopping/lists/:id/items', (req, res) => {
  const { name, quantity, unit } = req.body;
  if (!name) return res.status(400).json({ error: 'name ist ein Pflichtfeld' });
  const info = db.prepare(
    'INSERT INTO shopping_items (list_id, name, quantity, unit) VALUES (?,?,?,?)'
  ).run(req.params.id, name, quantity ?? null, unit ?? null);
  res.status(201).json(db.prepare('SELECT * FROM shopping_items WHERE id = ?').get(info.lastInsertRowid));
});

api.put('/shopping/items/:id', (req, res) => {
  const cur = db.prepare('SELECT * FROM shopping_items WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!cur) return res.status(404).json({ error: 'Eintrag nicht gefunden' });
  const next = { ...cur, ...req.body };
  db.prepare('UPDATE shopping_items SET name=?, quantity=?, unit=?, done=? WHERE id=?')
    .run(next.name, next.quantity ?? null, next.unit ?? null, next.done ? 1 : 0, req.params.id);
  res.json(db.prepare('SELECT * FROM shopping_items WHERE id = ?').get(req.params.id));
});

api.delete('/shopping/items/:id', (req, res) => {
  db.prepare('DELETE FROM shopping_items WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// ---------- Gerichtsvorschlaege ----------
api.get('/meals', (req, res) => {
  const { category } = req.query as { category?: string };
  const rows = category
    ? db.prepare('SELECT * FROM meal_suggestions WHERE category = ? ORDER BY time_minutes').all(category)
    : db.prepare('SELECT * FROM meal_suggestions ORDER BY time_minutes').all();
  res.json((rows as Array<{ ingredients: string }>).map((r) => ({ ...r, ingredients: JSON.parse(r.ingredients) })));
});

// Zutaten eines Gerichts auf eine Einkaufsliste uebernehmen
api.post('/meals/:id/to-list/:listId', (req, res) => {
  const meal = db.prepare('SELECT * FROM meal_suggestions WHERE id = ?').get(req.params.id) as { ingredients: string } | undefined;
  if (!meal) return res.status(404).json({ error: 'Gericht nicht gefunden' });
  const insert = db.prepare('INSERT INTO shopping_items (list_id, name) VALUES (?,?)');
  const ingredients: string[] = JSON.parse(meal.ingredients);
  const addAll = db.transaction(() => {
    for (const ing of ingredients) insert.run(req.params.listId, ing);
  });
  addAll();
  res.status(201).json({ added: ingredients.length });
});

// ---------- Dokumente ----------
api.get('/documents', (req, res) => {
  const { category } = req.query as { category?: string };
  const rows = category
    ? db.prepare('SELECT * FROM documents WHERE category = ? ORDER BY created_at DESC').all(category)
    : db.prepare('SELECT * FROM documents ORDER BY created_at DESC').all();
  res.json(rows);
});

api.post('/documents', (req, res) => {
  const { title, category, description, review_date, file_name } = req.body;
  if (!title || !category) return res.status(400).json({ error: 'title und category sind Pflichtfelder' });
  const info = db.prepare(
    'INSERT INTO documents (title, category, description, review_date, file_name) VALUES (?,?,?,?,?)'
  ).run(title, category, description ?? null, review_date ?? null, file_name ?? null);
  res.status(201).json(db.prepare('SELECT * FROM documents WHERE id = ?').get(info.lastInsertRowid));
});

api.put('/documents/:id', (req, res) => {
  const cur = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!cur) return res.status(404).json({ error: 'Dokument nicht gefunden' });
  const next = { ...cur, ...req.body };
  db.prepare('UPDATE documents SET title=?, category=?, description=?, review_date=?, file_name=? WHERE id=?')
    .run(next.title, next.category, next.description ?? null, next.review_date ?? null, next.file_name ?? null, req.params.id);
  res.json(db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id));
});

api.delete('/documents/:id', (req, res) => {
  db.prepare('DELETE FROM documents WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// ---------- Ideen & Abstimmung ----------
api.get('/ideas', (_req, res) => {
  const ideas = db.prepare('SELECT * FROM ideas ORDER BY created_at DESC').all() as Array<{ id: number }>;
  const votes = db.prepare(
    `SELECT v.*, m.name AS member_name, m.color AS member_color FROM idea_votes v
     JOIN members m ON m.id = v.member_id`
  ).all() as Array<{ idea_id: number }>;
  res.json(ideas.map((i) => ({ ...i, votes: votes.filter((v) => v.idea_id === i.id) })));
});

api.post('/ideas', (req, res) => {
  const { title, description } = req.body;
  if (!title) return res.status(400).json({ error: 'title ist ein Pflichtfeld' });
  const info = db.prepare('INSERT INTO ideas (title, description) VALUES (?,?)').run(title, description ?? null);
  res.status(201).json({ ...db.prepare('SELECT * FROM ideas WHERE id = ?').get(info.lastInsertRowid) as object, votes: [] });
});

api.put('/ideas/:id', (req, res) => {
  const cur = db.prepare('SELECT * FROM ideas WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!cur) return res.status(404).json({ error: 'Idee nicht gefunden' });
  const next = { ...cur, ...req.body };
  db.prepare('UPDATE ideas SET title=?, description=?, status=? WHERE id=?')
    .run(next.title, next.description ?? null, next.status, req.params.id);
  res.json(db.prepare('SELECT * FROM ideas WHERE id = ?').get(req.params.id));
});

api.delete('/ideas/:id', (req, res) => {
  db.prepare('DELETE FROM ideas WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

api.post('/ideas/:id/vote', (req, res) => {
  const { member_id, vote } = req.body;
  if (member_id == null || ![-1, 0, 1].includes(vote)) {
    return res.status(400).json({ error: 'member_id und vote (-1, 0, 1) sind Pflichtfelder' });
  }
  db.prepare(
    `INSERT INTO idea_votes (idea_id, member_id, vote) VALUES (?,?,?)
     ON CONFLICT (idea_id, member_id) DO UPDATE SET vote = excluded.vote`
  ).run(req.params.id, member_id, vote);
  res.status(201).json({ ok: true });
});

// ---------- Erinnerungen ----------
api.get('/reminders', (_req, res) => {
  res.json(db.prepare('SELECT * FROM reminders ORDER BY done, due_date, due_time').all());
});

api.post('/reminders', (req, res) => {
  const { title, due_date, due_time, recurrence, notes } = req.body;
  if (!title || !due_date) return res.status(400).json({ error: 'title und due_date sind Pflichtfelder' });
  const info = db.prepare(
    'INSERT INTO reminders (title, due_date, due_time, recurrence, notes) VALUES (?,?,?,?,?)'
  ).run(title, due_date, due_time ?? null, recurrence ?? 'none', notes ?? null);
  res.status(201).json(db.prepare('SELECT * FROM reminders WHERE id = ?').get(info.lastInsertRowid));
});

// Erledigen: wiederkehrende Reminder springen auf den naechsten Termin,
// einmalige werden als erledigt markiert.
api.post('/reminders/:id/complete', (req, res) => {
  const r = db.prepare('SELECT * FROM reminders WHERE id = ?').get(req.params.id) as
    | { due_date: string; recurrence: string }
    | undefined;
  if (!r) return res.status(404).json({ error: 'Erinnerung nicht gefunden' });
  if (r.recurrence === 'none') {
    db.prepare('UPDATE reminders SET done = 1 WHERE id = ?').run(req.params.id);
  } else {
    const d = new Date(r.due_date + 'T00:00:00');
    const now = new Date();
    do {
      if (r.recurrence === 'daily') d.setDate(d.getDate() + 1);
      if (r.recurrence === 'weekly') d.setDate(d.getDate() + 7);
      if (r.recurrence === 'monthly') d.setMonth(d.getMonth() + 1);
    } while (d.toISOString().slice(0, 10) <= now.toISOString().slice(0, 10) && r.recurrence !== 'none');
    db.prepare('UPDATE reminders SET due_date = ? WHERE id = ?').run(d.toISOString().slice(0, 10), req.params.id);
  }
  res.json(db.prepare('SELECT * FROM reminders WHERE id = ?').get(req.params.id));
});

api.delete('/reminders/:id', (req, res) => {
  db.prepare('DELETE FROM reminders WHERE id = ?').run(req.params.id);
  res.status(204).end();
});
