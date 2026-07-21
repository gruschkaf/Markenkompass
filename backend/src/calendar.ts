import { Router } from 'express';
import ical from 'node-ical';
import { db } from './db.js';

export const calendar = Router();

// ---------------------------------------------------------------------------
// iCal-Export: liefert alle lokal angelegten Termine als abonnierbaren Feed.
// Externe Kalender-Apps (Google, Apple, Outlook) koennen diese URL abonnieren.
// ---------------------------------------------------------------------------

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function nextDay(date: string): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}

function escapeICS(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

// Zeilen laenger als 74 Oktette gemaess RFC 5545 umbrechen.
function foldLine(line: string): string {
  if (line.length <= 74) return line;
  const parts: string[] = [];
  let rest = line;
  parts.push(rest.slice(0, 74));
  rest = rest.slice(74);
  while (rest.length > 73) {
    parts.push(' ' + rest.slice(0, 73));
    rest = rest.slice(73);
  }
  parts.push(' ' + rest);
  return parts.join('\r\n');
}

interface EventRow {
  id: number;
  title: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  notes: string | null;
  member_name: string | null;
}

function buildICS(events: EventRow[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Family Life OS//Familienkalender//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Family Life OS',
  ];
  for (const e of events) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:familylifeos-${e.id}@family-life-os`);
    lines.push(`DTSTAMP:${stamp}`);
    if (e.start_time) {
      const day = e.date.replace(/-/g, '');
      lines.push(`DTSTART:${day}T${e.start_time.replace(':', '')}00`);
      const endTime = e.end_time ?? e.start_time;
      lines.push(`DTEND:${day}T${endTime.replace(':', '')}00`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${e.date.replace(/-/g, '')}`);
      lines.push(`DTEND;VALUE=DATE:${nextDay(e.date)}`);
    }
    lines.push(`SUMMARY:${escapeICS(e.title)}`);
    if (e.location) lines.push(`LOCATION:${escapeICS(e.location)}`);
    const descParts = [e.notes, e.member_name ? `Verantwortlich: ${e.member_name}` : ''].filter(Boolean);
    if (descParts.length) lines.push(`DESCRIPTION:${escapeICS(descParts.join('\n'))}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

calendar.get('/export.ics', (_req, res) => {
  const events = db.prepare(
    `SELECT e.id, e.title, e.date, e.start_time, e.end_time, e.location, e.notes, m.name AS member_name
     FROM events e LEFT JOIN members m ON m.id = e.member_id
     WHERE e.source = 'local' ORDER BY e.date, e.start_time`
  ).all() as EventRow[];
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline; filename="family-life-os.ics"');
  res.send(buildICS(events));
});

// ---------------------------------------------------------------------------
// iCal-Import & Feed-Abonnements: externe Kalender in die App holen.
// ---------------------------------------------------------------------------

interface ParsedEvent {
  uid: string | null;
  title: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  notes: string | null;
}

function localDate(d: Date, allDay: boolean): { date: string; time: string | null } {
  if (allDay) {
    return { date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, time: null };
  }
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

// Wandelt einen geparsten .ics-String in flache Termine um.
// Wiederkehrende Termine (RRULE) werden fuer die naechsten 120 Tage aufgeloest.
function extractEvents(icsText: string): ParsedEvent[] {
  const parsed = ical.sync.parseICS(icsText);
  const out: ParsedEvent[] = [];
  const now = new Date();
  const horizon = new Date(now.getTime() + 120 * 86400000);
  const windowStart = new Date(now.getTime() - 1 * 86400000);

  for (const key of Object.keys(parsed)) {
    const ev = parsed[key] as any;
    if (!ev || ev.type !== 'VEVENT' || !ev.start) continue;
    const allDay = ev.datetype === 'date';
    const durationMs = ev.end ? new Date(ev.end).getTime() - new Date(ev.start).getTime() : 0;

    const makeEvent = (start: Date): ParsedEvent => {
      const s = localDate(start, allDay);
      const endDate = new Date(start.getTime() + durationMs);
      const e = localDate(endDate, allDay);
      return {
        uid: ev.uid ?? null,
        title: (ev.summary ?? 'Termin').toString().trim() || 'Termin',
        date: s.date,
        start_time: s.time,
        end_time: allDay ? null : e.time,
        location: ev.location ? ev.location.toString().trim() : null,
        notes: ev.description ? ev.description.toString().trim() : null,
      };
    };

    if (ev.rrule) {
      try {
        const occurrences: Date[] = ev.rrule.between(windowStart, horizon, true);
        const exdates = ev.exdate ? Object.values(ev.exdate).map((d: any) => new Date(d).getTime()) : [];
        for (const occ of occurrences.slice(0, 60)) {
          if (exdates.includes(occ.getTime())) continue;
          const e = makeEvent(occ);
          e.uid = ev.uid ? `${ev.uid}-${occ.toISOString().slice(0, 10)}` : null;
          out.push(e);
        }
      } catch {
        out.push(makeEvent(new Date(ev.start)));
      }
    } else {
      out.push(makeEvent(new Date(ev.start)));
    }
  }
  return out;
}

async function fetchICS(url: string): Promise<string> {
  const normalized = url.replace(/^webcal:\/\//i, 'https://');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(normalized, { signal: controller.signal, headers: { Accept: 'text/calendar' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timeout);
  }
}

// Ersetzt alle Termine eines Feeds durch die frisch geladenen.
function replaceFeedEvents(feedId: number, events: ParsedEvent[]): number {
  const tx = db.transaction((rows: ParsedEvent[]) => {
    db.prepare('DELETE FROM events WHERE feed_id = ?').run(feedId);
    const insert = db.prepare(
      `INSERT INTO events (title, date, start_time, end_time, location, notes, source, feed_id, external_uid)
       VALUES (?,?,?,?,?,?, 'feed', ?, ?)`
    );
    for (const e of rows) {
      insert.run(e.title, e.date, e.start_time, e.end_time, e.location, e.notes, feedId, e.uid);
    }
  });
  tx(events);
  return events.length;
}

calendar.get('/feeds', (_req, res) => {
  const feeds = db.prepare('SELECT * FROM calendar_feeds ORDER BY id').all() as Array<{ id: number }>;
  const counts = db.prepare(
    `SELECT feed_id, COUNT(*) AS n FROM events WHERE source = 'feed' GROUP BY feed_id`
  ).all() as Array<{ feed_id: number; n: number }>;
  res.json(feeds.map((f) => ({ ...f, event_count: counts.find((c) => c.feed_id === f.id)?.n ?? 0 })));
});

calendar.post('/feeds', async (req, res) => {
  const { name, url, color } = req.body ?? {};
  if (!name || !url) return res.status(400).json({ error: 'name und url sind Pflichtfelder' });
  const info = db.prepare('INSERT INTO calendar_feeds (name, url, color) VALUES (?,?,?)')
    .run(name, url, color || '#5B6FA8');
  const feedId = Number(info.lastInsertRowid);
  try {
    const text = await fetchICS(url);
    const count = replaceFeedEvents(feedId, extractEvents(text));
    db.prepare(`UPDATE calendar_feeds SET last_synced = datetime('now'), last_status = ? WHERE id = ?`)
      .run(`OK – ${count} Termine`, feedId);
    res.status(201).json({ id: feedId, event_count: count });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unbekannter Fehler';
    db.prepare(`UPDATE calendar_feeds SET last_status = ? WHERE id = ?`).run(`Fehler: ${msg}`, feedId);
    res.status(201).json({ id: feedId, event_count: 0, warning: `Feed angelegt, aber Sync fehlgeschlagen: ${msg}` });
  }
});

calendar.post('/feeds/:id/sync', async (req, res) => {
  const feed = db.prepare('SELECT * FROM calendar_feeds WHERE id = ?').get(req.params.id) as { url: string } | undefined;
  if (!feed) return res.status(404).json({ error: 'Feed nicht gefunden' });
  try {
    const text = await fetchICS(feed.url);
    const count = replaceFeedEvents(Number(req.params.id), extractEvents(text));
    db.prepare(`UPDATE calendar_feeds SET last_synced = datetime('now'), last_status = ? WHERE id = ?`)
      .run(`OK – ${count} Termine`, req.params.id);
    res.json({ event_count: count });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unbekannter Fehler';
    db.prepare(`UPDATE calendar_feeds SET last_status = ? WHERE id = ?`).run(`Fehler: ${msg}`, req.params.id);
    res.status(502).json({ error: `Sync fehlgeschlagen: ${msg}` });
  }
});

calendar.delete('/feeds/:id', (req, res) => {
  db.prepare('DELETE FROM events WHERE feed_id = ?').run(req.params.id);
  db.prepare('DELETE FROM calendar_feeds WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// Einmaliger Import aus eingefuegtem .ics-Text (ohne dauerhaftes Abonnement).
// Die Termine werden als normale lokale Termine uebernommen.
calendar.post('/import', (req, res) => {
  const text: string = req.body?.ics ?? '';
  if (!text.trim()) return res.status(400).json({ error: 'ics (Text im iCal-Format) ist ein Pflichtfeld' });
  let events: ParsedEvent[];
  try {
    events = extractEvents(text);
  } catch (err) {
    return res.status(400).json({ error: `Konnte den iCal-Text nicht lesen: ${err instanceof Error ? err.message : ''}` });
  }
  const insert = db.prepare(
    `INSERT INTO events (title, date, start_time, end_time, location, notes, source)
     VALUES (?,?,?,?,?,?, 'local')`
  );
  const tx = db.transaction((rows: ParsedEvent[]) => {
    for (const e of rows) insert.run(e.title, e.date, e.start_time, e.end_time, e.location, e.notes);
  });
  tx(events);
  res.status(201).json({ imported: events.length });
});
