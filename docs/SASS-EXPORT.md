# SASS und Export: Prüfung vom 7.11.2026

Der Editor verwendet die vollständige Builder-Stildatei. Beim Website-Export wird daraus eine gemeinsame, lesbar formatierte Datei `css/site.css`. Nur nachweislich nicht verwendete Selektoren werden entfernt. Media Queries, Pseudoelemente, interaktive Zustände und eigenes Element-CSS bleiben erhalten. Unbekannte Selektoren werden vorsichtshalber behalten. Die Prüfung läuft im Browser anhand aller exportierten Seiten; der Bericht verwendet denselben Parserpfad mit JSDOM.

| Beispiel | Builder-CSS (Bytes) | Export-CSS (Bytes) | gzip (Bytes) | Ersparnis |
|---|---:|---:|---:|---:|
| Textseite | 156894 | 37363 | 5969 | 76 % |
| Liste, Tabelle, Icon | 156894 | 34405 | 5800 | 78 % |
| Audio, Video, Formular | 156894 | 49295 | 8133 | 69 % |
| News und Ebenen | 156894 | 41285 | 6823 | 74 % |

Die gzip-Spalte beschreibt die mögliche Übertragungsgröße bei serverseitiger Kompression; das ZIP enthält die normale CSS-Datei. Unterschiedliche Inhalte und eigene CSS-Regeln verändern die Größen.

## Auslieferung

- Eine CSS-Datei unter `css/site.css`, eine bei Bedarf erzeugte JavaScript-Datei unter `js/site.js`.
- Bilder und Schriften unter `assets/`; Audio/Video unter `Medien/`; Dokumente unter `Downloads/`. CSS-URLs werden auf die neue Ordnerstruktur angepasst.
- Lokale Icon-Schriften und Lizenzen nur für die tatsächlich verwendeten Bibliotheksvarianten. Die umfangreichen Icon-Kataloge und Original-Fontordner werden nicht in die Website kopiert.
- Motion mini mit Federung: 13.134 Bytes Bibliothekscode, nur bei verwendeten Bewegungen. Keine CDN-Abhängigkeit.
- Formularversand per JavaScript über einen öffentlichen HTTPS-Endpunkt (Formspree oder eigener Dienst). Einrichtungsfelder im Baukasten, Anleitung unter `FORMULARVERSAND.txt`. Kein PHP und keine privaten Zugangsdaten im Export.

## Reproduzieren

`npm run styles:build` und `node scripts/report-export-css.mjs --write`. Icon-Katalog: `node scripts/build-icon-catalog.mjs`. Motion-Bundle: `node scripts/build-motion.mjs`.

Automatische Tests prüfen Exportpfade, dynamische Playerzustände, Tabellen/Listen, eigene CSS-Regeln, Cookie-Sperren, Formularvalidierung und HTTPS-Übertragung mit bestätigter Antwort. Zusätzlich wurden lokale Icon-Schriften, Sidebar-Ziehen, Versanddialog, Cookie-Wall mit Scrollsperre und alle elf Bewegungen in Chrome geprüft, einschließlich Mobilvorschau bei 390 px. Dabei traten keine JavaScript-Fehler auf. Die echte E-Mail-Zustellung muss nach Einrichtung des Versanddienstes auf der veröffentlichten Website geprüft werden.
