# Skriva

Skriva (früher „Mitschriften“) ist ein Programm für Vorlesungs-Mitschriften mit Formeln, Tabellen, Zeichnungen, Lern-Apps, Gesetzen, Kalender, Python und AVR-Assembler mit Arduino-Simulation.

Unter Windows wird es über den **HUB** installiert, aktualisiert und gestartet. Der HUB ist ein Starter für mehrere Apps (Skriva ist die erste) und lädt die Programmdateien direkt aus diesem Repository.

## Für Benutzer

1. `HUB.exe` starten (aus der ZIP-Datei).
2. Beim ersten Start die gewünschten Features von Skriva ankreuzen und **Installieren** klicken.
3. **Öffnen**. Ein kurzer Startbildschirm zeigt Version und Quelle, dann startet Skriva.

Im HUB kannst du später:
- **Updates** installieren: Beim Start sucht der HUB auf GitHub nach einer neuen Version und zeigt an, welche Features sich geändert haben.
- **Features** installieren oder entfernen: Haken setzen oder entfernen und **Änderungen übernehmen**. Deine Mitschriften bleiben dabei immer erhalten.
- Eine beschädigte Installation **reparieren**.
- In den **App-Einstellungen** das Design (klassisch oder modern) wählen und einen **Passwortschutz** einrichten.

Installiert wird nach `%LOCALAPPDATA%\HUB\apps\skriva`. Einstellungen und im Browser-Speicher abgelegte Mitschriften liegen wie beim bisherigen Programm in `%APPDATA%\Mitschriften`.

## Aufbau

```
app/
  index.template.html     Grundgerüst der Oberfläche (Elemente von Features tragen data-feature="…")
  features.json           Namen, Beschreibungen und Abhängigkeiten der Features (von Hand gepflegt)
  manifest.json           Version, Features und alle Dateien mit SHA-256 (von tools/build.js erzeugt)
  core/                   Grundprogramm (immer installiert)
    css/  js/
  features/<id>/          ein Ordner je Feature
    css/  js/  data/  tools/
hub/                      HUB (Electron): Installer, Updater und Starter für mehrere Apps
  apps.json               Liste der Apps (Name, Repository, Zweig, Farbe); neue Apps hier eintragen
  splash.html             Startbildschirm vor dem Start einer App
  lib/assemble.js         setzt Kern + installierte Features zur index.html zusammen
  lib/installer.js        lädt Dateien von GitHub, prüft Prüfsummen, installiert/entfernt Features
tools/build.js            erzeugt app/manifest.json und dist/mitschriften.html (alles in einer Datei)
docs/ANLEITUNG.md         Bedienungsanleitung
Browser/                  ältere Einzeldatei-Versionen
```

### Features

| ID | Feature | braucht |
|---|---|---|
| core | Grundprogramm (Mitschriften, Explorer, Text, Formeln, Tabellen, Bilder, PDF-Export) | – |
| zeichnen | Zeichnen | |
| diagramme | Diagramme & Grafik-Werkzeug | |
| rechner | Rechner & Gleichungen | |
| zahlensysteme | Zahlensysteme | |
| logik | Logik | |
| python | Python | |
| avr | AVR-Assembler & Arduino (mit avrdude) | |
| pdf | PDF-Werkzeuge | |
| lexikon | Lexikon & Formelsammlung | |
| gesetze | Gesetze | |
| kalender | Kalender | |
| lernapps | Lern-Apps | |
| catchup | Catch-up | kalender, lernapps |
| terminal | Terminal | |
| modern | Modernes Design (zweites Aussehen, umschaltbar) | |

### Ladereihenfolge

Alle Skripte teilen sich einen globalen Gültigkeitsbereich und werden in der Reihenfolge der Nummer vor dem Dateinamen geladen, über alle Features hinweg (z. B. `core/js/160-dokument.js` vor `features/zeichnen/js/170-zeichnung.js`). Neue Dateien bekommen eine passende Nummer.

Fehlt ein Feature, gibt es seine globalen Namen nicht. Der Kern fragt deshalb mit `feat("Name")` nach, bevor er etwas aus einem Feature benutzt. Blöcke aus fehlenden Features bleiben als Platzhalter mit ihrem Inhalt erhalten. Oberflächen-Elemente mit `data-feature="…"` werden ausgeblendet, wenn das Feature fehlt.

### Neue Version veröffentlichen

```
node tools/build.js            # Manifest aktualisieren: geänderte Features bekommen automatisch eine neue Version
git add -A && git commit && git push
```

Der HUB vergleicht die Prüfsummen und bietet das Update an. `node tools/build.js --version 2.1.0` setzt die App-Version von Hand. `--features core,avr --out dist/test.html` baut eine Testversion mit ausgewählten Features.

### HUB bauen (Windows)

```
cd hub
npm install
npx electron-builder --win portable --x64
```

Ergebnis: `hub/dist/HUB.exe`.

### Neue HUB-Version veröffentlichen

1. In `hub/package.json` die `version` erhöhen (z. B. 2.3.0) und `node tools/build.js` laufen lassen (trägt die Version als `hub.latest` ins Manifest ein, damit auch ältere HUBs einen Hinweis zeigen).
2. HUB.exe bauen (siehe oben).
3. Auf GitHub ein Release mit dem Tag `hub-v2.3.0` anlegen und `HUB.exe` als Datei anhängen.

Installierte HUBs finden das Release beim nächsten Start und bieten **HUB aktualisieren** an. `build-seticon.cjs` setzt danach Symbol und Versionsinfo (siehe Kommentar in der Datei).
