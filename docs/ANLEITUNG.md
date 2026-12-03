# Skriva – Anleitung

Skriva ist das Programm für Mitschriften (früher „Mitschriften“). Deine Mitschriften, Ordner und Einstellungen bleiben dieselben.

**Starten (Windows):** `HUB.exe` starten und bei **Skriva** auf **Öffnen** klicken. Skriva läuft unter Windows nur über den HUB.

## Der HUB (Installieren, Updates, Features)
Der **HUB** ist ein Starter für mehrere Apps, ähnlich wie die Creative Cloud. Skriva ist die erste App darin, weitere können später dazukommen. Der HUB installiert, aktualisiert und startet die Apps. Die Programmdateien kommen direkt aus dem GitHub-Repository der jeweiligen App, bei Skriva aus **GalaxySomer/Skriva**.
- **Aufbau:** Links die Seitenleiste mit **Alle Apps**, **Updates** (mit Zahl, wenn es welche gibt), **Über den HUB** und deinen installierten Apps. Rechts die App-Liste: oben die hervorgehobene App, darunter **Installiert**, **Verfügbar** und **Demnächst**.
- **Erster Start:** Ist noch nichts installiert, öffnet der HUB gleich die Seite von Skriva mit allen Features zum Ankreuzen. Das Grundprogramm ist immer dabei, alles andere ist frei wählbar. **Installieren** lädt nur die gewählten Teile.
- **Starten:** **Öffnen** (bzw. **▶ Öffnen**). Zuerst erscheint kurz ein Startbildschirm mit dem Skriva-Logo, der Version und dem GitHub-Repository, aus dem das Programm kommt. Danach öffnet sich Skriva und der HUB tritt in den Hintergrund.
- **Updates:** Bei jedem Start fragt der HUB bei GitHub nach. Gibt es eine neue Version, zeigt die App ein gelbes **Update**-Schild, unter **Updates** steht sie mit den geänderten Features. **Aktualisieren** lädt nur die Dateien, die sich wirklich geändert haben. Jede Datei wird mit ihrer Prüfsumme kontrolliert. **⟳ Prüfen** unten links fragt sofort nach.
- **Features installieren oder entfernen:** Beim Klick auf die App (oder **⋯ → Details & Features**) öffnet sich ihre Seite. Unter **Features** Haken setzen oder entfernen und **Änderungen übernehmen**. Braucht ein Feature ein anderes (Catch-up braucht Kalender und Lern-Apps), wird das automatisch mit ausgewählt bzw. nach Rückfrage mit entfernt. Deine Mitschriften bleiben immer erhalten. Fehlt ein Feature, zeigen Blöcke daraus (z. B. ein Assembler-Block) einen Hinweis, ihr Inhalt bleibt aber gespeichert und ist nach dem Installieren wieder da.
- **Info:** Der Reiter **Info** zeigt installierte und neueste Version, Installationsdatum, Quelle (GitHub-Link), Commit und Installationsordner.
- **HUB-Updates:** Der HUB prüft beim Start auch, ob es eine neue Version von ihm selbst gibt (GitHub-Releases). Dann erscheint oben **HUB X.Y ist da** und unter **Updates** eine eigene Zeile. **HUB aktualisieren** lädt die neue HUB.exe, prüft sie, ersetzt die alte Datei und startet den HUB neu. **Was ist neu?** öffnet die Release-Seite. Unter **Über den HUB** gibt es **Nach HUB-Updates suchen**. Liegt die HUB.exe in einem Ordner ohne Schreibrecht, öffnet der HUB stattdessen die Release-Seite zum Herunterladen.
- **App-Einstellungen** (Reiter **Einstellungen** auf der App-Seite oder **⋯ → App-Einstellungen**):
  - **Design:** **Klassisch** oder **Modern**. Ist das Feature „Modernes Design“ noch nicht installiert, lädt der HUB es beim Auswählen automatisch. Gilt beim nächsten Öffnen.
  - **Passwortschutz:** **Passwort festlegen** (zweimal eingeben, mindestens 4 Zeichen). Danach öffnet sich Skriva erst nach Eingabe des Passworts. Nach 5 falschen Versuchen muss man 30 Sekunden warten. **Passwort ändern** und **Ausschalten** fragen nach dem aktuellen Passwort. Das Passwort wird nicht im Klartext gespeichert, nur als Prüfwert. Es schützt den Start über den HUB, die Mitschriften-Dateien selbst werden dadurch nicht verschlüsselt.
- **⋯-Menü:** App-Einstellungen, Nach Updates suchen, Installationsordner öffnen, Reparieren, Auf GitHub ansehen, Deinstallieren.
- **Reparieren:** Fehlen Programmdateien, zeigt die App **Reparatur nötig** und den Knopf **Reparieren**.
- **Ohne Internet** lässt sich eine vorhandene Installation trotzdem starten. Nur Installieren und Updates brauchen Internet.
- **Ordner:** Skriva liegt in `%LOCALAPPDATA%\HUB\apps\skriva` (vor der ersten Installation unter **Info → ändern** wählbar). Eine Installation des alten Mitschriften HUB wird beim ersten Start automatisch dorthin übernommen. Einstellungen und „im Browser“ gespeicherte Mitschriften liegen weiter in `%APPDATA%\Mitschriften`.
- **Deinstallieren** (**⋯ → Deinstallieren**) entfernt nur die Programmdateien, nicht deine Mitschriften.
- **Läuft gerade:** Geöffnete Apps erkennt der HUB und zeigt sie mit einem grünen **Läuft** (in der Liste, oben als Leiste und als grüner Punkt in der Seitenleiste). Statt **Öffnen** gibt es dann **Anzeigen** (holt das Fenster nach vorne) und **Beenden**. Ein zweites Fenster derselben App öffnet sich nicht. Updates und Feature-Änderungen fragen vorher, ob die App geschlossen werden darf.
- **Im Hintergrund (wie Steam):** Schließt du den HUB, läuft er im Infobereich unten rechts neben der Uhr weiter. Ein Klick auf das Symbol öffnet ihn wieder, ein Rechtsklick zeigt ein Menü: **HUB öffnen**, jede installierte App **starten** bzw. **anzeigen** und **beenden**, **Im Hintergrund weiterlaufen**, **Mit Windows starten** und **HUB beenden**. Unter **Über den HUB → Hintergrund** lässt sich das ebenfalls einstellen, dazu **Beim Starten einer App ausblenden**. Startest du HUB.exe ein zweites Mal, erscheint einfach der laufende HUB.
- **Diaplot:** Die zweite App im HUB, für Diagramme, Koordinatensysteme, Zeichnungen und beschriftete Bilder. Siehe [Diaplot](#diaplot-grafiken-gestalten-und-hineinziehen).
- **Beim ersten Start** zeigt Windows eventuell „Der Computer wurde durch Windows geschützt“, weil der HUB nicht signiert ist. Dann **Weitere Informationen → Trotzdem ausführen** klicken.

### Modernes Design
Das Feature **Modernes Design** gibt Skriva ein zweites Aussehen: weniger Text in der Kopfzeile (Planen, Nachschlagen und Werkzeuge als Symbole, Name beim Draufzeigen), mehr Rundungen, sanftere Farben, eine schwebende Format-Leiste und eine kurze Startseite. Alle Funktionen sind gleich geblieben, PDF-Export und Druck sehen aus wie immer.
- **Umschalten:** in Skriva mit **🎨** oben rechts, oder im HUB unter **Einstellungen → Design**. Beide Stellen bleiben gleich eingestellt.
- Wer beim klassischen Design bleiben will, lässt es einfach aus oder installiert das Feature gar nicht.

### Im Programm
- **Ordner öffnen** funktioniert wie gewohnt. Wählst du denselben Ordner wie früher, siehst du alle Mitschriften, Lern-Apps, Kalender und Einstellungen wieder.
- **PDF-Export:** Rechtsklick auf die Mitschrift → **⤓ Als PDF exportieren**. Es öffnet sich direkt ein Speichern-Dialog.
- **Links ins Internet** (z. B. EUR-Lex) öffnen sich im normalen Browser.
- **Größe und Position des Fensters** merkt sich das Programm.
- **Menüleiste:** **Alt** blendet sie ein, mit Neu laden, Zoom (Strg+Plus/Minus), Vollbild (F11) und den Bearbeiten-Befehlen.
- **Internet** wird nur für die schöne Formeldarstellung, Python und den Gesetze-Abruf gebraucht. Assembler und AVR-Simulator laufen ohne Internet.
- **F10 und F11** gehören im AVR-Simulator zum Schrittbetrieb. Ist der Simulator zu, schaltet F11 wie gewohnt auf Vollbild.

### Diaplot: Grafiken gestalten und hineinziehen
**Diaplot** ist die Grafik-App im HUB (unter **Alle Apps** installieren). Sie arbeitet mit Skriva zusammen:
- **◆ Diaplot an einer Grafik:** Diagramme, Koordinatensysteme, Grafiken (Grafik-Werkzeug), Zeichnungen und Bilder haben oben am Block den Knopf **◆ Diaplot**. Diaplot öffnet sich (der HUB startet es, falls nötig) mit genau dieser Grafik. Dort kannst du sie im Detail bearbeiten: Farben jeder Reihe, Werte an den Säulen, Datentabelle wie in Excel, Funktionsfarben, Formen mit Füllfarbe, Strichart, Deckkraft und abgerundeten Ecken, Text fett/kursiv, Bilder in Zeichnungen, Pfeile und Text auf Fotos. Bei **Live** erscheint jede Änderung sofort in der Mitschrift, sonst mit **↩ In Skriva übernehmen** (Strg+Enter). Ein türkiser Strich links am Block zeigt, dass er mit Diaplot verbunden ist.
- **Hineinziehen:** In Diaplot auf **⠿ In Mitschrift ziehen** (oder einen Eintrag aus **Meine Grafiken**) klicken und in die geöffnete Mitschrift ziehen. Ein farbiger Strich zeigt, wo der Block landet. Er ist danach ein normaler, bearbeitbarer Block.
- **Neues Diagramm in Diaplot:** Im **＋**-Menü **◆ In Diaplot gestalten** legt ein Diagramm an und öffnet es gleich in Diaplot.
- Beides gibt es nur in der Desktop-Version über den HUB. Ist Diaplot noch nicht installiert, öffnet sich der HUB auf der Diaplot-Seite.

## Kopfzeile
Oben läuft eine schlanke Kopfzeile über die ganze Breite. Die Funktionen sind in Menüs sortiert.
- **Links:**
  - **☰** klappt den Explorer ein und aus.
  - **📝 Neue Mitschrift** legt eine Mitschrift im gerade geöffneten Ordner an. Der kleine Pfeil **▾** daneben bietet **Neue Lern-App** und **Neuer Ordner**.
  - **⟳** liest den Ordner neu ein.
  - **🔔** zeigt fällige Lern-Apps.
- **Rechts die drei Menüs:**
  - **🗓 Planen:** 🧭 Catch-up (Lernplan und Timer), 📅 Kalender (Stundenplan).
  - **📚 Nachschlagen:** 📖 Lexikon, ⚖ Gesetze.
  - **🧰 Werkzeuge:** 🧮 Rechner, 🔢 Zahlensysteme, x= Gleichungen, 🐞 AVR-Simulator, 🔌 Arduino-Schaltung, ◫ PDF daneben, >_ Terminal.
- **Ganz rechts** steht der geöffnete Ordner. Ein Klick darauf wechselt ihn.

So bedienst du die Menüs:
- Ein Klick öffnet ein Menü. Ist eines offen, wechselst du mit der Maus einfach zum nächsten.
- Ein Klick daneben oder **Esc** schließt das Menü.
- Mit der Tastatur geht es auch: Menüknopf anwählen, dann **↓**, **↑** sowie **←**/**→** zum Nachbarmenü.
- Ist etwas aus einem Menü gerade offen, z. B. das Lexikon, ist der Menüknopf blau und der Eintrag mit **●** markiert.
- Die Tastenkürzel (z. B. Strg+Umschalt+L, Strg+Umschalt+G, Strg+Ö) funktionieren wie bisher und stehen im Menü daneben.

## Ordner und Dateien
Beim ersten Start wählst du mit **Ordner auswählen …** einen Ordner auf deinem PC, z. B. `Dokumente/Mitschriften`. Der Browser fragt einmal, ob das Programm ihn bearbeiten darf. Beim nächsten Start reicht ein Klick auf „Ordner „Mitschriften“ öffnen“.

- **Jede Mitschrift ist eine eigene Datei** mit der Endung `.mitschrift` im Ordner. Der Dateiname folgt der Überschrift. Alles wird automatisch gespeichert, wenige Augenblicke nach jeder Änderung.
- **Explorer einklappen:** **☰** ganz links in der Kopfzeile, **«** neben dem Suchfeld oder **Strg+Umschalt+E** klappt den Explorer zu einem schmalen Streifen ein. **»** klappt ihn wieder aus. Das Programm merkt sich die Einstellung.
- **Suche:** Das Feld oben im Explorer (oder **Strg+Umschalt+F**) durchsucht alle Ordner. Unter **Namen** stehen passende Ordner, Mitschriften und Dateien. Unter **Inhalt** stehen Mitschriften, Lern-Apps und Textdateien (z. B. `.txt`, `.py`, `.md`), in denen der Begriff vorkommt, mit Textausschnitt und Anzahl der Treffer. Groß- und Kleinschreibung sowie Umlaute sind egal: „ubung“ findet „Übung“. Mit ↑ ↓ und Enter öffnest du einen Treffer, und die Mitschrift springt zur ersten Fundstelle. Esc leert die Suche. PDFs und Bilder werden nur nach dem Namen durchsucht.
- **Explorer links:** zeigt den Ordner mit allen Unterordnern und Dateien. Mit ▸/▾ klappst du Ordner auf und zu, ein Klick auf eine Mitschrift öffnet sie. Beim Darüberfahren erscheinen **+** (neue Mitschrift in diesem Ordner), **✎** (umbenennen) und **🗑** (löschen). Mitschriften und Ordner lassen sich per Ziehen in einen anderen Ordner verschieben.
- **Ordneransicht** wie in Google Drive: Ein Klick auf einen Ordner zeigt seinen Inhalt als Kacheln, oben die Pfadleiste zum Zurückspringen. Dort gibt es „+ Mitschrift“, „+ Ordner“ und „Datei hinzufügen“. Dateien kannst du auch einfach aus dem Windows-Explorer oder Finder auf einen Ordner ziehen.
- **Andere Dateien** im Ordner (PDFs, Bilder, Word …) erscheinen ebenfalls und öffnen sich per Klick in einem neuen Tab.
- **Rechtsklick** auf eine Datei oder einen Ordner, im Explorer oder in der Ordneransicht, öffnet ein Menü mit Öffnen, Umbenennen und Löschen. Was es zusätzlich gibt, hängt von der Datei ab:
  - **Mitschriften:** **⤓ Als PDF exportieren** und **⚙ Dateieinstellungen**.
  - **Lern-Apps:** **⚙ Dateieinstellungen**.
  - **PDFs:** **PDF daneben öffnen** und **Im PDF-Editor bearbeiten**.
  - **Ordner:** **Neue Mitschrift hier**.
- Eine neue Mitschrift in einem Ordner bekommt den Ordnernamen als Fach vorgeschlagen.
- Was du außerhalb des Programms im Ordner änderst, erscheint, sobald du zum Programm zurückkehrst (oder mit ⟳).
- **Ordner wechseln:** Klick oben rechts in der Kopfzeile auf den Ordnernamen.

Firefox und Safari können keine Ordner auf dem PC öffnen. Dort (oder mit „Ohne Ordner im Browser arbeiten“) liegen die Mitschriften wie bisher nur im Browser. Wählst du später einen echten Ordner, bietet das Programm an, sie dorthin zu kopieren. Mitschriften aus der früheren Version werden beim ersten Öffnen eines Ordners zur Übernahme angeboten, jeweils in einen Ordner pro Fach.

## Aufbau einer Mitschrift
Jede Mitschrift beginnt mit **Fach**, **Überschrift** und **Datum** (heute ist schon eingetragen). Darunter fügst du Blöcke hinzu: Der runde **+**-Knopf unter der Mitschrift (oder **Strg+Umschalt+Enter**) öffnet eine Liste aller Elemente. Oben steht ein Suchfeld: Tippe z. B. „binär“, „wahr“ oder „bild“, wähle mit ↑ ↓ und füge mit Enter oder einem Klick ein. Esc schließt die Liste. Diese Elemente gibt es:

- **Text**: normal schreiben. Beim Schreiben erscheint eine Leiste für fett, kursiv, unterstrichen, Zwischenüberschrift, Listen und hoch-/tiefgestellt. Für markierten Text gibt es außerdem **Schrift** (Standard, Serif, ohne Serifen, Schreibmaschine, Handschrift), **Größe** (klein bis riesig), **A** (Schriftfarbe), **Markieren** (Hervorhebung in Gelb, Grün, Blau, Rosa, Orange oder Lila) und **⌫ Format** (entfernt die Formatierung wieder). „Standard“, „Normal“, „Automatisch“ und „Keine Markierung“ setzen einzelne Einstellungen zurück. Das gilt auch auf Karteikarten.
  - **Wortvorschläge (💡):** Beim Schreiben schlägt die App vor, wie das Wort weitergeht, grau direkt hinter dem Cursor. **Tab** übernimmt den Vorschlag. Gibt es mehrere, erscheint darunter eine kleine Liste: **↑ ↓** wählt, ein Klick übernimmt, **Esc** schließt. Nach einem Leerzeichen schlägt die App manchmal auch das nächste Wort vor, wenn du diese Wortfolge schon öfter geschrieben hast (z. B. „Die“ → „Photosynthese“).
    - Die Vorschläge kommen zuerst aus deinen eigenen Mitschriften und Lern-Apps im Ordner, dann aus den Begriffen im Lexikon und in den Erklärungsboxen (auch mehrteilige wie „Satz des Pythagoras“) und zuletzt aus einem Grundwortschatz mit Schulbegriffen. Je öfter du ein Wort benutzt, desto weiter oben steht es.
    - Das gilt überall, wo man normalen Text schreibt: Textblöcke, Erklärungsboxen, Randnotizen, Tabellenzellen, Karteikarten, Lexikon, Überschrift und andere Eingabefelder. In Python-Code, Formeln, im Taschenrechner, im Terminal und in Tabellen-Formeln (`=…`) bleibt es aus.
    - Mit **💡** in der Textleiste schaltest du die Vorschläge aus und wieder an.
- **Mathe-Formel**: Formeln in LaTeX-Schreibweise, die Knöpfe (Bruch, Wurzel, Summe, Integral, Matrix …) helfen dabei. Jede Zeile wird eine eigene Formel. Draufklicken zum Bearbeiten.
- **Zeichnung**: Stift, Linie, Pfeil, Rechteck, Kreis/Ellipse, Dreieck, Koordinatensystem und Text. Farbe, Strichstärke, Füllen, kariertes Papier, Höhe. Mit „Auswählen“ Formen verschieben, umfärben oder mit Entf löschen. Strg+Z macht rückgängig. Shift beim Ziehen ergibt Quadrat bzw. Kreis.

- **Tabelle**: startet mit 3 × 3 Zellen. Mit Tab springst du zur nächsten Zelle, in der letzten Zelle legt Tab eine neue Zeile an. Knöpfe für Zeile/Spalte einfügen oder löschen und für die hervorgehobene Kopfzeile.
  - **Rechnen wie in Excel:** Klickst du in eine Tabelle, erscheinen Spaltenbuchstaben (A, B, C …) und Zeilennummern (1, 2, 3 …). Die Kopfzeile ist Zeile 1. Beginnt eine Zelle mit `=`, ist sie eine Formel, z. B. `=B2*C2`, `=SUMME(D2:D5)` oder `=RUNDEN(MITTELWERT(B2:B9);2)`. Verlässt du die Zelle, steht dort das Ergebnis (grün hinterlegt). Klickst du wieder hinein, siehst du die Formel. Ändert sich eine Zahl, rechnen alle Formeln sofort neu.
  - **Bezüge per Klick:** Während du eine Formel tippst und gerade ein `=`, `(`, `;` oder Rechenzeichen eingegeben hast, fügt ein Klick auf eine andere Zelle ihren Namen ein. Ziehen mit der Maus fügt einen Bereich wie `B2:C5` ein. Enter bestätigt die Formel und springt eine Zeile tiefer.
  - **Σ Summe** setzt die Summe der Zahlen über der Zelle ein (oder links daneben, wenn darüber nichts steht). **ƒx Funktion** listet die Funktionen mit Beispiel.
  - **Funktionen:** SUMME, MITTELWERT, MIN, MAX, ANZAHL, ANZAHL2, PRODUKT, MEDIAN, STABW, RUNDEN, AUFRUNDEN, ABRUNDEN, GANZZAHL, ABS, WURZEL, POTENZ, REST, PI, LN, LOG, EXP, SIN, COS, TAN, WENN, UND, ODER, NICHT, ZÄHLENWENN, SUMMEWENN, MITTELWERTWENN, RANG, VERKETTEN, LÄNGE, GROSS, KLEIN. Die englischen Namen (SUM, AVERAGE, IF …) gehen auch. Argumente trennst du mit `;`. Kommazahlen schreibst du wie gewohnt mit Komma (`1,5`). Rechenzeichen: `+ - * / ^ %`, Vergleiche `= <> < > <= >=` und `&` zum Verbinden von Text.
  - Zahlen in Zellen dürfen deutsch (`1.234,5`), mit Prozent (`15 %`) oder Euro (`3 €`) geschrieben sein. Fehler erscheinen rot: `#DIV/0!` (Division durch 0), `#NAME?` (unbekannte Funktion), `#BEZUG!` (Zelle gibt es nicht), `#ZIRKEL!` (Formel verweist auf sich selbst), `#WERT!` (sonstiger Fehler).
  - Mehrere Zellen aus Excel oder LibreOffice kannst du mit Strg+V einfügen. Die Tabelle wächst dabei automatisch.
  - **Tabellen gestalten** (zweite Leiste, sobald du in die Tabelle klickst):
    - **Zellen markieren:** mit gedrückter Maus über mehrere Zellen ziehen oder erst eine Zelle anklicken und dann mit Umschalt+Klick die letzte. Ein Klick auf einen Spaltenbuchstaben (A, B …) oder eine Zeilennummer (1, 2 …) markiert die ganze Spalte oder Zeile.
    - **Füllfarbe ▾** und **Schrift ▾** färben Hintergrund und Text der markierten Zellen. Es gibt eine Farbpalette, „Keine Füllung“ bzw. „Automatisch“ und unter **Eigene** jede beliebige Farbe. **F** macht fett (nochmal klicken: normal).
    - **Ausrichtung ▾:** links, mittig, rechts sowie oben, vertikal mittig, unten. „Format der Zellen zurücksetzen“ entfernt Farben, Fett und Ausrichtung.
    - **⊞ Verbinden** macht aus den markierten Zellen eine große Zelle, über mehrere Spalten, mehrere Zeilen oder beides (z. B. „IBM PC AT“ über drei Spalten oder „Rechnerleistung“ über drei Zeilen). Steht in den anderen Zellen schon Text, wird er an die erste Zelle angehängt, es geht nichts verloren. Klickst du in eine verbundene Zelle, heißt der Knopf **⊟ Trennen**.
    - **Breite und Höhe:** Den rechten Rand eines Spaltenbuchstabens bzw. den unteren Rand einer Zeilennummer mit der Maus ziehen. Doppelklick auf den Rand stellt wieder automatisch ein. Unter **↔ Größe ▾** gibt es „Alle Spalten gleich breit“, „Auf Seitenbreite einpassen“ (wird die Tabelle zu breit, passt das alles wieder auf die Seite), automatische Breite und Höhe für markierte Spalten und Zeilen und „gleich hoch wie die erste“.
    - Formeln rechnen in gefärbten und verbundenen Zellen ganz normal. Eine verbundene Zelle heißt wie ihre erste Zelle oben links (z. B. `A4`). Fügst du Zeilen oder Spalten ein, wandern Farben, Größen und Verbindungen mit. Farben erscheinen auch im PDF und beim Drucken.
- **Koordinatensystem**: zeichnet Funktionsgraphen. Klicke hinein, dann erscheint die Eingabe.
  - Pro Zeile eine Funktion, z. B. `0,5x^2 - 2x + 1`, `2sin(x)`, `sqrt(x)`, `|x-3|` oder `e^x`. Die Funktionen heißen automatisch f, g, h … und bekommen je eine eigene Farbe. **＋ Funktion** (oder Enter) fügt eine weitere hinzu, bis zu acht.
  - Erlaubt sind `+ - * / ^`, Klammern, Kommazahlen, `pi` und `e`, Malpunkte darf man weglassen (`3x(x-1)`). Funktionen: sin, cos, tan (im Bogenmaß), arcsin, arccos, arctan, sqrt bzw. wurzel, abs, ln, log (Basis 10), exp, floor, ceil, round. Eine Funktion darf eine frühere benutzen, z. B. `g(x) = 2f(x)`.
  - **Punkte** trägst du so ein: `A(1|2); B(-3|0,5)`.
  - **Verschieben:** mit der Maus ziehen. **Zoomen:** Mausrad (beim Bearbeiten) bzw. Strg+Mausrad, oder die Knöpfe ＋ und −. Bei x von/bis und y von/bis stellst du den Bereich genau ein. **↕ Einpassen** passt den y-Bereich an die Graphen an, **1:1** macht die Einheiten auf beiden Achsen gleich groß, **Standard** springt auf −10 bis 10.
  - **Besondere Punkte** markiert Nullstellen, Hoch- und Tiefpunkte und den Schnittpunkt mit der y-Achse und schreibt die Werte unter das Bild (gerundet auf drei Stellen).
  - Fährst du mit der Maus über das Koordinatensystem, zeigt es für jede Funktion den y-Wert an dieser Stelle.
- **Diagramm**: Säulen, Balken, Linie, Kreis oder Punkte (Streudiagramm).
  - **Daten:** entweder **Eigene Werte** oder eine **Tabelle** aus derselben Mitschrift. Bei eigenen Werten schreibst du eine Zeile pro Kategorie und trennst die Werte mit `;`. Die erste Zeile enthält die Namen der Reihen, z. B. `; Einnahmen; Ausgaben`, dann `Jan; 120; 80`. Daten aus Excel kannst du direkt hineinkopieren.
  - **Aus einer Tabelle:** Die erste Spalte sind die Kategorien, die weiteren Spalten die Zahlenreihen, die Kopfzeile gibt die Namen. Auch Formel-Ergebnisse werden benutzt. Änderst du die Tabelle, ändert sich das Diagramm sofort mit. Steht über dem Diagramm schon eine Tabelle, wird sie beim Einfügen automatisch gewählt.
  - Dazu: Titel, Beschriftung der Achsen, Höhe und bei Säulen/Balken **gestapelt**. Ab zwei Reihen erscheint eine Legende. Fährst du mit der Maus über eine Säule, einen Punkt oder ein Kreisstück, siehst du den genauen Wert. Das Kreisdiagramm zeigt die erste Reihe mit Prozentangaben.
- **Grafik-Werkzeug** (📐): für Grafiken wie in Wirtschaft oder Mathe, z. B. Kostenvergleich mit kritischer Menge, Break-even oder Angebot und Nachfrage. Es öffnet sich ein eigenes Fenster: links die Einstellungen, rechts die Vorschau. **Fertig** oder Esc schließt es, alles ist sofort gespeichert. Später öffnet **✎ Grafik bearbeiten** (oder ein Doppelklick auf die Grafik) es wieder.
  - **Vorlagen:** Kostenvergleich (kritische Menge), Gewinnschwelle, Angebot und Nachfrage, Funktionen (Schule) und Leer. Am schnellsten passt du eine Vorlage an.
  - **Allgemein:** Überschrift als farbiges Band, Hintergrundfarbe, Rahmen, Format (2:1 bis quadratisch) und Schriftgröße.
  - **Achsen:** Stil „Wirtschaft“ (Achsen links und unten) oder „Mathe“ (durch den Ursprung), Bereich und Schrittweite der Zahlen, Achsennamen wie „€/Jahr“ und „Kopien/Jahr“, Gitter, Pfeile.
  - **Funktionen:** Term mit Tausenderpunkt und Dezimalkomma, z. B. `4.000 + 0,02x`. Dazu Beschriftung, Farbe, Strichstärke, Linienart (durchgezogen, gestrichelt, gepunktet) und auf Wunsch nur ein Abschnitt (von/bis). In allen Beschriftungen ergibt `K_A` ein tiefgestelltes A, `K_{fix}` mehrere tiefgestellte Zeichen und `x^2` ein hochgestelltes. Die Beschriftung ziehst du in der Vorschau mit der Maus an ihren Platz.
  - **Schnittpunkte:** zweier Funktionen oder mit der x-Achse (Nullstellen). Sie werden selbst berechnet und auf Wunsch mit gestrichelten Hilfslinien zu den Achsen, einem Punkt und einer Beschriftung gezeigt. `{x}` und `{y}` setzen die Koordinaten ein, z. B. `S({x}|{y})`. „x-Wert fett auf der Achse“ hebt z. B. die kritische Menge hervor.
  - **Flächen und Schraffur:** zwischen zwei Funktionen oder einer Funktion und der x-Achse, von x bis x, schraffiert (/// oder \\\), eng schraffiert, kariert oder gefüllt, in jeder Farbe. „zwischen Schnittpunkten“ setzt die Grenzen automatisch.
  - **Kästen und Pfeile:** Ein Kasten „Werte bei x“ rechnet die Funktionswerte selbst aus, z. B. K<sub>A</sub>(150.000) = 7.000. Oder ein eigener Text. Der Pfeil zeigt auf eine Kurve bei einem x-Wert oder auf einen beliebigen Punkt. Kästen verschiebst du mit der Maus.
  - Außerdem **Punkte** (z. B. `A`, mit Hilfslinien) und **senkrechte oder waagrechte Linien** (z. B. Fixkosten oder eine Kapazitätsgrenze).
  - In der Vorschau verschiebt Ziehen auf einer freien Stelle den Ausschnitt, das Mausrad zoomt. Unten stehen die Werte an der Mausposition. ↶ und ↷ (Strg+Z / Strg+Y) machen Schritte rückgängig.
  - **⬇ PNG** speichert ein scharfes Bild, **⬇ SVG** eine verlustfrei skalierbare Grafik, **⧉ Kopieren** legt das Bild in die Zwischenablage, z. B. für Word oder PowerPoint.
- **Bild**: Bild auswählen, auf die Seite ziehen oder mit Strg+V einfügen (auch direkt in einen Textblock). Größe wählbar (klein, halb, groß, volle Breite), Bildunterschrift optional. Große Fotos werden automatisch verkleinert, damit der Speicher reicht.

- **Erklärungsbox**: farbige Box für Definition, Merke, Beispiel oder Wichtig, mit Begriff und Erklärung. In die Erklärung kannst du auch **Formeln** und **Bilder** setzen. Fahre mit der Maus über die Box, dann erscheinen rechts oben **∑** und **🖼**.
  - **∑ Formel** (oder Strg+M) öffnet ein Feld für LaTeX, z. B. `a^2+b^2=c^2` oder `\frac{1}{2}`, mit Vorschau. Enter fügt die Formel an der Schreibstelle ein. Ein Klick auf eine Formel bearbeitet oder entfernt sie.
  - **🖼 Bild** wählt ein Bild aus. Bilder kannst du auch mit Strg+V einfügen oder in die Box ziehen. Ein Klick auf ein Bild stellt die Größe ein (klein, mittel, ganze Breite) oder entfernt es.
- **Inhaltsverzeichnis**: wird oben eingefügt und füllt sich selbst aus den Zwischenüberschriften (Knopf „H“ im Text) und den Erklärungsboxen. Ein Klick springt hin. Auf Wunsch listet es auch die anderen Mitschriften desselben Fachs auf.

## Speicher sparen
Mitschriften, Lern-Apps, Lexikon und Kalender werden **komprimiert** gespeichert. Inhalt und Funktionen bleiben genau gleich, die Dateien sind aber meist 60 bis 90 % kleiner. Bilder werden dabei nicht verändert, nur platzsparender abgelegt. Im Browser-Speicher (ohne Ordner) passt so deutlich mehr hinein.
- Ältere, unkomprimierte Dateien öffnet die App weiterhin. Sie werden beim nächsten Speichern automatisch komprimiert.
- **🗜 Speicher** in der Ordneransicht zeigt, wie viele Dateien es gibt und wie groß sie zusammen sind. **Jetzt alle Dateien komprimieren** packt auf einmal alle Dateien im Ordner und prüft dabei jede einzeln. Ist der Inhalt nach dem Packen nicht exakt gleich, bleibt die Datei ungepackt.
- Wer die Dateien mit einem Texteditor oder einem anderen Programm lesen möchte, entfernt dort den Haken bei „komprimiert speichern“ und klickt **Alle Dateien entpacken**. Danach ist alles wieder normales JSON.
- Komprimierte Dateien öffnet nur diese (oder eine neuere) Version von Mitschriften. Nötig ist ein aktueller Chrome, Edge oder Firefox.

## Seitenformat und Dateieinstellungen
Jede neue Mitschrift ist im Format **A4**. Die Seite im Programm ist genau so breit wie die Seite im PDF, Zeilen brechen also gleich um. Graue gestrichelte Linien mit „Seite 2“, „Seite 3“ … zeigen, wo im PDF eine neue Seite beginnt. Zeichnungen, Formeln, Tabellen, Bilder und Boxen werden nicht zerteilt, sondern rutschen ganz auf die nächste Seite.

**⚙ Dateieinstellungen** findest du per Rechtsklick auf die Datei im Explorer oder in der Ordneransicht:
- **Seitenformat:** A4, A5, A3, B5, US Letter oder US Legal, jeweils im **Hochformat** oder **Querformat**. Eine kleine Vorschau zeigt die Form und die Schreibfläche, und du siehst, wie viele Seiten die Mitschrift gerade hat. Nach „Übernehmen“ passen sich Seitenbreite, Seitenlinien und das PDF sofort an. Das Format wird in der Datei gespeichert.
- **Komprimierung** nur für diese Datei:
  - wie in „🗜 Speicher“ eingestellt (Standard),
  - immer komprimieren,
  - nicht komprimieren, dann bleibt die Datei mit einem Texteditor lesbar.

  Darunter stehen die aktuelle Größe und ob die Datei gerade komprimiert ist.

Bei Lern-Apps gibt es nur die Komprimierung.

Bestehende Seitenumbrüche aus älteren Mitschriften bleiben erhalten. Im Einfügen-Menü gibt es den Seitenumbruch nicht mehr. Beim Schreiben erzwingt **Strg+Enter** weiterhin eine neue Seite.

## Randnotizen
Randnotizen gibt es nur, wenn du sie willst: Fahre mit der Maus über einen Block und klicke oben rechts auf **+ Randnotiz**. Dann erscheint rechts daneben ein Heftrand zum Schreiben. Löschst du den Text wieder, verschwindet auch der Rand. Randnotizen kommen mit ins PDF.

## Begriffe verlinken
Im Text ein Wort markieren und **🔗 Verlinken** drücken. Dann wählst du das Ziel:
- eine **neue Erklärungsbox** für diesen Begriff (wird direkt darunter angelegt),
- eine vorhandene Erklärungsbox,
- eine Zwischenüberschrift dieser Mitschrift oder
- eine **andere Mitschrift**.

Verlinkte Begriffe sind gepunktet unterstrichen. Fährst du mit der Maus darüber, erscheint die Erklärung. Ein Klick springt zum Ziel. Um einen Link wieder zu entfernen, den Begriff markieren und **Link weg** drücken. Mit Umschalt+Klick kannst du in einen Link hineinklicken, um den Text zu bearbeiten. Im PDF funktionieren Links innerhalb der Mitschrift, also Inhaltsverzeichnis und Begriffe, ebenfalls.

Blöcke lassen sich mit ↑ ↓ verschieben und mit ✕ löschen.

## Werkzeuge (schwebende Fenster)
Die Werkzeuge startest du über das Menü **🧰 Werkzeuge** in der Kopfzeile: **🧮 Rechner**, **🔢 Zahlensysteme** und **x= Gleichungen**. Jedes öffnet sich als kleines Fenster im Vordergrund, über der Mitschrift. So bleibt die ganze Breite für deine Mitschrift frei.
- **Verschieben:** an der Titelleiste ziehen.
- **Größe ändern:** an der Ecke unten rechts oder am linken, rechten oder unteren Rand ziehen.
- **– Einklappen:** nur die Titelleiste bleibt stehen. Ein Doppelklick auf die Titelleiste geht auch, **▢** klappt wieder aus.
- **✕ Schließen.** Ein erneuter Klick auf den Eintrag im Menü schließt das Fenster ebenfalls, wenn es vorne liegt, sonst holt er es nach vorne.
- Mehrere Werkzeuge können gleichzeitig offen sein. Ein Klick in ein Fenster holt es nach vorne.
- Position, Größe und welche Fenster offen sind, merkt sich das Programm.

### ⚡ Ergebnis beim Markieren
Markierst du in einer Mitschrift eine Rechnung, Gleichung oder Festkomma-Aufgabe, erscheint das Ergebnis sofort in einer kleinen Blase neben der Markierung. Den Taschenrechner musst du dafür nicht öffnen.

Das wird erkannt:
- **Rechnungen** wie `10 / 2^4` (= 0,625), `-9,75*2^3` (= −78), `sqrt(16) + 2` oder `17 mod 5`.
- **Gleichungen** wie `3x + 5 = 20` (⇒ x = 5) oder `x² − 5x + 6 = 0` (beide Lösungen). Formeln mit Buchstaben wie `E = m·c²` werden nach der ersten passenden Variable umgestellt.
- **Nachrechnen:** Steht schon ein Ergebnis da, z. B. `-9,75*2^3 = -78` oder `01001110 = 78`, prüft die Blase es und zeigt „stimmt ✓“ oder „falsch ✗“.
- **Festkomma Qm.n** (m Vorkommabits inklusive Vorzeichen, n Nachkommabits, Zweierkomplement mit m+n Bits):
  - Bits → Dezimal, z. B. `Q2.4: 001010` → 0,625 (10 / 2⁴) oder `Q5.3: 10110010` → −9,75.
  - Dezimal → Bits, z. B. `-9,75 Q5.3` → 10110010, mit Rechenweg: −9,75 · 2³ = −78, 78 = 01001110, NOT = 10110001, +1 = 10110010.
  - Bei nicht exakt darstellbaren Zahlen wird gerundet und der Fehler angezeigt, z. B. `Q1.6: 0,1171875` → 7,5 → 8 → 0001000. Liegt die Zahl außerhalb des Bereichs, steht dort „nicht darstellbar“ mit dem gültigen Bereich.
  - Steht dein Ergebnis schon dahinter (`Q2.4: 001010 = 0,625` oder `… -> 0001000`), wird es geprüft.
- **Binär und Hex:**
  - `10110010` → 178, im Zweierkomplement −78, Hex B2.
  - `0x4E` → 78.
  - `NOT 01001110` → 10110001.
  - `2K 01001110` → Zweierkomplement.

In der Blase:
- **⧉** kopiert das Ergebnis.
- **↳** schreibt es direkt hinter die Markierung, z. B. „ = 0,625“ oder „ ⇒ x = 5“.
- **✕** oder **Esc** schließt sie.

Normaler Text löst nichts aus. Ein- und ausschalten kannst du die Funktion im Menü **🧰 Werkzeuge → ⚡ Ergebnis beim Markieren**.

Die Funktionen der Fenster sind dieselben wie bisher:

- **Taschenrechner**: z. B. `2^10 + sqrt(16)`, `sin(30)`, `5!`, `17 mod 5`. Grad/Bogenmaß umschaltbar, Verlauf anklickbar. „In Mitschrift einfügen“ schreibt Rechnung und Ergebnis in den Text.
- **Schriftlicher Rechenweg** (Häkchen unter dem Rechner): zeigt bei `a + b (+ c …)`, `a − b`, `a · b` und `a : b` das schriftliche Verfahren wie im Heft, mit Überträgen, Teilprodukten bzw. Divisionsschritten, auch mit Kommazahlen. Längere Ausdrücke wie `2 + 3 · (4 − 1)^2` werden Schritt für Schritt nach Punkt-vor-Strich ausgerechnet. Ist das Häkchen gesetzt, fügt „In Mitschrift einfügen“ den Rechenweg mit ein. Den Doppelpunkt kannst du auch als Geteilt-Zeichen tippen (`735:5`).
- **Gleichungen** (Fenster **x= Gleichungen**): Gleichung eingeben, z. B. `2(x − 3) = x + 4` oder `E = m·c²`, und wählen, nach welcher Variable aufgelöst werden soll. Der Rechenweg steht Zeile für Zeile untereinander, am „=“ ausgerichtet, mit der Umformung rechts daneben (z. B. „| − 5“, „| : 3“, „| √“). Das Ergebnis ist doppelt unterstrichen, bei Zahlenergebnissen folgt eine Probe. Es klappt mit:
  - Formeln umstellen nach jeder Variable (v = s/t nach t, E = m·c² nach c, s = ½at² + v₀t nach a), inklusive Bedingungen wie „m ≠ 0“,
  - linearen Gleichungen mit x auf beiden Seiten, Klammern und Brüchen, auch mit Buchstaben (a·x + b = c·x),
  - quadratischen Gleichungen über die pq-Formel bzw. Ausklammern oder Wurzelziehen,
  - allem anderen mit nur einer Variable näherungsweise.

  „In Mitschrift einfügen“ übernimmt den kompletten Rechenweg ins Dokument.
- **Zahlensysteme**: Binär, Oktal, Dezimal, Hex und jede Basis von 2 bis 36, auch mit Nachkommastellen. Wie im Skript gliedern Punkte nur (1001.1010), das Komma trennt die Nachkommastellen. Binärzahlen werden in 4er-Blöcken mit führenden Nullen gezeigt (0011, 0100.0111), negative Zahlen als Zweierkomplement (−10 → 1111.0110). Unter „Rechenweg“ steht die Division mit Rest bzw. die Stellenwert-Rechnung, die man auch mit einfügen kann.
- **Rechnen in Zahlensystemen** (im Fenster **🔢 Zahlensysteme** weiter unten): Basis wählen und eine Rechnung eingeben, z. B. `1001.1010 + 0011.0110`, `110.1110 − 1.0111`, `1100 · 1101` oder `100.0010 : 11`. Du bekommst den schriftlichen Rechenweg wie im Skript (Zeilen A, B, Merker, Ergebnis, dahinter die Dezimalwerte) und eine Probe in den anderen Systemen. Punkte gliedern die Zahl nur, Nachkommastellen kommen nach einem Komma (`1101,001`). Mehrere Summanden gehen auch.
  - Mit dem Häkchen **Zweierkomplement** und einer Wortbreite (4 bis 32 Bit) rechnest du mit negativen Zahlen: `27 − 9`, `−7 · −3`, `−287 − 123`. Gezeigt werden Umwandeln, Invertieren, Eins addieren, die Addition bzw. Multiplikation der Bitmuster, das Abschneiden an der Bit-Grenze und die Rückumwandlung. Bei einem Überlauf gibt es einen Hinweis. Eine einzelne Zahl wie `−67` wird ins Zweierkomplement umgewandelt, ein Bitmuster wie `1011.1101` (Basis 2) zurück ins Dezimalsystem.
- **Zahlensystem-Tabelle** (ganz unten im Fenster **🔢 Zahlensysteme** oder über **Zahlentabelle** im +-Menü): Bereich und Spalten wählen (Dezimal, Binär, Oktal, Hex, Zweierkomplement, eigene Basis) und als normale, bearbeitbare Tabelle einfügen. Vorlagen wie im Skript: Binär ↔ Oktalziffer, Binär ↔ Hexziffer, Zweierkomplement 4 Bit, Zweierpotenzen.

## Logiktabellen

**Logiktabelle** erzeugt eine Wahrheitstabelle aus einer Funktionsgleichung, z. B. `Z = (¬A ∧ B) ∨ (A ∧ ¬B)`. Schreibweisen: `∧ & · AND` oder einfach `AB`, `∨ | + OR`, `¬ ! ~ NOT` oder `A'`, `⊕ XOR`, `NAND`, `NOR`, `→` und `↔`. Die Zeichen gibt es auch als Knöpfe. Mehrere Gleichungen in eigenen Zeilen gehen auch, z. B. für eine Schaltungsanalyse mit Hilfsgrößen (`X1 = ¬A`, `X2 = X1 ∧ B`, …, `Z = X2 ∨ X4`, `Ü = A ∧ B`).

Oben im Block stellst du ein, was angezeigt wird: Zwischenschritte (eine Spalte pro Teilausdruck), DNF und KNF, die vereinfachte Form und das KV-Diagramm (für 2 bis 4 Eingänge, die Blöcke der vereinfachten Form sind farbig markiert). Die Schreibweise lässt sich zwischen ∧ ∨ ¬ und · + mit Überstrich umschalten. Mit „Ausgang von Hand“ trägst du nur die Eingänge ein und klickst die Werte des Ausgangs an, daraus entstehen DNF, KNF, Minimalform und KV-Diagramm. Bis zu 6 Eingänge sind möglich.

## Python-Code

**Python-Code** fügt einen Code-Block mit Zeilennummern und farbiger Hervorhebung ein. Beim Tippen erscheinen Vorschläge (Schlüsselwörter, eingebaute Funktionen, eigene Namen aus dem Code und nach `math.`, `random.` usw. die passenden Funktionen). Mit ↑ ↓ auswählen, Enter oder Tab übernimmt, Esc schließt, Strg+Leertaste öffnet die Vorschläge von Hand.

**Codeblöcke als Vorlage:** Tippst du am Anfang einer Zeile `for`, `while`, `if`, `def`, `class`, `try`, `with` oder `match`, schlagen die Vorschläge mit dem grünen **{ }** fertige Blöcke vor, z. B. „for-Schleife mit range“, „if / else“, „if / elif / else“, „Funktion“, „try / except“ oder „Datei lesen“. Deutsche Wörter gehen auch: `schleife`, `wenn`, `funktion`, `klasse`, `fehler`, `datei`, `eingabe`. Fährst du mit der Maus über eine Vorlage, siehst du den Code. Nach dem Einfügen ist das erste Feld markiert (z. B. `bedingung`). Tippe einfach drüber, **Tab** springt zum nächsten Feld, nach dem letzten Feld steht der Cursor am Ende des Blocks. Die Einrückung passt sich an die Zeile an, in der du gerade bist. Tab rückt ein, Umschalt+Tab rückt aus, nach einem Doppelpunkt wird die nächste Zeile automatisch eingerückt, Klammern und Anführungszeichen werden automatisch geschlossen.

**▶ Ausführen** (oder Strg+Enter) startet den Code. Alles, was mit `print` ausgegeben wird, erscheint direkt unter dem Code, Fehler rot mit Zeilennummer. Läuft ein Programm endlos, hält **■ Stopp** es an. Benutzt der Code `input()`, erscheint ein Feld „Eingaben“, in das du die Antworten vorher einträgst (eine pro Zeile). Die letzte Ausgabe wird mit der Mitschrift gespeichert und erscheint auch im PDF. Python läuft direkt im Browser (Pyodide). Beim ersten Ausführen wird es aus dem Internet geladen, das dauert ein paar Sekunden. Bibliotheken wie `math`, `random` oder `numpy` funktionieren, Fenster wie `matplotlib.pyplot.show()` nicht.

**Dateien:** Über + → **Datei** legst du einen Datei-Block an, z. B. `words.txt`. Oben steht der Dateiname, darunter der Inhalt. ⬆ lädt eine Textdatei vom PC, ⬇ speichert den Inhalt als echte Datei. Mit ▾ oder einem Klick auf 📄 klappst du den Inhalt ein, dann siehst du nur noch Icon und Namen. Python-Blöcke derselben Mitschrift können diese Datei wie eine normale Datei benutzen, z. B. mit `open("words.txt")`, `for zeile in open("words.txt")` oder `open("words.txt", "a")`. Auch Unterordner wie `daten/werte.csv` gehen.
- Python sieht dabei **nur die Datei-Blöcke dieser Mitschrift** (auf Karteikarten die der jeweiligen Seite) und keine Dateien auf deinem PC. `os.listdir(".")` zeigt genau diese Dateien.
- Schreibt Python in eine vorhandene Datei, wird der Block nach dem Ausführen aktualisiert. Legt Python eine neue Datei an, erscheint sie als neuer Datei-Block unter dem Code. Unter der Ausgabe steht jeweils, was sich geändert hat.
- Im PDF erscheint ein Datei-Block als Kasten mit Name und Inhalt.

## AVR-Assembler (ATmega328P / Arduino Uno)
Über + → **AVR-Assembler** fügst du einen Assembler-Block ein. Er funktioniert wie der Python-Block, nur für den ATmega328P (der Chip auf dem Arduino Uno, 16 MHz). Die Schreibweise ist die von **Microchip Studio** (AVRASM2), du kannst Programme also hin und her kopieren.
- **Beispiel …** (sichtbar, wenn der Block aktiv ist) setzt ein fertiges Programm ein: Grundgerüst, LED blinken mit Warteschleife, LED blinken mit Timer1-Interrupt, serielle Ausgabe, Taster schaltet LED, 16-Bit-Addition und die **Vorlage der Vorlesung mit `init.inc`**.
- **Farben und Vorschläge:** Befehle, Register, Direktiven, Zahlen, Marken und Namen wie `PORTB` oder `DDB5` sind farbig. Beim Tippen erscheinen passende Befehle, Register, I/O-Namen und eigene Marken. Mit ↑ ↓ auswählen, Enter oder Tab übernimmt, Strg+Leertaste öffnet die Liste von Hand.
- **Befehlshilfe:** Unter dem Code steht zum Befehl in der aktuellen Zeile, was er tut, welche Flags er ändert und wie viele Takte er braucht, z. B. `LDI Rd, K – Konstante laden (r16–r31) · Takte: 1`.
- **Eingebaut:** alle Befehle des ATmega328P, `m328pdef.inc` mit allen Register-, Bit- und Vektornamen (`.include "m328pdef.inc"` darf drinstehen), die Bibliothek **`init.inc`** aus der Vorlesung (`.include "init.inc"` legt den Stapel an und bringt das Unterprogramm `waitMs` mit), `.def`, `.equ`, `.set`, `.org`, `.cseg`/`.dseg`/`.eseg`, `.db`, `.dw`, `.byte`, `.macro` mit `@0`…`@9`, `.if`/`.ifdef`/`.else`/`.endif`, `#define`, Ausdrücke mit `low()`, `high()`, `<<`, `|`, `&`, `+`, `*` usw. sowie `PC`.

**▶ Ausführen** (oder Strg+Enter) übersetzt das Programm und lässt es im Simulator laufen, bis es fertig ist (Endlosschleife wie `ende: rjmp ende`, `break`) oder höchstens die eingestellte Zeit (rechts in der Ausgabe, Standard 1 s simulierte Zeit). Darunter steht:
- bei Fehlern jede Zeile mit Nummer und einer verständlichen Erklärung, z. B. „LDI: Register r5 geht hier nicht – nur r16–r31“. Ein Klick auf die Meldung springt zur Zeile.
- sonst Programmgröße, Laufzeit in Takten und Zeit, alle Register ungleich 0, SREG, SP/X/Y/Z, die benutzten Ports, ob die LED „L“ an Pin 13 leuchtet, der **Pin-Verlauf** (wann welcher Ausgang umgeschaltet hat, mit Frequenz) und die **serielle Ausgabe**.
- **∞ endlos** (in der Auswahl rechts über der Ausgabe) lässt das Programm wie auf dem echten Arduino in Echtzeit weiterlaufen, bis du **■ Stopp** drückst. Eine Endlosschleife wie `ende: rjmp ende` beendet den Lauf dann nicht, eine LED bleibt also dauerhaft an. Die Ausgabe (Ports, LED „L“, serielle Ausgabe) und die Schaltungs-Vorschau im Block zeigen dabei laufend den aktuellen Stand.
- Benutzt das Programm den seriellen Empfang (`RXEN0`), erscheint ein Feld **Serielle Eingabe**. Der Text wird dem Programm über USART0 geschickt.

**⤓ HEX** speichert das übersetzte Programm als Intel-HEX-Datei, die du z. B. mit avrdude oder Microchip Studio auf einen echten Arduino laden kannst.

### ⚡ Flashen auf den echten Arduino
**⚡ Flashen** im Assembler-Block lädt das Programm auf einen echten Arduino Uno, genau wie das Externe Tool „flashen“ (`program.bat`) in Microchip Studio. Im Feature „AVR-Assembler & Arduino“ ist dafür avrdude 8.3 mit der `avrdude.conf` aus der Vorlesung enthalten, du musst nichts nach `C:\avrtools` kopieren.
- Auf dem echten Arduino läuft ein geflashtes Programm immer endlos, solange er Strom hat, auch nach dem Abziehen vom PC (z. B. an einer Powerbank). Damit es nicht über das Programmende hinausläuft, gehört ans Ende eine Endlosschleife wie `ende: rjmp ende`.
- Arduino per USB einstecken und **⚡ Flashen** drücken. Das Programm sucht die angeschlossenen Boards selbst und wählt den Arduino aus (z. B. „Arduino Uno (COM3)“ oder „USB-SERIAL CH340 (COM5)“). Ist keiner zu sehen, hilft **⟳ Suchen**. Unter „anderer Port …“ kannst du einen COM-Port von Hand eingeben.
- **Baudrate:** 115200 für den Uno (wie in `program.bat`), 57600 für einen alten Nano. Unter **Weitere Einstellungen** stehen Programmer (`arduino`) und Prozessor (`m328p`). Die Einstellungen werden gemerkt.
- Während des Flashens läuft die Ausgabe von avrdude mit. Danach steht grün „Fertig … geschrieben und geprüft“ oder rot, was schiefging, mit einem Tipp (z. B. falscher Port, Port belegt durch einen offenen seriellen Monitor, falsche Baudrate).
- **📄 Logfile** zeigt die Ausgabe des letzten Flashens, wie „Logfile des Flashens“ in Microchip Studio.
- Hat das Programm Fehler, wird nicht geflasht, sondern die Fehler werden wie bei ▶ Ausführen angezeigt.
- In der Browser-Version geht Flashen nicht. Dort bietet der Knopf die HEX-Datei und den passenden avrdude-Befehl zum Kopieren an.

### 🐞 Simulator (wie in Microchip Studio)
**🐞 Simulator** im Block (oder **🧰 Werkzeuge → 🐞 AVR-Simulator**) öffnet ein großes, verschiebbares Fenster zum Debuggen. Gibt es mehrere Assembler-Blöcke in der Mitschrift, wählst du oben rechts im Quelltext-Bereich aus, welcher simuliert wird.
- **Steuerung** mit denselben Tasten wie in Microchip Studio:
  - **▶ Weiter (F5):** läuft bis zum nächsten Haltepunkt. **⏸ (Umschalt+F5)** hält an.
  - **⤵ Schritt (F11):** genau ein Befehl, auch in Unterprogramme hinein.
  - **↷ Über (F10):** wie F11, ein `call`/`rcall` wird aber in einem Rutsch ausgeführt.
  - **⤴ Raus (Umschalt+F11):** läuft bis zum `ret` des aktuellen Unterprogramms.
  - **⟲ Neustart (Strg+Umschalt+F5):** übersetzt neu und beginnt von vorn. Hast du den Code im Block geändert, erinnert dich ein gelber Hinweis daran.
  - **Tempo:** Echtzeit (eine simulierte Sekunde dauert eine Sekunde, gut für Blinken), so schnell wie möglich oder Zeitlupe (man sieht jeden Schritt).
  - **Takt:** 16, 8 oder 1 MHz.
- **Quelltext / Disassembly:** Die gelbe Zeile mit ➜ ist der nächste Befehl. Neben jeder Zeile steht die Flash-Adresse, in der Disassembly auch der Maschinencode. Ein Klick links neben eine Zeile (oder auf die Zeilennummer im Block, oder F9) setzt einen roten **Haltepunkt**. Haltepunkte werden mit der Mitschrift gespeichert.
- **Prozessor:** PC, SP, X/Y/Z, SREG als Häkchen (I T H S V N Z C), Taktzähler und **Stoppuhr** (Klick setzt sie auf 0, so misst du z. B. die Dauer einer Warteschleife), dazu R00–R31. Was sich beim letzten Schritt geändert hat, ist rot. Ein Klick auf einen Wert ändert ihn (z. B. `0x3F`, `200` oder `0b1010`).
- **I/O:** oben die **Pins** des Arduino Uno (D0–D13, A0–A5). Ausgänge leuchten rot bei 1. Eingänge klickst du an, um einen Taster zu simulieren: offen (Pull-up gilt) → 0 (Taster gegen GND gedrückt) → 1 → offen. Darunter alle Register von PORTB/C/D, Timer 0/1/2, USART0, externe Interrupts, ADC (mit Schiebereglern für die Spannung an A0–A5), EEPROM und CPU, jeweils Hex-Wert und einzelne Bits. Ein Klick auf ein Bit setzt oder löscht es.
- **Speicher:** Datenspeicher (Register, I/O, SRAM; der Stapel ist blau, SP dunkelblau), Flash und EEPROM als Hex-Ansicht.
- **Seriell:** der serielle Monitor mit Baudrate. Unten kannst du Text an das Programm schicken.
- Simuliert werden Prozessor mit genauen Taktzahlen, Interrupts, Ports mit Pull-ups, Timer 0/1/2 (alle Modi), USART, ADC, EEPROM, externe und Pin-Change-Interrupts, SPI und Watchdog. Der Simulatorkern ist avr8js (MIT-Lizenz), offline eingebaut.

### 🔌 Arduino-Schaltung (Steckbrett, Bauteile, Kabel)
**🔌 Schaltung** im Assembler-Block (oder **🧰 Werkzeuge → 🔌 Arduino-Schaltung**) öffnet ein großes Fenster mit einem Arduino Uno. Dort baust du eine Schaltung auf und lässt sie mit dem Programm aus dem Block laufen. Die Schaltung wird im Block gespeichert, jeder Block hat seine eigene. Ist das Fenster leer, setzt **Block mit Beispiel einfügen** ein fertiges Beispiel ein (Steckbrett, Taster, Widerstand, LED und passendes Programm).
- **Bauteile** (links): LED in Rot, Grün, Gelb, Blau und Weiß, RGB-LED, Widerstand (Wert frei wählbar, mit Farbringen), Taster, Schalter, Potentiometer, 7-Segment-Anzeige (gemeinsame Kathode oder Anode), Summer und Steckbrett. Anklicken setzt das Bauteil auf einen freien Platz, ziehen legt es genau dort ab.
- **Bearbeiten:** Bauteile verschieben (sie rasten im 2,54-mm-Raster ein), **R** oder ⟳ dreht, **Entf** löscht, **Strg+Z / Strg+Y** macht rückgängig und wiederholt. Rechts stehen die Eigenschaften des gewählten Bauteils (Name, Farbe, Widerstandswert usw.) und im Betrieb die Messwerte (Strom, Spannung).
- **Kabel:** von Pin zu Pin ziehen. Oder einen Pin anklicken, mit Klicks Knickpunkte setzen und den Ziel-Pin anklicken (Esc bricht ab). Die Kabelfarbe stellst du rechts ein.
- **Steckbrett:** wie ein echtes. In jeder Spalte sind die Löcher a–e miteinander verbunden und ebenso f–j. Die Schienen + und − laufen über die ganze Länge. Steckt ein Bauteil im Steckbrett, ist es mit dieser Spalte verbunden.
- **Ansicht:** Mausrad zoomt, eine leere Fläche ziehen verschiebt die Ansicht, ⤢ zeigt alles. Fährst du über einen Pin, leuchtet alles grün, was damit verbunden ist, und du siehst die Spannung, z. B. „D2 = PD2 · 5,00 V · Eingang mit Pull-up“.
- **Betrieb:** **▶ Start** lässt das Programm des gewählten Blocks laufen (Tempo wie im Simulator, Echtzeit ist Standard). LEDs leuchten je nach Strom heller oder dunkler, PWM wird gedimmt dargestellt, die 7-Segment-Anzeige zeigt die Ziffer und der Summer piept hörbar (🔊 schaltet den Ton aus). Taster hältst du mit der Maus gedrückt, Schalter klickst du um, am Poti ziehst du den Knopf oder drehst mit dem Mausrad, die Spannung landet am ADC. Die Reset-Taste auf der Platine startet das Programm neu. **🐞 Debugger** öffnet zusätzlich den Simulator: Schrittbetrieb und Haltepunkte wirken dann auch auf die Schaltung.
- **Warnungen** (roter Balken) zeigen typische Fehler wie im echten Labor: LED ohne Vorwiderstand („würde durchbrennen“), Pin überlastet (mehr als 40 mA) und Kurzschluss zwischen 5V und GND. Ein nicht angeschlossener Eingang ohne Pull-up zeigt beim Drüberfahren „offen“.
- Gerechnet wird mit echten Werten: Ausgänge mit etwa 25 Ω Innenwiderstand, interne Pull-ups mit etwa 35 kΩ, LEDs mit ihrer Durchlassspannung. Eine rote LED an 5 V mit 220 Ω bekommt also rund 12 mA.
- **Im Block** erscheint unter dem Code eine kleine Vorschau der Schaltung (auch im PDF). Ein Klick darauf öffnet das Fenster. **▶ Ausführen** im Block berücksichtigt die Schaltung ebenfalls und schreibt am Ende auf, welche LEDs leuchten, welche Ziffer angezeigt wird, ob der Summer piept und welche Warnungen es gab.

## Kalender und Stundenplan

**📅 Kalender** (Menü **🗓 Planen**) öffnet den Kalender. Oben wechselst du zwischen **Woche** und **Monat**, mit ‹ › blätterst du, **Heute** springt zurück. Ein Klick auf eine Zahl in der Monatsansicht öffnet diese Woche.

**Stundenplan einlesen:** Klicke auf **📥 Stundenplan** und wähle eine oder mehrere Stundenplan-PDFs aus (Wochenpläne wie „KW 50 … DACS_2610_02(1.Sem)“). Du kannst die PDFs auch einfach auf den Kalender ziehen, oder im Explorer mit Rechtsklick auf eine PDF **Als Stundenplan in den Kalender** wählen.

- Das Programm liest den Zeitraum, die Tage, die Blöcke 1–4 und jede Veranstaltung mit Modul, Dozent und Raum. Doppelblöcke, die über zwei Blöcke gehen, werden erkannt.
- Liest du dieselbe Woche noch einmal ein, wird sie ersetzt und nicht doppelt eingetragen.
- **Wichtig:** Der Stundenplan nennt nur Blocknummern, keine Uhrzeiten. Unter **⚙** stellst du ein, wann jeder Block beginnt und endet. Voreingestellt sind 08:00–09:30, 09:45–11:15, 11:45–13:15 und 13:30–15:00. Dort kannst du eingelesene Wochen auch wieder entfernen.
- Ein Klick auf eine Stunde zeigt Dozent, Raum und Zeit. Dort kannst du direkt eine **Hausaufgabe für dieses Fach** anlegen, die automatisch auf die nächste Stunde dieses Fachs fällig gesetzt wird. Außerdem kannst du einen Termin zur gleichen Zeit anlegen oder die Stunde entfernen.

**Termine und Hausaufgaben:**

- **＋ Termin** bzw. **＋ Hausaufgabe** öffnet ein Formular. Ein Klick in eine freie Stelle der Wochenansicht legt einen Termin zu dieser Uhrzeit an, ein Klick in einen leeren Tag der Monatsansicht einen Termin an diesem Tag.
- Termine haben Datum, Uhrzeit von–bis (oder ganztägig), Ort und Notizen. Hausaufgaben haben Fach (Vorschläge aus dem Stundenplan), Fälligkeitsdatum, optional eine Uhrzeit und Notizen.
- **Wiederholen:** täglich, werktags, wöchentlich, alle 2 Wochen, monatlich oder jährlich, optional bis zu einem Enddatum. Beim Löschen eines wiederholten Eintrags wählst du **Nur diesen löschen** oder **Alle löschen**.
- **Erinnerung:** zum Zeitpunkt, 5/15/30 Minuten, 1/2 Stunden, 1/2 Tage oder 1 Woche vorher. Bei ganztägigen Einträgen und Hausaufgaben ohne Uhrzeit gilt 8:00 Uhr als Zeitpunkt. Die Erinnerung erscheint unten rechts im Programm und, wenn du es erlaubst (Knopf **🔔 Erinnerungen als Mitteilung erlauben**), als Mitteilung des Browsers. Erinnerungen kommen nur, solange das Programm in einem Tab geöffnet ist. Hast du es zur Erinnerungszeit nicht offen, wird die Erinnerung beim nächsten Öffnen nachgeholt, wenn das weniger als 12 Stunden her ist.
- Hausaufgaben stehen in der Wochenansicht in der Zeile „ganztägig“ und rechts in der Liste **📚 Hausaufgaben**. Mit dem Häkchen hakst du sie ab. Überfällige werden rot.

Der Kalender wird im geöffneten Ordner in der versteckten Datei `.mitschriften-kalender.json` gespeichert.

## Lexikon

**📖 Lexikon** (Menü **📚 Nachschlagen**) (oder **Strg+Umschalt+L**) öffnet das Nachschlagewerk als Fenster oben rechts. Deine eigenen Einträge gehören zum geöffneten Ordner und werden dort in der versteckten Datei `.mitschriften-lexikon.json` gespeichert.

**Was drinsteht.** Jeder Begriff ist ein **Artikel**. Ein Artikel kann mehrere Definitionen haben, jede als eigener, nummerierter Eintrag mit ihrer Herkunft:
- **Grundwortschatz:** gut 200 fest eingebaute Begriffe aus **Öffentlichem Recht** (z. B. Verwaltungsakt, Ermessen, Verhältnismäßigkeit, Beamtenverhältnis), **Informatik** (z. B. Algorithmus, Rekursion, Stack, SQL), **Mathematik** (z. B. Ableitung, Integral, Binomialverteilung) und **Digitaltechnik** (z. B. Flipflop, Volladdierer, Zweierkomplement). Die Rechtsbegriffe nennen die Fundstelle, etwa „§ 35 Satz 1 VwVfG“. Fährst du darüber, siehst du genau diese Stelle, ein Klick öffnet das Gesetz.
- **Eigene Definitionen**, die du mit **＋ Begriff** anlegst.
- **Erklärungsboxen** der Art „Definition“ aus deinen Mitschriften. Sie erscheinen automatisch mit 📝 und dem Namen der Mitschrift.

Definierst du einen Begriff, den es schon gibt, entsteht kein zweiter Artikel: Die neue Definition kommt als weiterer Eintrag in denselben Artikel. Beispiel: „Funktion“ hat eine Definition aus der Informatik und eine aus der Mathematik. Auch andere Schreibweisen gehören dazu, etwa „Stapelspeicher“ zu „Stack“ oder „VA“ zu „Verwaltungsakt“.

**Suchen und filtern**
- Einfach lostippen. Gesucht wird im Begriff, in anderen Schreibweisen, im Fach und in den Definitionen. Umlaute und Groß-/Kleinschreibung sind egal.
- Mit ↑ ↓ wählst du aus, Enter klappt den Artikel auf, Esc leert die Suche oder schließt das Fenster.
- Die Knöpfe unter der Suche filtern: **Eigene** (deine Definitionen und Erklärungsboxen), **Öff. Recht**, **Informatik**, **Mathematik**, **Digitaltechnik**.
- Markierst du ein Wort in deiner Mitschrift und klickst auf 📖 Lexikon, wird genau danach gesucht.

**Ein aufgeklappter Artikel zeigt**
- alle Definitionen. Bei jeder stehen **↳ In Mitschrift** (fügt sie als Definitionsbox ein) und ⧉ (kopieren). Bei eigenen gibt es zusätzlich ✎ und 🗑, bei Erklärungsboxen **📝 Öffnen** und **＋ Eigene**.
- **＋ Weitere Definition**, um eine eigene Definition hinzuzufügen, und **⚖ In Gesetzen**, um den Begriff im Gesetzeslexikon zu suchen.
- **Querverweise:** Kommt in einer Definition ein anderer Lexikonbegriff vor, ist er gepunktet unterstrichen. Darüberfahren zeigt seine Definition, ein Klick öffnet seinen Artikel. Darunter stehen **Siehe auch** (Begriffe aus diesen Definitionen) und **Erwähnt in** (Artikel, deren Definitionen diesen Begriff verwenden).

### Formelsammlung

Oben im Lexikon wechselst du zwischen **📖 Begriffe** und **∑ Formelsammlung**. Das Lexikon erkennt selbst, ob ein Artikel eine Formel enthält, und führt ihn dann in der Formelsammlung:
- Eingebaut sind 38 Formeln aus **Wirtschaft/Kostenrechnung** (z. B. kalkulatorische Abschreibung und Zinsen, Gesamtkosten im Kostenvergleich, Rentabilität, Amortisationszeit, kritische Menge, Zinsen und Zinseszins), **Mathematik** (z. B. Pythagoras, Kreis, Steigung, Binomialverteilung), **Informatik** (z. B. Speicherbedarf von Bild und Audio, Übertragungszeit, Hosts im Subnetz) und **Digitaltechnik** (z. B. ohmsches Gesetz, Leistung, Frequenz, Widerstände). Im Öffentlichen Recht gibt es kaum Formeln, deshalb ist die Kostenrechnung dazugekommen.
- **Eigene Formeln:** Eine Definition oder Erklärungsbox mit einer Formel (∑ / Strg+M) oder einer Gleichung wie „Z = (AW + RW) / 2 · i“ wird automatisch als Formel erkannt. Der Text dazu bleibt als Erklärung erhalten. Die Größen liest das Programm aus dem Text, etwa „AW = Anschaffungswert“. Bekannte Abkürzungen wie AW, RW, n und i versteht es auch ohne Erklärung.
- Gibt es zu einem Begriff schon eine Formel, kommt deine Formel als weiterer Eintrag in denselben Artikel.
- Bei jeder Formel stehen ihre **Größen** und die Knöpfe **▶ Anwenden** und **↶ Rückgängig**.

**▶ Anwenden** durchsucht die offene Mitschrift nach Stellen, an denen die Formel gebraucht wird und das Ergebnis noch fehlt:
- **Tabellen:** Die Beschriftungen in der ersten Spalte oder Zeile werden den Größen zugeordnet, z. B. „Anschaffungskosten“, „Restwert“, „Nutzungsdauer (Jahre)“, „Kalkulatorischer Zinssatz“. In leere Ergebniszellen kommt eine **Tabellenformel** wie `=(B2+B4)/2*B8`. Sie rechnet weiter, wenn du Werte änderst. Fehlt die Ergebniszeile, wird sie angehängt. Spalten mit „-“ werden übersprungen. Bei den Gesamtkosten werden die Kostenzeilen der jeweiligen Spalte addiert, also Abschreibung, Zinsen, Wartung, Miete usw., nicht aber die Anschaffungskosten.
- **Text:** In einem Absatz wie „Anschaffungskosten von 20.000 €, Restwert 2.000 €, Nutzungsdauer: 6 Jahre“ wird darunter ein Kasten **Rechenweg** eingefügt: Formel, gegebene Werte, eingesetzte Zahlen und Ergebnis. Steht das Ergebnis schon da, fehlt aber eine Größe, wird nach ihr aufgelöst (z. B. U = 12 V und R = 60 Ω ergibt I = 0,2 A).
- **Nur eindeutige Werte:** Es zählen nur Werte, die direkt hinter ihrer Bezeichnung stehen, z. B. „Restwert beträgt 2.000 €“ oder „AW = 17.400“. Werte aus anderen Absätzen werden nie gemischt. Hat ein Absatz zwei verschiedene Werte für dieselbe Größe, wird er übersprungen und das steht in der Meldung.
- **Nur Offenes:** Schon ausgefüllte Ergebniszellen, Absätze mit Ergebnis und schon eingefügte Rechenwege werden nicht noch einmal berechnet.
- Die Meldung unter der Formel sagt, was berechnet wurde, oder dass kein offener Fall gefunden wurde.

**↶ Rückgängig** nimmt die letzte Anwendung dieser Formel zurück: Eingefügte Rechenwege verschwinden, Tabellen bekommen ihren vorherigen Inhalt zurück. Mehrmals klicken geht mehrere Schritte zurück. Das funktioniert, solange das Programm offen ist.

**Begriffe im Text.** Lexikonbegriffe werden in deinen Mitschriften und in den Gesetzestexten automatisch erkannt. Sie sind schlicht grau gepunktet unterstrichen, also zurückhaltender als die lila Gesetzeszitate. Am Text selbst ändert sich dabei nichts.
- Fährst du über einen markierten Begriff, zeigt ein kleines Fenster seine Definitionen. Ein Klick in das Fenster öffnet den Artikel im Lexikon.
- Je Absatz wird ein Begriff nur beim ersten Vorkommen markiert, damit der Text ruhig bleibt.
- Sehr allgemeine Wörter aus dem Grundwortschatz (z. B. „Menge“, „Folge“, „Behörde“) werden nur markiert, wenn das Fach der Mitschrift passt. Gemeint ist das Feld „Fach“ oben, z. B. „Mathematik“ oder „Verwaltungsrecht“. Deine eigenen Begriffe und Erklärungsboxen werden immer markiert.
- In den Gesetzen werden Begriffe des Öffentlichen Rechts und deine eigenen Begriffe erkannt, im BGB nur deine eigenen.
- **≋** oben im Lexikon schaltet die Markierung aus und wieder an.

## Gesetze
**⚖ Gesetze** (Menü **📚 Nachschlagen**) (oder **Strg+Umschalt+G**) öffnet ein Gesetzeslexikon als Fenster oben rechts. Es liegt über allem und funktioniert deshalb genauso neben Mitschriften, Lern-Apps und PDFs („PDF daneben“ oder PDF-Editor). Das Fenster lässt sich unten rechts an der Ecke größer und kleiner ziehen.

**Gesetzbuch daneben:** Der Knopf **◫** oben im Gesetze-Fenster (neben dem kleinen **+**) öffnet das Gesetzbuch als eigene Spalte neben der Datei, genau wie „PDF daneben“. Den linken Rand der Spalte kannst du ziehen. War schon eine PDF daneben offen, macht das Gesetzbuch ihr nur Platz: Klickst du nochmal auf ◫ (dann ist es wieder das kleine Fenster) oder schließt du das Gesetzbuch mit ✕, ist die PDF mit derselben Seite wieder da. Das Programm merkt sich, ob du das Gesetzbuch zuletzt daneben oder klein benutzt hast.
- **Fest eingebaut** (ohne Internet), jeweils die amtliche Fassung von gesetze-im-internet.de: **Grundgesetz** (zuletzt geändert am 22.3.2025), **Verwaltungsverfahrensgesetz** (Änderungen bis Juli 2026 eingearbeitet), **Bürgerliches Gesetzbuch** (zuletzt geändert am 23.7.2026) **Bundesbeamtengesetz** (zuletzt geändert am 3.7.2026) und die **Charta der Grundrechte der Europäischen Union** (GRCh, Fassung ABl. C 202 vom 7.6.2016, aus EUR-Lex) mit allen 54 Artikeln, amtlichen Überschriften und den sieben Titeln. Über das kleine **+** oben im Fenster holt „⟳ Eingebaute Gesetze aktualisieren“ den neuesten Stand.
- **Suchen nach Fundstelle:** `§ 35 VwVfG`, `Art. 20 Abs. 3 GG`, `Art 267 AEUV` oder nur `48` (zeigt alle Gesetze mit einem § bzw. Art. 48). Bei einer Absatz-Angabe springt das Fenster direkt zu diesem Absatz und hebt ihn gelb hervor.
- **Suchen nach Schlagwort oder Überschrift:** z. B. `Verwaltungsakt`, `Rücknahme`, `Berufsfreiheit`, `Schuldenbremse`, `Vorabentscheidung`. Gefunden werden:
  - die Gliederung des Gesetzes (z. B. „Teil III Verwaltungsakt, §§ 35–53“). Ein Klick zeigt alle Vorschriften dieses Abschnitts.
  - amtliche Überschriften (VwVfG, Charta) und **nichtamtliche Überschriften**: Das Grundgesetz hat amtlich keine Artikelüberschriften, deshalb sind für alle Artikel Überschriften ergänzt (z. B. Art. 12 „Berufsfreiheit, Verbot der Zwangsarbeit“). Im Inhaltsverzeichnis stehen sie kursiv, in der Suche mit „nichtamtl.“.
  - ein **Schlagwortverzeichnis** mit wichtigen Stichwörtern aus Verwaltungs-, Verfassungs- und Europarecht (z. B. Ermessen → § 40 VwVfG, Verfassungsbeschwerde → Art. 93 GG, Warenverkehrsfreiheit → Art. 34 AEUV).
  - deine **eigenen Schlagwörter** (🏷 Schlagwort bei einer Vorschrift) und zuletzt der Gesetzestext selbst. Mehrere Wörter müssen alle vorkommen, z. B. `Bundesrat Zustimmung`.
  - Pfeiltasten wählen, Enter öffnet, Esc geht zurück. Markierter Text in der Mitschrift wird beim Öffnen direkt gesucht.
- **Querverweise im Gesetzestext:** Erwähnt eine Vorschrift eine andere, z. B. „§ 48 Abs. 1 Satz 2“ in § 50 VwVfG, „des Artikels 74 Abs. 1 Nr. 4“ im GG oder „des Absatzes 2“, ist die Stelle lila unterstrichen. Fährst du mit der Maus darüber, zeigt ein kleines Fenster genau den zitierten Teil (siehe „Genaue Fundstelle“ unten), ein Klick springt zur Vorschrift. Verweise auf andere eingebaute oder eingelesene Gesetze werden auch erkannt („§ 1 des Bürgerlichen Gesetzbuchs“, „Art. 3 GG“). Verweise auf Gesetze, die nicht eingelesen sind (z. B. „§ 80 der Verwaltungsgerichtsordnung“), bleiben normaler Text. Bei „§§ 3a bis 13“ ist nur die erste Vorschrift verlinkt.
- **Markieren:** In einer geöffneten Vorschrift Text mit der Maus markieren, dann eine Farbe wählen (Gelb, Grün, Blau, Rosa, Orange). Klick auf eine Markierung: Farbe ändern, ⌫ entfernen oder ✎ eine Notiz dazu schreiben.
- **Notizen:** **✎ Notiz** schreibt eine Notiz zur ganzen Vorschrift, das ✎ rechts neben einem Absatz eine Notiz genau zu diesem Absatz. Notizen erscheinen als gelbe Zettel direkt unter dem Text, werden beim Tippen gespeichert und mit ✕ gelöscht.
- **Klebezettel:** **🔖 Klebezettel** klebt einen farbigen Zettel mit kurzer Beschriftung (z. B. „Klausur“, „Lernen“) auf die Vorschrift. Er steht dann vor der Vorschrift im Inhaltsverzeichnis, so findest du markierte Artikel beim Durchblättern sofort. „Abziehen“ entfernt ihn.
- **🔖 oben im Fenster** zeigt alle Klebezettel, Markierungen und Notizen auf einen Blick, sortiert nach Gesetz. Beschriftungen der Klebezettel und der Text deiner Notizen werden auch bei der Suche gefunden. 🖍 und 📝 im Inhaltsverzeichnis zeigen, wo du markiert oder Notizen geschrieben hast.
- **Inhaltsverzeichnis:** Klick auf GG, VwVfG, EUV … oben im Fenster. In einer Vorschrift blättern ◂ ▸ zur vorherigen und nächsten, der Pfad darüber (z. B. „Teil III Verwaltungsakt › Abschnitt 2“) führt zum Abschnitt.
- **Zitieren in die Mitschrift:**
  - **§ Verweis einfügen** setzt an die Stelle, an der zuletzt die Schreibmarke stand, einen Verweis wie „§ 48 VwVfG“. Fährt man mit der Maus darüber, erscheint der Gesetzestext, ein Klick öffnet die Vorschrift im Fenster.
  - **@ im Text:** Tippe beim Schreiben `@` und dann die Vorschrift oder ein Stichwort, z. B. `@§ 48 Abs 2 VwVfG`, `@Art 20 GG`, `@§ 823 BGB` oder `@Rücknahme`. Eine Liste schlägt passende Vorschriften vor, auch bei halb getippter Abkürzung (`@§ 35 VwV`). ↑↓ wählt, Enter oder Tab fügt den Verweis ein, Esc schließt die Liste. Das geht in Textblöcken und Erklärungsboxen. Eine E-Mail-Adresse wie `name@web.de` löst nichts aus.
  - **Vorschau beim Darüberfahren:** Über jedem Verweis zeigt ein kleines Fenster nur den zitierten Teil, mit Überschrift. Ist der Text länger, hat das Fenster eine Bildlaufleiste: Fahre mit der Maus hinein und scrolle. Das Fenster bleibt offen, solange die Maus darin ist, und ein Klick hinein springt ebenfalls zur Vorschrift. Ein Klick springt zur Vorschrift im Gesetzbuch; die zitierten Absätze sind dort gelb hinterlegt.
  - **Genaue Fundstelle:** Berücksichtigt werden Absatz, Satz und Nummer, auch als Bereich:
    - „§ 48 Abs. 2 bis 4 VwVfG“ zeigt die Absätze 2, 3 und 4, „Art. 3 Abs. 1 und 3 GG“ die Absätze 1 und 3.
    - „§ 48 Abs. 2 Satz 1 VwVfG“ zeigt nur den ersten Satz von Absatz 2 (mit kleiner Satznummer), „Satz 3 bis 5“ die Sätze 3 bis 5.
    - „§ 49 Abs. 2 Nr. 3 bis 5 VwVfG“ zeigt nur die Nummern 3 bis 5 der Aufzählung.
    - Ohne Angabe kommt die ganze Vorschrift. Unten im kleinen Fenster steht, welcher Teil gezeigt wird.
    - So tippst du es auch in die Suche oder nach dem @, z. B. `@§ 48 Abs. 2 Satz 1 VwVfG`. Der eingefügte Verweis und der Wortlaut-Kasten („❝“) übernehmen dann ebenfalls nur diesen Teil.
  - **❝ Wortlaut einfügen** fügt den ganzen Text als Box der Art „Gesetz“ mit Fundstelle und Stand ein.
  - Für einzelne Absätze: Maus über den Absatz, dann rechts **§** (Verweis „§ 48 Abs. 2 VwVfG“) oder **❝** (nur dieser Absatz als Wortlaut).
  - **⧉** kopiert den Text mit Fundstelle.
- **Weitere Bundesgesetze** (z. B. VwGO, StGB): das kleine **+** oben rechts im Fenster, dann Name oder Abkürzung eintippen, dann anklicken. Es wird die aktuelle amtliche Fassung geladen (braucht Internet, kommt aus einem täglich aktualisierten Archiv von gesetze-im-internet.de auf GitHub) und im Ordner gespeichert. Danach geht es auch ohne Internet. Klappt das Laden nicht: auf gesetze-im-internet.de beim Gesetz auf **XML** klicken, die ZIP-Datei speichern und mit **📂 Datei einlesen** öffnen.
- **Europarecht (EUV, AEUV):** Die Charta ist schon eingebaut. EUR-Lex lässt sich nicht direkt aus der App abrufen. Deshalb einmalig: über das kleine **+** auf **EUR-Lex öffnen ↗** klicken, dort **Strg+A** und **Strg+C**, zurück in der App in das Feld einfügen und **Einlesen** klicken. Welcher Vertrag es ist, wird meist selbst erkannt. Alternativ die EUR-Lex-Seite mit Strg+S speichern und mit „Datei einlesen“ öffnen. Gliederung (Teil, Titel, Kapitel, Abschnitt), Absätze und „(ex-Artikel …)“-Hinweise werden übernommen. Die Charta hat amtliche Artikelüberschriften, für wichtige Artikel von EUV und AEUV gibt es nichtamtliche Stichwörter.
- Eingelesene Gesetze, eigene Schlagwörter, Markierungen, Notizen und Klebezettel gehören zum geöffneten Ordner (versteckte Dateien `.mitschriften-gesetz-….json` und `.mitschriften-gesetze.json`, komprimiert). Über das kleine **+** kann man eingelesene Gesetze wieder entfernen.

## Terminal

Der Knopf **>_ Terminal** im Menü **🧰 Werkzeuge** (oder **Strg+Ö**) öffnet unten ein Terminal wie in VS Code. Nochmal drücken, **✕** oder `exit` schließt es. Am oberen Rand kannst du es höher oder niedriger ziehen. Es merkt sich, ob es offen war.

Das Terminal arbeitet im geöffneten Mitschriften-Ordner und läuft komplett im Browser. `hilfe` zeigt alle Befehle:

- **Dateien:** `ls` (mit `-a` auch versteckte), `cd`, `pwd`, `tree`, `mkdir`, `touch`, `cat`, `echo text > datei` (mit `>>` anhängen), `mv`, `cp`, `rm` (Ordner mit `rm -r`), `open` öffnet eine Mitschrift, Lern-App oder PDF.
- **Python:** `python datei.py` oder `python -c "print(1+1)"`. Eine interaktive Python-Konsole und `input()` gibt es im Terminal nicht.
- **venv und Pakete:** `python -m venv .venv` legt eine virtuelle Umgebung an, danach steht `(.venv)` vor der Eingabe. `pip install sympy` nimmt ein Paket auf, `pip list`, `pip uninstall` und `pip install -r requirements.txt` gehen auch. Die Pakete stehen in `.venv/requirements.txt`.
- Das .venv gilt für den Ordner und alle Unterordner. Auch **▶ Ausführen** in Python-Blöcken benutzt es, wenn die Mitschrift in so einem Ordner liegt.
- **Tasten:** ↑ und ↓ holen frühere Befehle, Tab ergänzt Datei- und Ordnernamen, Strg+C bricht ab, Strg+L leert.

Grenzen: Weil alles im Browser läuft, kann das Terminal keine Programme auf dem PC starten (kein `git`, `npm` usw.). pip geht nur mit reinen Python-Paketen und den Paketen, die Pyodide mitbringt (z. B. numpy, sympy, pandas). Zum Laden braucht es Internet.

## PDFs bearbeiten

Lege PDF-Dateien in einen Ordner (per Ziehen in den Explorer oder mit **Datei hinzufügen** bzw. **PDF hinzufügen** in der Ordneransicht) und klicke sie an. Sie öffnen sich im Programm mit diesen Werkzeugen:

- **✎ Stift** zum Freihand-Zeichnen, **╱ Linie** (mit Umschalt waagerecht/senkrecht) und **□ Rahmen**,
- **▬ Markieren** legt einen farbigen Textmarker über einen Bereich,
- **T Text** setzt an der angeklickten Stelle ein Textfeld (Enter für neue Zeile). Ein vorhandenes Textfeld klickst du mit T oder doppelt mit ↖ an, um es zu ändern,
- **✎T Text ändern**: Klick auf ein Wort oder eine Zeile der PDF deckt den Originaltext weiß ab und legt an derselben Stelle ein Textfeld mit dem alten Text an, das du überschreiben kannst,
- **▭ Abdecken** macht einen Bereich weiß,
- **↖** wählt Anmerkungen aus und verschiebt sie, Entf löscht sie. **⌫ Radierer** löscht die angeklickte Anmerkung,
- Farbe, Strichstärke und Schriftgröße gelten für neue und für die ausgewählte Anmerkung. Text, Stift und Markierer merken sich jeweils ihre eigene Farbe: Text ist anfangs schwarz, der Stift rot. Das farbige Kästchen hinter den Farbpunkten öffnet eine Auswahl für jede beliebige Farbe. Während du tippst, ändern Farbe und Schriftgröße direkt das Textfeld. ↶/↷ (Strg+Z/Strg+Y) macht rückgängig, − und + zoomen.
- **Seite springen:** Oben steht „Seite 3 / 12“. Tippe eine Seitenzahl ein und drücke Enter, dann springt die Ansicht dorthin. ‹ und › blättern eine Seite weiter.

**💾 Speichern** (Strg+S) schreibt die Änderungen in die PDF-Datei im Ordner, **⬇ Herunterladen** speichert eine Kopie. Die Anmerkungen bleiben auch nach dem Speichern bearbeitbar: Das Programm legt dafür das Original und die Anmerkungen unsichtbar in der PDF ab. In anderen Programmen sieht man die PDF ganz normal mit allen Änderungen. Wechselst du mit ungespeicherten Änderungen woandershin, fragt das Programm nach. Gut zu wissen: Abgedeckter Originaltext ist unsichtbar, steckt aber noch in der Datei (z. B. beim Kopieren oder Durchsuchen). Zeichen außerhalb des normalen Zeichensatzes (z. B. ✓ oder Emojis) werden im gespeicherten Text als ? geschrieben. Zum Öffnen von PDFs braucht das Programm Internet. Im Browser-Speicher gehen nur kleine PDFs bis 2,5 MB, mit einem echten Ordner gibt es keine Grenze.

### PDF daneben (Split-Screen)

Damit kannst du eine PDF rechts neben einer Mitschrift oder Lern-App lesen und Inhalte herauskopieren. So öffnest du sie:

- **◫ PDF daneben** im Menü **🧰 Werkzeuge** öffnet und schließt die Spalte. Oben darin wählst du die PDF aus.
- **◫** beim Überfahren einer PDF im Explorer öffnet sie direkt daneben.
- **◫ Daneben** im PDF-Editor schiebt die geöffnete PDF zur Seite und öffnet wieder deine letzte Mitschrift.

In der Spalte gibt es diese Möglichkeiten:

- **Seite springen:** Seitenzahl eintippen und Enter drücken. ‹ › blättern, − + zoomen, ↔ passt die PDF an die Breite an.
- **Text kopieren:** Text in der PDF mit der Maus markieren. Dann erscheint **→ In Mitschrift**, das den Text an der Stelle einfügt, an der du zuletzt geschrieben hast. Zeilenumbrüche aus der PDF werden dabei entfernt. Strg+C und Strg+V gehen natürlich auch.
- **✂ Ausschnitt:** Ziehe einen Rahmen um einen Bereich, z. B. eine Abbildung. Der Bereich kommt als Bild unter den Block, in dem du zuletzt geschrieben hast, und liegt zusätzlich in der Zwischenablage. Esc beendet den Ausschnitt-Modus.
- **⤢** öffnet die PDF im großen Editor zum Bearbeiten.

Den linken Rand der Spalte kannst du mit der Maus ziehen, um sie breiter oder schmaler zu machen. Das Programm merkt sich, welche PDF und welche Seite offen war.

## Lern-Apps

Mit **Neue Lern-App** (Pfeil **▾** neben „Neue Mitschrift“ oder in der Ordneransicht) legst du eine kleine Übung an. Sie wird wie eine Mitschrift als Datei im gerade geöffneten Ordner gespeichert (Endung `.lernapp`) und lässt sich genauso umbenennen, verschieben und löschen.

- **Karteikarten:** Vorderseite und Rückseite. Jede Seite funktioniert wie eine kleine Mitschrift: Du schreibst direkt hinein, und der kleine **+**-Knopf unter jeder Seite öffnet dasselbe Suchmenü wie in Mitschriften. So kommen Bilder, Tabellen, Formeln, Zeichnungen, Erklärungsboxen, Python-Code und Logiktabellen auf die Karte. Mit ↑ ↓ ✕ verschiebst oder löschst du Blöcke. „In Mitschrift einfügen“ aus dem Taschenrechner schreibt in die Kartenseite, in die du zuletzt geklickt hast. Beim Üben siehst du die Karte genau so, wie du sie gestaltet hast, und drehst sie um. Danach sagst du, ob du es gewusst hast. Nicht gewusste Karten kommen am Ende noch einmal.
- **Quiz:** Fragen mit mehreren Antworten, eine oder mehrere davon als „richtig“ markiert.
- **Zuordnen:** Paare (Begriff und was dazu passt). Beim Üben klickst du links und dann rechts.
- **Lückentext:** Text schreiben und Lückenwörter in eckige Klammern setzen, z. B. „Die [Mitochondrien] sind …“. Mehrere erlaubte Antworten trennst du mit `|`.

Ein Klick auf die Lern-App öffnet den Editor, **▶ Üben** startet sie. Nach dem Üben siehst du dein Ergebnis, die letzten Ergebnisse stehen unten im Editor.

**Wiederholen:** Im Editor stellst du ein, wie oft die App wiederholt werden soll (täglich, alle 2 Tage, wöchentlich, alle 2 Wochen, monatlich) und wann das nächste Mal ist. Fällige Apps erscheinen beim Öffnen des Programms in einem Fenster. Dort kannst du **Lösen**, **1 Std. später** oder **Morgen** wählen. Fällige Apps sind im Explorer mit einem roten Punkt markiert, und die Glocke 🔔 zeigt jederzeit, wie viele fällig sind.

Automatisch erzeugte Wiederholungstests gibt es nicht mehr. Alte Tests aus dem Ordner „Wiederholungen“ werden beim Öffnen entfernt. Tests, die du mit „Behalten“ gesichert hast, und eigene Lern-Apps bleiben erhalten. An ihre Stelle tritt **Catch-up**.

## Catch-up (Lernplan und Lern-Timer)
**🧭 Catch-up** (Menü **🗓 Planen**) öffnet ein eigenes Fenster mit deinem Lernplan. Grundlage ist das Modulhandbuch des Studiengangs Digital Administration und Cyber Security (HS Bund, ab 01.04.2025). Es ist mit allen Modulen, Teilmodulen, Stundenzahlen und Inhalten eingebaut.

Dafür gleicht Catch-up vier Dinge ab:
- **Stundenplan im Kalender:** Jede Stunde wird einem Teilmodul zugeordnet, über die Nummer (z. B. „2.1“) oder den Namen („Staatsrecht I“). Steht nur der Modulname da (z. B. „Mathematik“), werden die Stunden der Reihe nach auf die Teilmodule verteilt.
- **Mitschriften in allen Ordnern:** Jede Mitschrift wird über Fach, Überschrift oder Ordnernamen einem Modul zugeordnet, notfalls über den Inhalt. Dann prüft Catch-up, welche Inhalte aus dem Modulhandbuch schon in deinen Mitschriften stehen.
- **Deine Lern-Apps:** Fällige und geplante Lern-Apps kommen in den Plan, ebenso Lern-Apps zu einem Modul mit anstehender Prüfung. Neue Lern-Apps werden automatisch erkannt.
- **Termine:** Hausaufgaben und Termine mit „Klausur“, „Prüfung“ oder „Test“ im Namen.

Daraus entstehen Aufgaben:
- 📝 **Hausaufgaben** vor ihrem Fälligkeitstag.
- ✍ **Mitschrift nachholen** für vergangene Stunden der letzten sechs Wochen ohne Mitschrift.
- 🎯 **Lern-App üben**, wenn sie fällig ist oder eine Prüfung im Modul ansteht.
- 🎓 **Prüfungsvorbereitung:** Alle Inhalte des Moduls, die noch in keiner Mitschrift stehen, kurz vorher eine Gesamtwiederholung.
- 📖 **Nacharbeiten:** Themen, die laut gehaltenen Stunden schon dran gewesen sein müssten, aber fehlen.
- 🔜 **Vorbereiten** der Stunden der nächsten sieben Tage.

**Lernplan mit Pausen:** Die Aufgaben werden nach Dringlichkeit auf die nächsten 14 Tage verteilt, in deine freie Lernzeit. Stunden und Termine aus dem Kalender bleiben frei, plus 15 Minuten Puffer. Gelernt wird in Blöcken: Nach jedem Lernblock (Standard 45 Min.) kommt eine kurze Pause (10 Min.), nach jedem dritten Block eine lange (25 Min.). Mehr als die eingestellten Minuten pro Tag werden nicht verplant. Was du heute schon gelernt hast, wird davon abgezogen.

**Catch-up-Session (Timer):**
- **▶ Catch-up starten** startet den Lern-Timer, zu jeder Zeit, auch außerhalb der geplanten Lernzeit.
- Vor dem Start stellst du Lernblock, kurze Pause, lange Pause, nach wie vielen Blöcken die lange Pause kommt, und die Dauer ein (offen oder z. B. 1,5 Std.).
- Der Timer wechselt selbst zwischen Lernen und Pause. Beim Wechsel ertönt ein kurzer Ton, und es erscheint ein Tipp für eine gesunde Pause, z. B. aufstehen, trinken oder in die Ferne schauen. Ist das Programm im Hintergrund, kommt eine Benachrichtigung, wenn du sie im Browser erlaubt hast.
- Der Timer läuft im Hintergrund weiter. Unten rechts bleibt in jeder Ansicht eine kleine Anzeige mit **⏸ Anhalten / ▶ Weiter**, **⏭ Phase überspringen** und **⏹ Beenden**. Ein Klick darauf öffnet Catch-up.
- Die Session übersteht auch ein Neuladen. Ist das Programm länger als 10 Minuten zu, wird sie dort angehalten, wo du aufgehört hast.
- In der Session siehst du die **aktuelle Aufgabe**: **Öffnen / ▶ Üben / ＋ Mitschrift**, **✓ Erledigt, nächste** oder **Überspringen**. Im Plan setzt **⇢** eine andere Aufgabe als nächste, **▶** startet eine Session direkt mit dieser Aufgabe.
- **⏹ Beenden** speichert die Session.

**Lernzeit:** Unter „Lernzeit“ siehst du, wie lange du heute und in den letzten sieben Tagen gelernt hast (Balken je Tag), dein Tagesziel und die letzten Sessions mit Lern- und Pausenzeit.

An jeder Aufgabe im Plan:
- **✓** hakt sie ab, **↶** macht das rückgängig.
- **Öffnen** öffnet die passende Mitschrift, **▶ Üben** startet die Lern-App.
- **＋ Mitschrift** legt eine neue Mitschrift im Ordner des Moduls an.

Aufgaben verschwinden auch von selbst, z. B. wenn eine neue Mitschrift das Thema abdeckt oder eine Lern-App geübt wurde.

**⚙ Einstellungen:**
- Semester: automatisch aus dem Stundenplan, selbst gewählt oder über den Studienbeginn. In den Praxissemestern zeigt Catch-up Rückstände aus dem vorigen Theoriesemester.
- Schwerpunkt im 6. Semester.
- Lernzeit und Minuten pro Tag, getrennt für Mo–Fr und das Wochenende.

**Stand im Curriculum:** Pro Modul siehst du einen Balken mit gehaltenen Stunden (dunkel) und geplanten Stunden (hell). Darunter stehen die Inhalte:
- ✓ steht schon in einer Mitschrift.
- ! war laut Stundenzahl schon dran, fehlt aber.
- ○ kommt noch.

**Nicht zugeordnet:** Hier weist du Stundenplan-Einträge oder Fächer, die nicht erkannt wurden, von Hand einem Teilmodul zu.

Alles wird in der versteckten Datei `.mitschriften-catchup.json` im Hauptordner gespeichert. Den früheren Ordner „Catch-up“ räumt das Programm automatisch weg, wenn er leer ist.

## PDF-Export
**Rechtsklick auf die Mitschrift → ⤓ Als PDF exportieren** öffnet den Druckdialog. Ist die Datei noch nicht offen, wird sie vorher geöffnet. Das Seitenformat aus den Dateieinstellungen wird übernommen. Dort als Ziel **„Als PDF speichern“** wählen. Bedienknöpfe werden dabei ausgeblendet, Kopfzeile mit Fach, Überschrift und Datum kommt mit.

**Hinweis:** Für die schöne Formeldarstellung braucht der Browser beim Öffnen Internet. Ohne Internet funktioniert alles andere weiter, Formeln werden dann als LaTeX-Text angezeigt.
