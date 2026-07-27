# --- Build-Stufe: Abhängigkeiten installieren und Frontend bauen ---
FROM node:22-bookworm AS build
WORKDIR /app

# Manifeste zuerst kopieren (bessere Layer-Cache-Nutzung)
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
RUN npm install

# Quellcode kopieren und Frontend bauen (-> frontend/dist)
COPY . .
RUN npm run build

# --- Laufzeit-Stufe: schlankes Image, nur was zum Betrieb nötig ist ---
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
# SQLite-Datei auf einem persistenten Volume ablegen (siehe DEPLOY.md)
ENV DATA_DIR=/data

# Installierte Abhängigkeiten, Backend-Quellcode und gebautes Frontend übernehmen
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/backend ./backend
COPY --from=build /app/frontend/dist ./frontend/dist
COPY --from=build /app/package.json ./package.json

RUN mkdir -p /data
EXPOSE 3001

# Express liefert API + gebautes Frontend; PORT wird vom Hoster gesetzt.
CMD ["npm", "run", "start"]
