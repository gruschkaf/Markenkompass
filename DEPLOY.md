# Deployment – Family Life OS live stellen

Die App besteht aus einem Node/Express-Server, der zugleich das gebaute
React-Frontend ausliefert, und einer SQLite-Datei als Datenbank. Für den
Cloud-Betrieb wird nur **ein** Dienst benötigt (plus ein kleines Volume für die
SQLite-Datei). Das mitgelieferte `Dockerfile` funktioniert bei Railway, Fly.io
und Render gleichermaßen.

> **Zugangsschutz:** Die App ist mit einem gemeinsamen **Familien-Passwort**
> geschützt. Setze dafür die Umgebungsvariable `FAMILY_PASSWORD`. Ohne sie gilt
> der unsichere Standardwert `familie` – für den öffentlichen Betrieb also
> unbedingt ein eigenes Passwort vergeben.

## Variante A: Railway (empfohlen, am schnellsten)

1. Konto auf [railway.app](https://railway.app) anlegen und GitHub verbinden.
2. **New Project → Deploy from GitHub repo** → das Repo `family-life-os` wählen.
   Railway erkennt das `Dockerfile` automatisch.
3. **Volume hinzufügen** (für die dauerhafte SQLite-Datei):
   Service → *Variables/Volumes* → **Add Volume**, Mount-Pfad `/data`.
4. Variablen setzen (Service → *Variables*):
   - **`FAMILY_PASSWORD=…`** – das gemeinsame Login-Passwort der Familie (Pflicht für den Live-Betrieb!).
   - `DATA_DIR=/data`  (liegt bereits als Default im Dockerfile, hier zur Sicherheit)
   - optional `SESSION_SECRET=…` – langer Zufallswert zum Signieren der Logins.
   - optional `ANTHROPIC_API_KEY=…` für den Claude-Modus des Assistenten
   - `PORT` wird von Railway automatisch gesetzt – nichts zu tun.
5. **Deploy**. Nach dem Build erzeugt Railway unter *Settings → Networking →
   Generate Domain* eine öffentliche URL. Diese auf dem Küchen-Tablet und den
   Handys öffnen und über „Zum Startbildschirm hinzufügen" als App installieren.

## Variante B: Fly.io

1. `flyctl` installieren, `fly launch` im Projektordner (erkennt das Dockerfile,
   `--no-deploy` beim ersten Mal).
2. Volume anlegen: `fly volumes create data --size 1`, im `fly.toml` unter
   `[mounts]` auf `/data` mounten.
3. `DATA_DIR=/data` als Secret/Env setzen, dann `fly deploy`.

## Variante C: Nur im Heimnetz (ohne Cloud-Konto)

Auf einem Dauerläufer zuhause (Mini-PC, altes Tablet, Raspberry Pi):

```bash
npm install
npm run build
npm run start            # läuft auf Port 3001
```

Die IP des Geräts im WLAN herausfinden (z.B. `192.168.1.50`) und am Handy
`http://192.168.1.50:3001` öffnen. Tipp: dem Gerät im Router eine feste IP
geben. Für „echte App-Optik" die Seite zum Startbildschirm hinzufügen (PWA).

## Als mobile App nutzen (PWA)

Die App ist eine **Progressive Web App**: In Chrome (Android) bzw. Safari (iOS)
die Live-URL öffnen → Menü → **„Zum Startbildschirm hinzufügen"**. Danach startet
sie im Vollbild mit eigenem Icon, ohne Browser-Leiste – wie eine installierte App.

## Empfohlene nächste Schritte für den echten Betrieb

- **`FAMILY_PASSWORD` setzen** (der Passwortschutz ist eingebaut, greift aber nur
  mit einem gesetzten, eigenen Passwort richtig).
- Beim ersten Start werden die fiktiven Demo-Daten („Familie Muster") geladen.
  Diese lassen sich in der App löschen; alternativ einen Modus ohne Seed
  ergänzen, sobald echte Daten eingepflegt werden.
- Regelmäßiges Backup der SQLite-Datei vom Volume.
