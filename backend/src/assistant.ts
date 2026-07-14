import { Router } from 'express';
import { db } from './db.js';

export const assistant = Router();

const today = () => new Date().toISOString().slice(0, 10);

const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

function formatDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`;
}

// Sammelt den Familien-Kontext, den der Assistent sehen darf:
// Termine, Aufgaben, Erinnerungen, Einkaufslisten, Dokument-Metadaten, offene Ideen.
function buildContext() {
  const t = today();
  const in14 = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  return {
    heute: t,
    termine: db.prepare(
      `SELECT e.title, e.date, e.start_time, e.location, m.name AS verantwortlich FROM events e
       LEFT JOIN members m ON m.id = e.member_id
       WHERE e.date BETWEEN ? AND ? ORDER BY e.date, e.start_time`
    ).all(t, in14),
    offene_aufgaben: db.prepare(
      `SELECT t.title, t.priority, t.due_date, m.name AS zustaendig FROM tasks t
       LEFT JOIN members m ON m.id = t.assignee_id
       WHERE t.status != 'done' ORDER BY t.due_date`
    ).all(),
    faellige_erinnerungen: db.prepare(
      `SELECT title, due_date, due_time, recurrence FROM reminders
       WHERE done = 0 AND due_date <= ? ORDER BY due_date`
    ).all(in14),
    einkaufslisten: db.prepare(
      `SELECT l.name AS liste, COUNT(i.id) AS offene_eintraege FROM shopping_lists l
       LEFT JOIN shopping_items i ON i.list_id = l.id AND i.done = 0
       GROUP BY l.id`
    ).all(),
    dokumente_zur_pruefung: db.prepare(
      `SELECT title, category, review_date FROM documents
       WHERE review_date IS NOT NULL AND review_date <= ? ORDER BY review_date`
    ).all(in14),
    offene_ideen: db.prepare(
      `SELECT i.title,
              SUM(CASE WHEN v.vote = 1 THEN 1 ELSE 0 END) AS dafuer,
              SUM(CASE WHEN v.vote = -1 THEN 1 ELSE 0 END) AS dagegen
       FROM ideas i LEFT JOIN idea_votes v ON v.idea_id = i.id
       WHERE i.status = 'open' GROUP BY i.id`
    ).all(),
  };
}

type Ctx = ReturnType<typeof buildContext>;

function briefing(ctx: Ctx): string {
  const lines: string[] = [];
  const todayEvents = (ctx.termine as Array<{ title: string; date: string; start_time: string | null; location: string | null; verantwortlich: string | null }>)
    .filter((e) => e.date === ctx.heute);
  lines.push(`**Überblick für ${formatDate(ctx.heute)}**`);
  if (todayEvents.length) {
    lines.push('', 'Termine heute:');
    for (const e of todayEvents) {
      lines.push(`- ${e.start_time ?? ''} ${e.title}${e.location ? ` (${e.location})` : ''}${e.verantwortlich ? ` – ${e.verantwortlich}` : ''}`.trim());
    }
  } else {
    lines.push('', 'Heute stehen keine Termine im Kalender.');
  }
  const due = ctx.faellige_erinnerungen as Array<{ title: string; due_date: string }>;
  const dueToday = due.filter((r) => r.due_date <= ctx.heute);
  if (dueToday.length) {
    lines.push('', 'Fällige Erinnerungen:');
    for (const r of dueToday) lines.push(`- ${r.title}`);
  }
  const tasks = ctx.offene_aufgaben as Array<{ title: string; priority: string; due_date: string | null; zustaendig: string | null }>;
  const urgent = tasks.filter((t) => t.priority === 'high' || (t.due_date && t.due_date <= ctx.heute));
  if (urgent.length) {
    lines.push('', 'Dringende Aufgaben:');
    for (const t of urgent.slice(0, 5)) lines.push(`- ${t.title}${t.zustaendig ? ` (${t.zustaendig})` : ''}${t.due_date ? `, fällig ${formatDate(t.due_date)}` : ''}`);
  }
  if (urgent.length || dueToday.length) {
    const next = urgent[0] ?? null;
    lines.push('', `Mein Vorschlag für den nächsten Schritt: ${next ? `"${next.title}" zuerst angehen` : 'die fälligen Erinnerungen kurz abarbeiten'} – entscheidet aber selbst, was für euch heute am besten passt.`);
  }
  return lines.join('\n');
}

// Einfacher regelbasierter Modus: erkennt Stichworte und antwortet
// aus dem echten Familien-Kontext. Kein externer Dienst nötig.
function ruleBasedReply(message: string, ctx: Ctx): string {
  const q = message.toLowerCase();

  if (/(essen|kochen|gericht|abendessen|mittagessen|rezept)/.test(q)) {
    const meals = db.prepare('SELECT name, category, time_minutes FROM meal_suggestions ORDER BY RANDOM() LIMIT 3').all() as Array<{ name: string; category: string; time_minutes: number }>;
    return [
      'Hier sind drei Vorschläge für euch (2 Erwachsene, 2 Kinder):',
      ...meals.map((m) => `- **${m.name}** (${m.category.replace('_', ' ')}, ca. ${m.time_minutes} Min.)`),
      '',
      'Im Bereich Shopping könnt ihr die Zutaten mit einem Klick auf die Einkaufsliste übernehmen. Sucht euch einfach aus, worauf ihr Lust habt.',
    ].join('\n');
  }

  if (/(einkauf|shopping|liste|besorgen)/.test(q)) {
    const lists = ctx.einkaufslisten as Array<{ liste: string; offene_eintraege: number }>;
    return [
      'Stand der Einkaufslisten:',
      ...lists.map((l) => `- **${l.liste}**: ${l.offene_eintraege} offene Einträge`),
      '',
      'Wenn ihr heute ohnehin unterwegs seid, könntet ihr den Einkauf mit einem Termin verbinden – nur ein Gedanke.',
    ].join('\n');
  }

  if (/(aufgabe|task|to.?do|erledigen)/.test(q)) {
    const tasks = ctx.offene_aufgaben as Array<{ title: string; priority: string; due_date: string | null; zustaendig: string | null }>;
    if (!tasks.length) return 'Aktuell sind alle Aufgaben erledigt – gut gemacht!';
    return [
      `Es gibt ${tasks.length} offene Aufgaben:`,
      ...tasks.slice(0, 8).map((t) => `- ${t.title}${t.zustaendig ? ` (${t.zustaendig})` : ''}${t.due_date ? `, fällig ${formatDate(t.due_date)}` : ''} [${t.priority}]`),
      '',
      'Vorschlag: die Aufgaben mit hoher Priorität zuerst – aber ihr kennt euren Tag am besten.',
    ].join('\n');
  }

  if (/(termin|kalender|woche|wochenende|morgen|heute)/.test(q)) {
    if (/morgen/.test(q)) {
      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const evts = (ctx.termine as Array<{ title: string; date: string; start_time: string | null; location: string | null }>).filter((e) => e.date === tomorrow);
      if (!evts.length) return `Für morgen (${formatDate(tomorrow)}) ist nichts im Kalender eingetragen.`;
      return [`Termine morgen (${formatDate(tomorrow)}):`, ...evts.map((e) => `- ${e.start_time ?? ''} ${e.title}${e.location ? ` (${e.location})` : ''}`.trim())].join('\n');
    }
    return briefing(ctx);
  }

  if (/(erinner|reminder|muell|müll)/.test(q)) {
    const due = ctx.faellige_erinnerungen as Array<{ title: string; due_date: string; recurrence: string }>;
    if (!due.length) return 'In den nächsten zwei Wochen sind keine Erinnerungen fällig.';
    return [
      'Anstehende Erinnerungen:',
      ...due.map((r) => `- ${r.title} (${formatDate(r.due_date)}${r.recurrence !== 'none' ? ', wiederkehrend' : ''})`),
    ].join('\n');
  }

  if (/(dokument|unterlage|vertrag|police)/.test(q)) {
    const docs = ctx.dokumente_zur_pruefung as Array<{ title: string; category: string; review_date: string }>;
    if (!docs.length) return 'Aktuell steht keine Dokumentenprüfung an.';
    return [
      'Diese Dokumente haben ein anstehendes Prüfdatum:',
      ...docs.map((d) => `- ${d.title} (${d.category}) – bis ${formatDate(d.review_date)}`),
    ].join('\n');
  }

  if (/(idee|abstimmung|voting|entscheid)/.test(q)) {
    const ideas = ctx.offene_ideen as Array<{ title: string; dafuer: number; dagegen: number }>;
    if (!ideas.length) return 'Es gibt gerade keine offenen Ideen zum Abstimmen.';
    return [
      'Offene Ideen und Stimmungsbild:',
      ...ideas.map((i) => `- ${i.title}: ${i.dafuer ?? 0}x dafür, ${i.dagegen ?? 0}x dagegen`),
      '',
      'Das ist nur das aktuelle Stimmungsbild – die Entscheidung liegt bei euch als Familie.',
    ].join('\n');
  }

  if (/(hallo|hi|hey|guten (morgen|tag|abend))/.test(q)) {
    return 'Hallo! Ich bin euer Familienassistent. Fragt mich z.B. "Was steht heute an?", "Welche Aufgaben sind offen?" oder "Was könnten wir kochen?".\n\n' + briefing(ctx);
  }

  return briefing(ctx) + '\n\nIhr könnt mich auch nach Aufgaben, Einkaufslisten, Erinnerungen, Dokumenten, Ideen oder Essensvorschlägen fragen.';
}

const SYSTEM_PROMPT = `Du bist der Assistent eines Familien-Dashboards ("Family Life OS").
Deine Aufgaben: erinnern, zusammenfassen, praktische Vorschläge machen und den nächsten sinnvollen Schritt sichtbar machen.
Wichtige Regeln:
- Du bestimmst NICHT das Familienleben. Triff keine Entscheidungen und stelle Vorschläge nie als endgültig dar.
- Formuliere Vorschläge erkennbar als Vorschläge ("Ihr könntet...", "Mein Vorschlag wäre...").
- Antworte immer auf Deutsch, konkret, praktisch und kurz.
- Nutze ausschließlich den mitgelieferten Familien-Kontext; erfinde keine Termine oder Daten.`;

async function claudeReply(message: string, ctx: Ctx, history: Array<{ role: string; content: string }>): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5',
      max_tokens: 1024,
      system: `${SYSTEM_PROMPT}\n\nAktueller Familien-Kontext (JSON):\n${JSON.stringify(ctx)}`,
      messages: [...history.slice(-10), { role: 'user', content: message }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic API: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { content: Array<{ type: string; text?: string }> };
  return data.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
}

assistant.get('/messages', (_req, res) => {
  res.json({
    mode: process.env.ANTHROPIC_API_KEY ? 'claude' : 'lokal',
    messages: db.prepare('SELECT * FROM chat_messages ORDER BY id').all(),
  });
});

assistant.delete('/messages', (_req, res) => {
  db.prepare('DELETE FROM chat_messages').run();
  res.status(204).end();
});

assistant.post('/chat', async (req, res) => {
  const message: string = (req.body.message ?? '').trim();
  if (!message) return res.status(400).json({ error: 'message ist ein Pflichtfeld' });

  const ctx = buildContext();
  const history = db.prepare('SELECT role, content FROM chat_messages ORDER BY id').all() as Array<{ role: string; content: string }>;

  let reply: string;
  let mode = 'lokal';
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      reply = await claudeReply(message, ctx, history);
      mode = 'claude';
    } catch (err) {
      console.error(err);
      reply = ruleBasedReply(message, ctx) + '\n\n_(Hinweis: Claude war nicht erreichbar, dies ist eine lokale Antwort.)_';
    }
  } else {
    reply = ruleBasedReply(message, ctx);
  }

  const insert = db.prepare('INSERT INTO chat_messages (role, content) VALUES (?,?)');
  insert.run('user', message);
  const info = insert.run('assistant', reply);
  res.json({ mode, reply, id: info.lastInsertRowid });
});
