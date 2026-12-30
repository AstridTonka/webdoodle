# Flex-Container

Das Layout orientiert sich am [Kadence Row Layout Block](https://docs.nexcess.com/software/kadence/row-layout-block/): Spaltenzahl wählen, eine visuelle Aufteilung auswählen und anschließend die einzelnen Spalten gestalten.

- Eine bis sechs Standardspalten pro Zeile, mit passenden Vorlagen je Spaltenzahl.
- Ohne eigene Hintergrundfarbe zeigt die Deckkraft 0 %. Die automatische Einstellung bleibt transparent; eine gesetzte Farbe zeigt ihre tatsächliche Deckkraft.
- Unter „Stil → Rahmen gestalten“ lassen sich Rahmenbreite, Linienart und Farbe gemeinsam oder je Seite einstellen. „Rahmenfüllung → Farbverlauf“ bietet mehrere Farbstopps, deren Deckkraft und Position sowie lineare oder radiale Verläufe. Der Verlauf läuft über den gesamten Rahmen, erhält Rundungen und lässt den Innenbereich transparent. Gerätewerte und Rückgängig gelten auch für Rahmenverläufe; der Export verwendet CSS ohne zusätzliches Layout-JavaScript.
- Eine neue Spaltenzahl oder Layout-Vorlage ersetzt die Einzelbreiten für das aktuelle Gerät. Eine neue Spaltenzahl startet mit gleich breiten Spalten. Inhalte, Spaltenstile und eigene Breiten anderer Geräte bleiben erhalten; Undo stellt die vorherige Aufteilung wieder her.
- Breiten direkt über die Trennlinien einstellen. Eine Trennlinie verändert nur die beiden benachbarten Spalten derselben Zeile. Andere Zeilen und die gemeinsame Standardaufteilung bleiben erhalten.
- Unter „Layout“ steht die vertikale Inhaltsausrichtung im Vordergrund: oben, mittig, unten oder gleichmäßig verteilen. Die Optionen folgen der Inhaltsrichtung; bei nebeneinanderstehenden Inhalten steuert die vertikale Ausrichtung deren Höhe und Position. Richtung, horizontale Ausrichtung und Textausrichtung liegen unter „Weitere Inhalts-Einstellungen“. Es gibt keine zusätzliche numerische Breiteneingabe.
- Beispiel für unabhängige Zeilen: fünf Spalten hinzufügen; die ersten beiden auf ½ und die folgenden drei auf ⅓ setzen. Die Abstände werden berücksichtigt, sodass zwei halbe beziehungsweise drei Drittel-Spalten jeweils eine volle Zeile ergeben. Bei eigenen Breiten bestimmt deren Summe den Umbruch.
- Tablet übernimmt zunächst die Desktop-Einzelbreiten. Mobil verwendet ohne eigene mobile Einzelbreite die gestapelte Standardaufteilung. Die Breite kann je Gerät separat gezogen oder im Hauptcontainer auf die Standardaufteilung zurückgestellt werden. Bei Richtung „Untereinander“ bleiben die Spalten über die volle Breite gestapelt.
- Auch individuelle Breiten lassen sich direkt im Canvas ziehen, in jeder umgebrochenen Zeile. Die letzte Spalte jeder Zeile hat einen eigenen Griff an der freien Außenkante, auch wenn weitere Spalten in derselben Zeile stehen. Damit lässt sich übriger Platz bis zum Zeilenende ausfüllen. Nachbarbreiten, Spaltenabstände und Außenabstände begrenzen die mögliche Breite; bestehende Zeilen werden beim Verbreitern nicht auseinandergerissen. Bei Richtung „Untereinander“ erscheinen keine Griffe. Die gemeinsame Breite eines gezogenen Spaltenpaars bleibt erhalten; die gespeicherten Prozentwerte berücksichtigen die Abstände.
- Pfeiltasten verändern die Aufteilung um einen Prozentpunkt, Umschalt + Pfeil um fünf. Escape oder ein abgebrochener Zeigerkontakt stellt den vorherigen Zustand wieder her. Ein abgeschlossener Zug entspricht einem Undo-Schritt. „Alle Spalten auf Standardbreite“ setzt die Einzelbreiten für das aktuelle Gerät zurück.
- Desktop bildet die Basis. Tablet übernimmt zunächst Desktop; Mobil stapelt die Spalten standardmäßig. Eigene Gerätewerte bleiben unabhängig voneinander.
- Die Reihenfolge lässt sich je Gerät umkehren. „Geräte-Layout zurücksetzen“ entfernt die Layout-Anpassungen dieses Geräts; individuelle Spaltenstile bleiben erhalten.
- Spalten- und Zeilenabstand, gleiche Höhe oder vertikale Ausrichtung, maximale Inhaltsbreite und Mindesthöhe sind separat einstellbar.
- Weitere Flex-Einstellungen enthalten Richtung, Umbruch, Verteilung und Wachstum.
- Weniger Spalten pro Zeile erhalten vorhandene Spalten und ihre Inhalte in weiteren Zeilen.
- „+ Spalte hinzufügen“ gibt es im Einstellungsbereich und direkt am Container. Bei drei Standardspalten pro Zeile beginnt die vierte ohne eigene Breiten eine neue Zeile. Hinzugefügte Spalten bleiben auch beim Wechsel der Layout-Vorlage erhalten.
- „Spaltenabstände“ fasst Spalten- und Zeilenabstand zusammen. Die Mindesthöhe unterstützt px, vh, %, rem und em, einschließlich Dezimalwerten. Prozentwerte benötigen eine festgelegte Höhe im übergeordneten Bereich.
- Hintergründe, Rahmen und Abstände bleiben für den Hauptcontainer und jede Spalte einzeln bearbeitbar.
- Unter „Stil → Schriftfarben“ lassen sich Fließtext, Überschriften, Links und Link-Hover für Container und einzelne Spalten getrennt färben. Leere Werte übernehmen die übergeordneten Einstellungen. Eigene Farben einzelner Textbausteine bleiben vorrangig.
- Unter „Design → Schriften“ stehen dieselben Farbrollen als globale Einstellungen zur Verfügung, mit einer Link-Vorschau für den Hover-Zustand.

Vorschau und HTML-Export verwenden dieselbe Geräteauflösung und dieselben Layout-Variablen. Die Inhaltsbereiche heißen im Editor „Spalte“; bisherige automatisch vergebene Namen wie „Div 2“ werden beim Normalisieren übernommen als „Spalte 2“.

Individuelle Breiten verwenden eine gemeinsame Flex-Regel und gezielte CSS-Variablen pro betroffener Spalte. Gerätabweichungen erhalten nur die nötigen Regeln in Media Queries. Der Export benötigt für Breiten und Umbruch kein JavaScript, keine zusätzlichen Zeilen-Wrapper und keine berechneten Pixelpositionen. Grid bleibt für die Platzierung über feste Rasterlinien zuständig.

Dies setzt die grundlegende Spaltenbedienung um. Kadence-Funktionen wie dekorative obere und untere Formtrenner sind damit noch nicht enthalten.
