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
- **Kalender** – Monatsansicht mit Tagesdetail; Google-Kalender-Sync ist als spätere Erweiterung vorgesehen
- **Aufgaben** – Status/Priorität/Fälligkeit/Zuständigkeit, Filter, Abhaken per Tipp
- **Shopping** – mehrere Listen, Mengen & Einheiten, Gerichtsvorschläge (2 Erwachsene, 2 Kinder) mit „Zutaten auf die Liste"
- **Dokumente** – Metadaten mit Kategorien (Schule, Gesundheit, Verträge, Haushalt, Finanzen) und Prüfdatum; Datei-Upload ist Platzhalter
- **Ideen** – Sammeln und Abstimmen (dafür/neutral/dagegen) pro Familienmitglied, Statuspflege
- **Reminder** – einmalig oder wiederkehrend (täglich/wöchentlich/monatlich); wiederkehrende springen nach dem Abhaken auf den nächsten Termin
- **KI** – Chat mit Familien-Kontext, antwortet auf Deutsch, macht nur Vorschläge

## Produktion (optional)

```bash
npm run build                # baut das Frontend nach frontend/dist
npm run start -w backend     # Express liefert API + gebautes Frontend auf Port 3001
```

## Datenschutz

- Alle Daten bleiben lokal in `backend/data/family.db` (gitignored).
- Die Seed-Daten sind vollständig fiktiv – keine echten Familien-, Gesundheits- oder Finanzdaten.
- Nur im Claude-Modus verlassen Kontext-Metadaten das Gerät (an die Anthropic API).
