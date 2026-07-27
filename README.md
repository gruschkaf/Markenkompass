# Family Life OS

Eine lokale Familienzentrale als Web-App: Kalender, Aufgaben, Einkaufslisten,
Dokumente, Ideen mit Familien-Voting, Erinnerungen und ein KI-Assistent –
gebaut für Tablet in der Küche, Smartphone unterwegs und Desktop im Büro.

**Grundregel:** Die KI bestimmt nicht das Familienleben. Sie erinnert, fasst
zusammen, macht Vorschläge und zeigt den nächsten sinnvollen Schritt – die
Entscheidungen trifft die Familie.

## Tech-Stack

| Bereich  | Technologie |
|----------|-------------|
| Frontend | React 18, TypeScript, Tailwind CSS 4, Vite, React Router |
| Backend  | Node.js, Express, TypeScript (tsx) |
| Datenbank | SQLite (better-sqlite3), Datei `backend/data/family.db` |
| KI       | Regelbasierter lokaler Modus; optional Claude via Anthropic API |

## Schnellstart

Voraussetzung: Node.js 20 oder neuer.

```bash
npm install        # installiert Backend + Frontend (Workspaces)
npm run dev        # startet API (Port 3001) und Web-App (Port 5173)
```

Dann im Browser öffnen: **http://localhost:5173**

Beim ersten Start werden automatisch Beispiel-Daten der fiktiven
„Familie Muster" (Anna, Ben, Lena, Finn) eingespielt – alle Daten sind frei
erfunden. Zum Zurücksetzen auf den Ausgangszustand:

```bash
npm run seed
```

## KI-Assistent konfigurieren

Ohne Konfiguration läuft der Assistent im **lokalen, regelbasierten Modus**:
Er beantwortet Fragen zu Terminen, Aufgaben, Einkaufslisten, Erinnerungen,
Dokumenten und Ideen direkt aus der Datenbank – ohne externe Dienste.

Für echte Claude-Antworten:

```bash
cp backend/.env.example backend/.env
# ANTHROPIC_API_KEY in backend/.env eintragen, dann npm run dev neu starten
```

Der Assistent sieht nur Metadaten (Termine, Aufgaben, Listen-Zähler,
Dokument-Titel) und ist per System-Prompt angewiesen, ausschließlich
Vorschläge zu machen und keine Entscheidungen als endgültig darzustellen.

## Projektstruktur

```
backend/
  src/
    db.ts          # SQLite-Schema
    seed.ts        # Beispiel-Daten (fiktiv, relativ zu "heute")
    routes.ts      # REST-API: Termine, Aufgaben, Shopping, Dokumente, Ideen, Reminder
    assistant.ts   # KI-Assistent (regelbasiert + optionale Claude-Anbindung)
    index.ts       # Express-Server
frontend/
  src/
    components/    # Layout (Sidebar/Bottom-Nav), UI-Bausteine
    pages/         # Dashboard, Kalender, Aufgaben, Shopping, Dokumente, Ideen, Reminder, KI
    api.ts         # Fetch-Helfer und Datumsformatierung
    types.ts       # Geteilte TypeScript-Typen
```

## Bereiche (MVP)

- **Dashboard** – Tagesübersicht, anstehende Termine, offene Aufgaben, fällige Erinnerungen, schnelle Aktionen
- **Kalender** – Monatsansicht mit Tagesdetail und **iCal-Synchronisierung** (siehe unten)
- **Aufgaben** – Status/Priorität/Fälligkeit/Zuständigkeit, Filter, Abhaken per Tipp
- **Shopping** – mehrere Listen, Mengen & Einheiten, Gerichtsvorschläge (2 Erwachsene, 2 Kinder) mit „Zutaten auf die Liste"
- **Dokumente** – Metadaten mit Kategorien (Schule, Gesundheit, Verträge, Haushalt, Finanzen) und Prüfdatum; Datei-Upload ist Platzhalter
- **Ideen** – Sammeln und Abstimmen (dafür/neutral/dagegen) pro Familienmitglied, Statuspflege
- **Reminder** – einmalig oder wiederkehrend (täglich/wöchentlich/monatlich); wiederkehrende springen nach dem Abhaken auf den nächsten Termin
- **KI** – Chat mit Familien-Kontext, antwortet auf Deutsch, macht nur Vorschläge

## Kalender-Synchronisierung (iCal)

Der Kalender spricht das Standard-Format **iCal (.ics)** und braucht dafür keine
Google-Anmeldung oder API-Schlüssel. Über den **„Sync"**-Button gibt es drei Wege:

1. **Familienkalender abonnieren (Export):** Die App stellt unter
   `/api/calendar/export.ics` einen abonnierbaren Feed bereit. Diese Adresse
   in Google/Apple/Outlook als „Kalender per URL abonnieren" eintragen – neue
   Familientermine erscheinen dann automatisch in der jeweiligen Kalender-App.
2. **Externe Kalender abonnieren (Import als Abo):** Die geheime iCal-Adresse
   eines Google-Kalenders (Kalender-Einstellungen → „Geheime Adresse im
   iCal-Format") oder einer anderen Quelle eintragen. Deren Termine erscheinen
   im Familienkalender (jeder Feed mit eigener Farbe). Wiederkehrende Termine
   (RRULE) werden für die nächsten ~120 Tage aufgelöst. Ein Klick auf
   „Synchronisieren" holt Aktualisierungen; abonnierte Termine sind hier
   schreibgeschützt und werden im Quell-Kalender gepflegt.
3. **Einmaliger Import:** Inhalt einer `.ics`-Datei einfügen – die Termine
   werden als normale lokale Familientermine übernommen (ohne Abo).

Hinweis: Der Sync ist ein Standard-iCal-Abo (Pull), keine bidirektionale
Live-Kopplung. Eine echte Google-Kalender-OAuth-Anbindung mit Schreibzugriff
wäre ein möglicher nächster Schritt.

## Als mobile App (PWA)

Die App ist eine **Progressive Web App**: Live-URL (oder im Heimnetz die lokale
Adresse) am Handy öffnen → Browser-Menü → **„Zum Startbildschirm hinzufügen"**.
Sie startet dann im Vollbild mit eigenem Icon wie eine installierte App und
funktioniert nach dem ersten Laden auch offline (App-Shell wird zwischengespeichert).

## Produktion & Deployment

```bash
npm run build                # baut das Frontend nach frontend/dist
npm run start                # Express liefert API + gebautes Frontend (Port 3001)
```

Für den Cloud-Betrieb (Railway/Fly.io/Render) liegt ein `Dockerfile` bei.
Eine Schritt-für-Schritt-Anleitung inklusive persistentem Speicher für die
SQLite-Datei steht in **[DEPLOY.md](./DEPLOY.md)**.

## Datenschutz

- Alle Daten bleiben lokal in `backend/data/family.db` (gitignored).
- Die Seed-Daten sind vollständig fiktiv – keine echten Familien-, Gesundheits- oder Finanzdaten.
- Nur im Claude-Modus verlassen Kontext-Metadaten das Gerät (an die Anthropic API).
