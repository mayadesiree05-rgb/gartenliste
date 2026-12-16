# Gartenliste – To-do-Liste als Gartenspiel

Reines HTML/CSS/JS, kein Build, kein eigenes Backend. Daten und Login über Supabase.

## 1. Supabase einrichten

1. Projekt auf https://supabase.com anlegen.
2. **SQL Editor → New query**: Inhalt von `supabase.sql` einfügen → **Run**.
   (Tabelle `plants`, Row Level Security und die vier Policies für select/insert/update/delete – jeder sieht nur seine Zeilen.)
3. **Authentication → Providers → Email**: aktivieren (Magic Link / "Enable Email provider"). Passwort wird nicht benötigt.
4. **Authentication → URL Configuration**:
   - **Site URL**: `https://DEIN-NAME.github.io/REPO-NAME/`
   - **Redirect URLs** (Add URL): `https://DEIN-NAME.github.io/REPO-NAME/` und zum lokalen Testen `http://localhost:8000/`
   - Wichtig: gleiche Schreibweise inkl. abschließendem `/`; sonst landet der Link auf der falschen Seite.
5. **Project Settings → API Keys** (bzw. "API"): **Project URL** und **Publishable key** (`sb_publishable_…`, alternativ der alte `anon public`-Key) in `config.js` eintragen.
   **Nie** den `secret`/`service_role`-Key in den Code – der umgeht Row Level Security.
6. Hinweis: Der eingebaute Mail-Versand von Supabase ist stark begrenzt (wenige Mails pro Stunde). Für Dauerbetrieb eigenen SMTP-Server unter **Authentication → SMTP Settings** eintragen.

## 2. Lokal testen

```
cd garden
python -m http.server 8000
```
→ http://localhost:8000/ . Ohne Werte in `config.js` läuft ein **Lokal-Modus** (nur localStorage, kein Login).

## 3. GitHub Pages

1. Den Inhalt von `garden/` in ein GitHub-Repo pushen (Dateien im Root, oder Ordner `docs/`).
2. **Settings → Pages → Deploy from a branch** → `main` / `/ (root)` (bzw. `/docs`).
3. Nach ca. einer Minute erreichbar unter `https://DEIN-NAME.github.io/REPO-NAME/` – genau diese URL gehört in die Supabase-Redirect-URLs (Schritt 1.4).

Der publishable Key darf öffentlich im Repo stehen; der Schutz kommt von Row Level Security.

## Spielregeln

- Packung wählen → Aufgabe draufschreiben → freies Beet anklicken.
- Wachstum: Samen → Keimling → Pflanze → fast reif (25 % / 50 % / 80 % der Zeit).
- In den letzten 15 % der Zeit (höchstens letzter Tag) lässt die Pflanze die Blätter hängen.
- Rechtzeitig "Erledigt" → sofort reif → "Ernten" legt sie in den Korb.
- Zu spät → verwelkt → "Beet abräumen" (landet im Kompost-Zähler).
- Zeiten werden aus `planted_at`/`due_at` berechnet, nicht hochgezählt – es läuft auch bei geschlossenem Tab weiter.

## Testmodus

Schalter oben rechts, Faktor ×60 / ×600 / ×6000 (bei ×600 reift ein Radieschen in 3 Sekunden). Im Testmodus werden *virtuelle* Zeitstempel gespeichert; nach dem Ausschalten liegen solche Pflanzen "in der Zukunft". Zum Aufräumen am besten "Ausreißen".
