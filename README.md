# Skriva

Skriva (früher „Mitschriften“) ist ein Programm für Vorlesungs-Mitschriften mit Formeln, Tabellen, Zeichnungen, Lern-Apps, Gesetzen, Kalender, Python und AVR-Assembler mit Arduino-Simulation.

Unter Windows wird es über den **HUB** installiert, aktualisiert und gestartet. Der HUB ist ein Starter für mehrere Apps (Skriva ist die erste), liegt im eigenen Repository [GalaxySomer/Mitschriften_HUB](https://github.com/GalaxySomer/Mitschriften_HUB) und lädt die Programmdateien von Skriva direkt aus diesem Repository.

## Für Benutzer

1. `HUB.exe` aus den [HUB-Releases](https://github.com/GalaxySomer/Mitschriften_HUB/releases) laden und starten.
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
tools/build.js            erzeugt app/manifest.json und dist/mitschriften.html (alles in einer Datei)
docs/ANLEITUNG.md         Bedienungsanleitung
Browser/                  ältere Einzeldatei-Versionen
```

### Features

| ID | Feature | braucht |
|---|---|---|
| core | Grundprogramm (Mitschriften, Explorer, Text, Formeln, Tabellen, Bilder, PDF-Export) | – |
| diagramme | Grafiken mit Diaplot | braucht Diaplot 1.1.1 |
| rechner | Rechner & Gleichungen | |
| zahlensysteme | Zahlensysteme | |
| logik | Logik | |
| python | Python | |
| avr | AVR-Assembler & Arduino: Ausführen, Simulation im kleinen Fenster mit Bauteilen; Schaltung, Debugger und echter Arduino über Assemblix | |
| pdf | PDF-Werkzeuge | |
| lexikon | Lexikon & Formelsammlung | |
| gesetze | Gesetze | |
| kalender | Kalender | |
| lernapps | Lern-Apps | |
| catchup | Catch-up | kalender, lernapps |
| terminal | Terminal | |
| modern | Modernes Design (zweites Aussehen, umschaltbar) | |

### Codia

Mit [Codia](https://github.com/GalaxySomer/Codia) (HUB ab 2.5.0) hat jeder Python-Block den Knopf **⌘ Codia** (`features/python/js/355-codia.js`): Der Block öffnet sich in der IDE, Änderungen gehen live in beide Richtungen, das Skript sieht die Datei-Blöcke der Mitschrift und schreibt geänderte oder neue Dateien zurück. Bibliotheken, die Codia in die Umgebung `.venv` im Mitschriften-Ordner installiert, nutzen die Python-Blöcke mit: reine Python-Pakete direkt (`PyLocal` in `340-ausfuehren.js`), andere über Pyodide.

### Ladereihenfolge

Alle Skripte teilen sich einen globalen Gültigkeitsbereich und werden in der Reihenfolge der Nummer vor dem Dateinamen geladen, über alle Features hinweg (z. B. `core/js/160-dokument.js` vor `features/zeichnen/js/170-zeichnung.js`). Neue Dateien bekommen eine passende Nummer.

Fehlt ein Feature, gibt es seine globalen Namen nicht. Der Kern fragt deshalb mit `feat("Name")` nach, bevor er etwas aus einem Feature benutzt. Blöcke aus fehlenden Features bleiben als Platzhalter mit ihrem Inhalt erhalten. Oberflächen-Elemente mit `data-feature="…"` werden ausgeblendet, wenn das Feature fehlt.

### Neue Version veröffentlichen

```
node tools/build.js            # Manifest aktualisieren: geänderte Features bekommen automatisch eine neue Version
git add -A && git commit && git push
```

Der HUB vergleicht die Prüfsummen und bietet das Update an. `node tools/build.js --version 2.1.0` setzt die App-Version von Hand. `--features core,avr --out dist/test.html` baut eine Testversion mit ausgewählten Features.

### HUB

Der HUB liegt im Repository [GalaxySomer/Mitschriften_HUB](https://github.com/GalaxySomer/Mitschriften_HUB) (Bauen, Releases, Selbst-Update). Hier steht in `tools/hub.json` nur die neueste HUB-Version, damit ältere HUBs ohne Selbst-Update einen Hinweis zeigen. `tools/assemble.js` ist dieselbe Datei wie `lib/assemble.js` im HUB.

### Abhängigkeiten (requires)

In `app/features.json` lässt sich festlegen, was die App-Version oder ein einzelnes Feature voraussetzt. Der HUB (ab 2.4.0) prüft das vor dem Installieren und Aktualisieren:

```json
"requires": { "hub": "2.4.0", "apps": { "skriva": "2.3.0" } }
```

Oben in der Datei gilt es für die ganze App, an einem Feature nur für dieses Feature. Ist der HUB zu alt, bietet er zuerst ein HUB-Update an; fehlt eine andere App oder ist sie zu alt, installiert oder aktualisiert er sie vorher. `node tools/build.js` prüft die Angaben und schreibt sie ins Manifest. Neue Features brauchen keine neue HUB-Version.


## Diaplot

[Diaplot](https://github.com/GalaxySomer/Diaplot) ist die Grafik-App im HUB. Grafiken entstehen nur dort: Im „+“-Menü stehen Diagramm, Koordinatensystem, Funktionsgrafik, Zeichnung und Bild beschriften. Jedes Element legt einen Block an und öffnet ihn sofort in Diaplot; Änderungen erscheinen live in der Mitschrift. Skriva zeigt diese Blöcke nur an und hat keine eigenen Editoren mehr dafür. Bearbeiten geht über **◆ In Diaplot bearbeiten** oder per Doppelklick. Das Feature `diagramme` verlangt deshalb Diaplot (`requires.apps`); ist Diaplot nicht installiert, öffnet sich der HUB zum Installieren. Umgekehrt zieht man Grafiken aus Diaplot einfach in die Mitschrift; sie landen als bearbeitbarer Block an der Stelle, wo man sie loslässt.

Die Verbindung steckt in `core/js/235-diaplot.js`. Diaplot benutzt dieselben Datenformate wie die Blöcke hier und kennt ein paar Zusätze, die Skriva ebenfalls anzeigt: `colors` und `values` bei Diagrammen, `colors` bei Koordinatensystemen, bei Zeichnungen `fc`/`fo` (Füllfarbe und -deckkraft), `dash`, `op`, `r`, `b`/`i` und Formen vom Typ `img`, bei Bildern `edit` (Ebenen zum Weiterbearbeiten).
