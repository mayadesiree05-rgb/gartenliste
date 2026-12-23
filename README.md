# Mein To-Do Garten – To-do-Liste als Gartenspiel

Reines HTML/CSS/JS, kein Build, kein Backend, kein Login. Die Daten liegen im Browser.

## Lokal testen

```
python -m http.server 8000
```
→ http://localhost:8000/ . Kein Login: Die Daten werden im Browser (localStorage) gespeichert.

## GitHub Pages

**Settings → Pages → Deploy from a branch** → `main` / `/ (root)`. Die Seite ist danach unter `https://DEIN-NAME.github.io/REPO-NAME/` erreichbar.

## Spielregeln

- Packung wählen → Aufgabe draufschreiben → freies Beet anklicken.
- Wachstum: Samen → Keimling → Pflanze → fast reif (25 % / 50 % / 80 % der Zeit).
- In den letzten 15 % der Zeit (höchstens letzter Tag) lässt die Pflanze die Blätter hängen.
- Rechtzeitig "Erledigt" → sofort reif → "Ernten" legt sie in den Korb.
- Zu spät → verwelkt → "Beet abräumen" (landet im Kompost-Zähler).
- Zeiten werden aus `planted_at`/`due_at` berechnet, nicht hochgezählt – es läuft auch bei geschlossenem Tab weiter.

## Testmodus

Schalter oben rechts, Faktor ×60 / ×600 / ×6000 (bei ×600 reift ein Radieschen in 3 Sekunden). Im Testmodus werden *virtuelle* Zeitstempel gespeichert; nach dem Ausschalten liegen solche Pflanzen "in der Zukunft". Zum Aufräumen am besten "Ausreißen".

## Serie des Tages

Jede rechtzeitig erledigte Aufgabe zählt für die Serie, eine verpasste (verwelkte) Aufgabe setzt sie auf 0. Gezählt wird nur der aktuelle Tag, um Mitternacht beginnt die Serie neu.
- ab 3 Aufgaben: 7 Blumen wachsen unten links
- ab 6 Aufgaben: 4 Schmetterlinge fliegen um die Blumen
- ab 10 Aufgaben: 2 Bienen kommen dazu
