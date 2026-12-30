# Beiträge und Ebenen

Beide Funktionen gehören zum lokalen Baukasten und werden mit dem Projekt gespeichert. Die fertige Website benötigt dafür keinen zusätzlichen Dienst und keine Datenbank.

## Beiträge schreiben

1. Links **Seiteneinstellungen → Beiträge → Beitrag schreiben** öffnen.
2. Titel, Datum, Kategorie, optional Autor/in, Kurztext und Inhalt eintragen. Eine Leerzeile beginnt einen Absatz; eine einzelne neue Zeile erzeugt einen Zeilenumbruch. Der Inhalt wird als Text ausgegeben.
3. Ein Vorschaubild hochladen und einen Alternativtext ergänzen. Bilder werden beim Upload optimiert.
4. **Entwurf** zum Vorbereiten oder **Veröffentlicht** für den nächsten Website-Export wählen. Angeheftete Beiträge stehen zuerst, danach die neuesten. Das Datum ist ein angezeigtes Beitragsdatum; es gibt keinen automatischen Veröffentlichungszeitplan.
5. Speichern und über **Vorschau** prüfen. Auch Entwürfe sind intern ansehbar.

Beiträge können gesucht, bearbeitet, als Entwurf kopiert und gelöscht werden. Änderungen sind rückgängig machbar. Pro Projekt sind bis zu 200 Beiträge vorgesehen.

## Beiträge auf der Seite anzeigen

Über **Seiteneinstellungen → Beiträge → Beitragsübersicht einfügen** oder die Beitragsübersicht im Werkzeugkasten eine Übersicht platzieren. Rechts stehen Überschrift, Kategorie, Beitragsanzahl und die sichtbaren Metadaten zur Verfügung. Unter **Stil** lassen sich Karten oder Liste, Spalten, Abstände, Bildhöhe, Kartenrundung und Kartenhintergrund einstellen. Globale Farben und Schriften werden mitverwendet; Tablet und Mobil können eigene Stilwerte erhalten.

Die vollständige Beitragsseite übernimmt den Kartenstil der ersten Beitragsübersicht. Ihre Adresse wird unter „Beiträge“ angezeigt, normalerweise `news.html`; diese kann unter Navigation als eigener Link eingetragen werden. Konflikte mit vorhandenen Seiten werden durch einen anderen Präfix vermieden, etwa `news-2`.

## Veröffentlichen

Der Export erzeugt die Gesamtübersicht und eine eigene HTML-Datei je veröffentlichtem Beitrag. Beitragsseiten enthalten Titel, Datum, Kategorie, Autor/in, Bild, Inhalt und den Rücklink zur Übersicht. Die Vorschau unterstützt die Links zwischen normalen Seiten und News-Seiten.

Entwürfe und ausschließlich dort verwendete Bilder werden nicht als Website-Dateien ausgeliefert. Die separat gesicherte Projektdatei enthält weiterhin alle Entwürfe. News-Bilder laufen auch beim Export durch die Bildoptimierung und werden als lokale Assets mitgeliefert. Die Gestaltung liegt in der gemeinsamen `css/site.css`.

Nach Änderungen neu exportieren und die Website-Dateien auf den Webspace laden. Wenn ein bereits veröffentlichter Beitrag gelöscht, zum Entwurf zurückgesetzt oder umbenannt wird, seine bisherige HTML-Datei dort zusätzlich entfernen. Ein statischer Export kann vorhandene Dateien auf dem Webspace nicht selbst löschen.

## Layout mit Ebenen

1. Unter **Layout & Bereiche → Ebenen-Container** einen Ebenen-Container einfügen.
2. Den Bereich auswählen und rechts über **+ Bild**, **+ Text** oder **+ Button** Inhalte ergänzen. Weitere Elementarten können hineingezogen oder links eingefügt werden. Bilder, Videos und Slider füllen den Bereich zunächst ganz aus (typisch als Hintergrund); Texte, Überschriften und Buttons starten mit 80 % Breite und automatischer Höhe, damit der Bereich und darunterliegende Ebenen erreichbar bleiben.
3. Rechts in der Ebenenliste ein Element auswählen. Auch verdeckte Elemente bleiben dort erreichbar. Auf der Zeichenfläche führt **↑ Übergeordnet** in der Werkzeugleiste, auch beim Bearbeiten eines Textes, zurück zum Ebenen-Bereich. Der erste Knopf der Werkzeugleiste ist immer der Griff des aktiven Elements (⠿ Name), auch beim Bearbeiten eines Textes.
4. Unter **Stil → Position in den Ebenen** Position, Breite und Höhe in Prozent einstellen; bei eingefügten Layout-Containern stehen diese Werte unter **Erweitert** beziehungsweise **Position**. Ein größerer **z-index** legt das Element weiter nach vorne. Höhe 0 bedeutet automatisch: so hoch wie der Inhalt. Über das Raster mit neun Feldern wird eine Ebene **oben, mittig oder unten** und jeweils **links, mittig oder rechts** verankert; sie bleibt dort, auch wenn sich ihre Höhe ändert (z. B. Textumbruch auf dem Handy), und kann je Gerät anders verankert werden. „Frei positionieren“ nutzt wieder „Von links“ und „Von oben“; Verschieben auf der Zeichenfläche stellt automatisch auf frei. **Ganze Fläche** und **Volle Breite** setzen die Größe in einem Schritt. Text in einer Ebene zentriert zusätzlich „Textausrichtung: Mitte“. Bilder richten sich zusätzlich innerhalb ihrer Ebene nach der Position aus, damit „unten mittig“ auch bei einer Ebene über die ganze Fläche wirkt. Bilder in Ebenen zeigen standardmäßig das ganze Bild; Zuschneiden ist unter „Bild einpassen“ wählbar. „Höhe (Zeilen)“ eines Ebenen-Bereichs hebt eine zuvor mit ↕ gezogene feste Höhe auf.
5. Inhalte am Ziehgriff innerhalb des Bereichs verschieben. Ihre Stapelreihenfolge bleibt erhalten; beim Ziehen bleiben sie im Rahmen.

Der äußere Rahmen ist relativ positioniert; seine direkt eingefügten Elemente liegen absolut darin. Ein Container mit Inhalt zählt als eine gemeinsame Ebene. Verschachtelte Ebenen-Bereiche haben eine eigene Stapelreihenfolge. Die z-index-Eingabe erscheint nur für direkte Inhalte eines Ebenen-Bereichs. Beim Verschieben in einen normalen Container wird diese Einstellung entfernt.

Mindesthöhe, Hintergrund, Rahmen und Schatten des Bereichs sind einstellbar. Überstehende Inhalte können abgeschnitten werden. Position, Größe, z-index, Mindesthöhe und Abschneiden können für Tablet und Mobil separat eingestellt werden. Für längere Texte ausreichend Höhe vorsehen.

## Code und Prüfung

- `builder/news.mjs`, `builder/news-ui.mjs`: Beiträge, URLs, Ausgabe und Redaktion.
- `builder/stack-layout.mjs`, `builder/stack-ui.mjs`: Stapelreihenfolge, Geometrie, Ziehen und Bedienelemente.
- `assets/scss/builder/_news.scss`, `assets/scss/builder/_stack.scss`: Ausgabe-Stile; mit `npm run styles:build` kompilieren.

218 Modell-, Export- und Laufzeittests sowie 102 Bedienungstests bestanden. In Chrome zusätzlich News-Bildupload auf 1920 px, Entwurfsvorschau, Veröffentlichung, Seitennavigation, statischen Export sowie sichtbare Stapelreihenfolge, verdeckte Ebenenauswahl, freies Ziehen und unabhängige Mobilwerte geprüft. Keine JavaScript-Fehler. Der Export wurde über einen eigenen lokalen Testserver mit den erzeugten HTML-, CSS-, JS- und Bilddateien geöffnet.

Der Code bleibt Bestandteil des Baukastens und kann erweitert werden. Vorgefertigte Bausteine bleiben eine spätere Aufgabe.
