import { Router, type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';

export const authRouter = Router();

const COOKIE = 'flos_session';
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 30; // 30 Tage – Küchen-Tablet bleibt angemeldet

// Familien-Passwort aus der Umgebung; lokal ein klar erkennbarer Standardwert.
const FAMILY_PASSWORD = process.env.FAMILY_PASSWORD || 'familie';
if (!process.env.FAMILY_PASSWORD) {
  console.warn('[auth] FAMILY_PASSWORD ist nicht gesetzt – nutze Standard "familie". Für den Live-Betrieb unbedingt setzen!');
}

// Session-Secret: bevorzugt explizit, sonst stabil aus dem Passwort abgeleitet
// (ein Passwortwechsel meldet damit automatisch alle Geräte ab).
const SECRET = process.env.SESSION_SECRET
  || crypto.createHash('sha256').update('family-life-os::' + FAMILY_PASSWORD).digest('hex');

function sign(value: string): string {
  return crypto.createHmac('sha256', SECRET).update(value).digest('hex');
}

function makeToken(): string {
  const exp = Date.now() + MAX_AGE_MS;
  return `${exp}.${sign(String(exp))}`;
}

function verifyToken(token: string | null): boolean {
  if (!token) return false;
  const i = token.lastIndexOf('.');
  if (i < 0) return false;
  const exp = token.slice(0, i);
  const sig = token.slice(i + 1);
  const expected = sign(exp);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  return Number(exp) > Date.now();
}

function checkPassword(input: unknown): boolean {
  const a = Buffer.from(typeof input === 'string' ? input : '');
  const b = Buffer.from(FAMILY_PASSWORD);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function getCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

function setSession(req: Request, res: Response, token: string) {
  const secure = req.secure ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${Math.floor(MAX_AGE_MS / 1000)}; SameSite=Lax${secure}`);
}

function clearSession(req: Request, res: Response) {
  const secure = req.secure ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secure}`);
}

// Stabiles Token, mit dem der iCal-Export ohne Login abonniert werden kann
// (Google/Apple können keine Session-Cookies senden).
export function exportToken(): string {
  return sign('calendar-export');
}

export function isExportTokenValid(token: unknown): boolean {
  if (typeof token !== 'string' || !token) return false;
  const expected = exportToken();
  return token.length === expected.length && crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export function isAuthenticated(req: Request): boolean {
  return verifyToken(getCookie(req, COOKIE));
}

// Guard für /api: lässt /api/auth und den signierten Kalender-Export durch.
export function apiGuard(req: Request, res: Response, next: NextFunction) {
  if (req.path.startsWith('/auth')) return next();
  if (req.path === '/calendar/export.ics' && isExportTokenValid(req.query.token)) return next();
  if (isAuthenticated(req)) return next();
  return res.status(401).json({ error: 'Nicht angemeldet' });
}

authRouter.post('/login', (req, res) => {
  if (!checkPassword(req.body?.password)) {
    return res.status(401).json({ error: 'Falsches Passwort' });
  }
  setSession(req, res, makeToken());
  res.json({ authenticated: true, exportToken: exportToken() });
});

authRouter.post('/logout', (req, res) => {
  clearSession(req, res);
  res.json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  const ok = isAuthenticated(req);
  res.json({ authenticated: ok, exportToken: ok ? exportToken() : null });
});
