<p align="center"><img src="img/logo-webdoodle.svg" alt="webdoodle" width="260"></p>

<p align="center"><strong>Ein visueller Website-Baukasten, der auf deinem Rechner oder direkt im Browser läuft.</strong><br>
Ohne Anmeldung, ohne Abo. Die fertige Website besteht aus normalem HTML, CSS und JavaScript und gehört dir.</p>

<p align="center"><a href="README.md">English</a> · <a href="https://webdoodle.de">Website und Anleitung</a> · <a href="https://webdoodle.de/studio/">Online ausprobieren</a> · <a href="../../releases">Download</a> · <a href="../../issues">Fehler melden</a></p>

> **Das ist eine Beta.** webdoodle ist benutzbar, hat aber noch Ecken. Speichere dein Projekt zwischendurch als Datei („Projekt speichern“).

![Das webdoodle-Studio mit einer Portfolio-Vorlage](docs/images/studio-de.webp)

## Was du damit machen kannst

- Seiten durch Klicken und Ziehen bauen: Abschnitte im 12-Spalten-Raster, Flex- und Grid-Container, Ebenen
- Aufbau und Aussehen für Desktop, Tablet und Mobil getrennt einstellen
- Texte mit Effekten, Galerien, Slider, Videos, 3D-Modelle, Akkordeons, Reiter, Öffnungszeiten, Beiträge und Formulare verwenden
- Formulare über den eigenen Webspace verschicken, mit dem mitgelieferten PHP-Skript und ohne Fremddienst
- Websites in mehreren Sprachen veröffentlichen, mit Sprachumschalter und passenden Angaben für Suchmaschinen
- Alles als ZIP exportieren. Google-Schriften liegen als Datei bei, deine Besucher kontaktieren Google also nicht
- Vor dem Export einen Hinweis bekommen, wenn Impressum, Alternativtext oder ein Linkziel fehlt

Das Studio gibt es auf Deutsch und Englisch. Für [eine weitere Sprache](CONTRIBUTING.md#translating-the-studio) reichen ein Befehl und eine Textdatei.

## Loslegen

**Online:** Öffne das [Online-Studio](https://webdoodle.de/studio/). Deine Projekte bleiben in deinem Browser.

**Auf deinem Rechner:**

1. Lade beim [neuesten Release](../../releases) den Quellcode als ZIP herunter und entpacke ihn vollständig.
2. Starte webdoodle:
   - **Windows:** Doppelklick auf `start-windows.cmd`. Fehlt Node.js, bietet die Datei an, die offizielle Version in diesen Ordner zu laden. Windows zeigt eventuell eine Warnung, weil die Datei nicht signiert ist. Wähle dann „Weitere Informationen“ und „Trotzdem ausführen“.
   - **macOS und Linux:** [Node.js](https://nodejs.org) 24.22.2 oder neuer installieren und in diesem Ordner `sh start-mac-linux.command` ausführen.
3. Dein Browser öffnet `http://127.0.0.1:4173`. Lass das Fenster mit dem Server offen, solange du arbeitest.

Für den Editor empfehlen wir eine Fensterbreite ab 1024 px.

Das lokale Studio sichert deine Projekte zusätzlich im Ordner `.backups`. **Kopiere diesen Ordner bei einem Update in die neue Version** oder speichere deine Projekte vorher als Datei.

## Datenschutz

- Das Studio hat keine Konten, kein Tracking und keinen Server, der deine Projekte speichert.
- Google-Schriften lädt es von Google, sobald du eine auswählst.
- Die KI-Werkzeuge im lokalen Studio sind freiwillig. Sie nutzen deinen eigenen OpenAI-Schlüssel, der nur im Arbeitsspeicher liegt, und senden erst etwas, wenn du auf den Button klickst.

## Lizenz

webdoodle ist kostenlos. Den Quellcode darfst du unter der [Functional Source License 1.1 (FSL-1.1-ALv2)](LICENSE) lesen, ändern und weitergeben. Das ist eine „Fair Source“-Lizenz und keine von der OSI anerkannte Open-Source-Lizenz:

- **Erlaubt:** private und gewerbliche Nutzung, Änderungen, Weitergabe sowie Websites für dich und deine Kundschaft bauen, hosten und verkaufen.
- **Nicht erlaubt:** den Editor oder eine abgewandelte Fassung als kommerzielles Produkt oder kommerziellen Dienst anbieten, der mit webdoodle konkurriert.
- Zwei Jahre nach ihrer Veröffentlichung gilt jede Version zusätzlich unter der Apache License 2.0.

Was der Export in deine Website schreibt, darfst du ohne Einschränkung verwenden. Schriften, Icons und Bibliotheken von anderen behalten ihre eigenen Lizenzen, siehe [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Mitmachen

Fehlermeldungen, Ideen und Übersetzungen sind willkommen, gern auch auf Deutsch. Näheres steht in [CONTRIBUTING.md](CONTRIBUTING.md). Sicherheitslücken bitte vertraulich melden, wie in [SECURITY.md](SECURITY.md) beschrieben.
