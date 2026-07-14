// Beispiel-Daten für die fiktive "Familie Muster".
// Alle Namen, Termine und Dokumente sind frei erfunden (Datenschutz!).
// Datumsangaben werden relativ zu "heute" erzeugt, damit die Demo immer aktuell wirkt.
import { db } from './db.js';

function isoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

db.exec(`
  DELETE FROM chat_messages; DELETE FROM idea_votes; DELETE FROM ideas;
  DELETE FROM reminders; DELETE FROM documents; DELETE FROM meal_suggestions;
  DELETE FROM shopping_items; DELETE FROM shopping_lists; DELETE FROM tasks;
  DELETE FROM events; DELETE FROM members;
  DELETE FROM sqlite_sequence;
`);

const insertMember = db.prepare('INSERT INTO members (name, role, color) VALUES (?, ?, ?)');
const anna = insertMember.run('Anna', 'adult', '#4A7A6F').lastInsertRowid;
const ben = insertMember.run('Ben', 'adult', '#5B6FA8').lastInsertRowid;
const lena = insertMember.run('Lena', 'child', '#C08552').lastInsertRowid;
const finn = insertMember.run('Finn', 'child', '#8A6FA8').lastInsertRowid;

const insertEvent = db.prepare(
  'INSERT INTO events (title, date, start_time, end_time, location, member_id, notes) VALUES (?,?,?,?,?,?,?)'
);
insertEvent.run('Kinderarzt Vorsorge Finn', isoDate(0), '09:30', '10:15', 'Praxis Dr. Beispiel', anna, 'U-Heft mitnehmen');
insertEvent.run('Schwimmkurs Lena', isoDate(0), '16:00', '17:00', 'Stadtbad', ben, 'Schwimmsachen packen');
insertEvent.run('Elternabend Grundschule', isoDate(1), '19:00', '20:30', 'Grundschule, Raum 12', anna, null);
insertEvent.run('Fußballtraining Finn', isoDate(2), '15:30', '16:30', 'Sportplatz Süd', ben, null);
insertEvent.run('Familienausflug Zoo', isoDate(5), '10:00', '16:00', 'Zoo', null, 'Picknick mitnehmen');
insertEvent.run('Oma & Opa zu Besuch', isoDate(7), '12:00', '18:00', 'Zuhause', null, 'Kuchen backen');
insertEvent.run('Zahnarzt Lena', isoDate(9), '14:00', '14:45', 'Zahnarztpraxis Musterstadt', anna, 'Bonusheft mitnehmen');

const insertTask = db.prepare(
  'INSERT INTO tasks (title, status, priority, due_date, assignee_id, notes) VALUES (?,?,?,?,?,?)'
);
insertTask.run('Schulranzen für Montag packen', 'open', 'high', isoDate(0), lena, 'Sportbeutel nicht vergessen');
insertTask.run('Geschenk für Kindergeburtstag besorgen', 'open', 'high', isoDate(1), anna, 'Einladung liegt auf dem Kühlschrank');
insertTask.run('Fahrrad von Finn reparieren', 'in_progress', 'medium', isoDate(3), ben, 'Neuer Schlauch liegt in der Garage');
insertTask.run('Kita-Anmeldung Formular ausfüllen', 'open', 'medium', isoDate(4), anna, null);
insertTask.run('Keller aufräumen', 'open', 'low', isoDate(12), ben, null);
insertTask.run('Blumen gießen', 'done', 'low', isoDate(-1), lena, null);
insertTask.run('Wocheneinkauf planen', 'open', 'medium', isoDate(1), anna, null);

const insertList = db.prepare('INSERT INTO shopping_lists (name) VALUES (?)');
const wochenmarkt = insertList.run('Wocheneinkauf').lastInsertRowid;
const drogerie = insertList.run('Drogerie').lastInsertRowid;

const insertItem = db.prepare(
  'INSERT INTO shopping_items (list_id, name, quantity, unit, done) VALUES (?,?,?,?,?)'
);
insertItem.run(wochenmarkt, 'Milch', 2, 'l', 0);
insertItem.run(wochenmarkt, 'Brot', 1, 'Stk', 0);
insertItem.run(wochenmarkt, 'Äpfel', 1, 'kg', 0);
insertItem.run(wochenmarkt, 'Nudeln', 500, 'g', 1);
insertItem.run(wochenmarkt, 'Tomaten', 6, 'Stk', 0);
insertItem.run(wochenmarkt, 'Käse (gerieben)', 200, 'g', 0);
insertItem.run(drogerie, 'Zahnpasta Kinder', 1, 'Stk', 0);
insertItem.run(drogerie, 'Sonnencreme', 1, 'Stk', 0);

const insertMeal = db.prepare(
  'INSERT INTO meal_suggestions (name, category, time_minutes, ingredients, notes) VALUES (?,?,?,?,?)'
);
const meals: Array<[string, string, number, string[], string | null]> = [
  ['Nudeln mit Tomatensoße', 'schnell', 20, ['Nudeln 500 g', 'Passierte Tomaten 500 ml', 'Zwiebel 1 Stk', 'Geriebener Käse 100 g'], 'Klassiker, geht immer'],
  ['Pfannkuchen', 'einfach', 30, ['Mehl 300 g', 'Milch 500 ml', 'Eier 3 Stk', 'Apfelmus 1 Glas'], 'Kinder helfen gern beim Wenden'],
  ['Ofenkartoffeln mit Quark', 'wenig_zutaten', 45, ['Kartoffeln 1 kg', 'Quark 500 g', 'Schnittlauch 1 Bund'], null],
  ['Gemüsepfanne mit Reis', 'vegetarisch', 25, ['Reis 300 g', 'Paprika 2 Stk', 'Zucchini 1 Stk', 'Sojasosse'], null],
  ['Fischstäbchen mit Kartoffelpüree', 'familienklassiker', 25, ['Fischstäbchen 12 Stk', 'Kartoffeln 800 g', 'Milch 100 ml', 'Erbsen 300 g'], null],
  ['Wraps zum Selberfüllen', 'schnell', 15, ['Tortilla-Wraps 8 Stk', 'Hähnchenstreifen 400 g', 'Salat 1 Kopf', 'Mais 1 Dose', 'Creme fraiche'], 'Jeder baut seinen eigenen Wrap'],
  ['Tomatensuppe mit Brot', 'wenig_zutaten', 20, ['Passierte Tomaten 1 l', 'Sahne 200 ml', 'Brot 1 Stk'], null],
  ['Kartoffel-Gemüse-Auflauf', 'einfach', 50, ['Kartoffeln 1 kg', 'Brokkoli 1 Stk', 'Sahne 200 ml', 'Geriebener Käse 200 g'], 'Lässt sich gut vorbereiten'],
  ['Milchreis mit Zimt', 'familienklassiker', 35, ['Milchreis 250 g', 'Milch 1 l', 'Zucker', 'Zimt'], null],
  ['Couscous-Salat', 'vegetarisch', 20, ['Couscous 300 g', 'Gurke 1 Stk', 'Tomaten 4 Stk', 'Feta 200 g'], 'Auch kalt fürs Picknick'],
];
for (const [name, cat, mins, ingredients, notes] of meals) {
  insertMeal.run(name, cat, mins, JSON.stringify(ingredients), notes);
}

const insertDoc = db.prepare(
  'INSERT INTO documents (title, category, description, review_date, file_name) VALUES (?,?,?,?,?)'
);
insertDoc.run('Schulanmeldung Lena', 'schule', 'Bestätigung der Grundschule (Beispiel)', null, null);
insertDoc.run('Impfpass-Kopien Kinder', 'gesundheit', 'Platzhalter: Scans der Impfpässe', isoDate(30), null);
insertDoc.run('Mietvertrag Wohnung', 'vertraege', 'Platzhalter für den Mietvertrag', null, null);
insertDoc.run('Stromanbieter Vertrag', 'haushalt', 'Kündigungsfrist prüfen', isoDate(20), null);
insertDoc.run('Haftpflichtversicherung Police', 'finanzen', 'Platzhalter: jährliche Prüfung', isoDate(60), null);

const insertIdea = db.prepare('INSERT INTO ideas (title, description, status) VALUES (?,?,?)');
const insertVote = db.prepare('INSERT INTO idea_votes (idea_id, member_id, vote) VALUES (?,?,?)');
const idea1 = insertIdea.run('Sommerurlaub an der Ostsee', 'Eine Woche Ferienwohnung, Strand + Fahrradtouren', 'open').lastInsertRowid;
insertVote.run(idea1, anna, 1); insertVote.run(idea1, ben, 1); insertVote.run(idea1, lena, 1); insertVote.run(idea1, finn, 0);
const idea2 = insertIdea.run('Haustier: Meerschweinchen', 'Lena wünscht sich ein Haustier', 'open').lastInsertRowid;
insertVote.run(idea2, anna, 0); insertVote.run(idea2, ben, -1); insertVote.run(idea2, lena, 1); insertVote.run(idea2, finn, 1);
const idea3 = insertIdea.run('Gemüsebeet im Garten anlegen', 'Tomaten, Radieschen und Erdbeeren', 'in_progress').lastInsertRowid;
insertVote.run(idea3, anna, 1); insertVote.run(idea3, ben, 1);
insertIdea.run('Spieleabend jeden Freitag', 'Fester Familienabend mit Brettspielen', 'done');
insertIdea.run('Zweites Auto anschaffen', 'Erstmal zurückgestellt', 'discarded');

const insertReminder = db.prepare(
  'INSERT INTO reminders (title, due_date, due_time, recurrence, notes, done) VALUES (?,?,?,?,?,?)'
);
insertReminder.run('Müll rausbringen (Restmüll)', isoDate(0), '19:00', 'weekly', 'Tonne am Vorabend rausstellen', 0);
insertReminder.run('Blumen gießen', isoDate(0), '08:00', 'daily', null, 0);
insertReminder.run('Sportbeutel für Lena packen', isoDate(1), '07:00', 'weekly', null, 0);
insertReminder.run('Stromvertrag prüfen', isoDate(20), null, 'none', 'Siehe Dokument im Bereich Haushalt', 0);
insertReminder.run('Elternabend vorbereiten', isoDate(1), '17:00', 'none', 'Fragen zur Klassenfahrt notieren', 0);
insertReminder.run('Taschengeld auszahlen', isoDate(3), null, 'monthly', null, 0);

console.log('Seed-Daten für Familie Muster wurden eingespielt.');
