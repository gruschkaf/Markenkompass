import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import { api } from './routes.js';
import { assistant } from './assistant.js';
import { calendar } from './calendar.js';
import { authRouter, apiGuard } from './auth.js';

const app = express();
app.set('trust proxy', 1); // hinter Railway/Fly-Proxy: korrekte HTTPS-Erkennung für Secure-Cookies
app.use(express.json());

// Login/Logout offen; alle übrigen /api-Routen hinter dem Guard.
app.use('/api/auth', authRouter);
app.use('/api', apiGuard);
app.use('/api', api);
app.use('/api/assistant', assistant);
app.use('/api/calendar', calendar);

// Falls das Frontend gebaut wurde (npm run build), liefert der Server es direkt aus.
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// Beim ersten Start automatisch Beispiel-Daten einspielen.
const hasMembers = (db.prepare('SELECT COUNT(*) AS n FROM members').get() as { n: number }).n > 0;
if (!hasMembers) {
  await import('./seed.js');
}

const port = Number(process.env.PORT) || 3001;
app.listen(port, () => {
  console.log(`Family Life OS API läuft auf http://localhost:${port}`);
  console.log(`KI-Modus: ${process.env.ANTHROPIC_API_KEY ? 'Claude (API-Key gefunden)' : 'lokal/regelbasiert (kein API-Key)'}`);
});
