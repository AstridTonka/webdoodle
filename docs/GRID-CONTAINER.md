# Grid-Container

Die Spalten sind frei platzierbare Grid-Flächen. Unterschiedliche Breiten und Höhen ergeben versetzte Layouts im Masonry-Stil.

- Das Raster bleibt fest und hat keine ziehbaren Trennlinien. Nur die inneren Spalten lassen sich verändern.
- Am kompakten Namensgriff eine Spalte horizontal und vertikal verschieben. Der Griff erscheint beim Darüberfahren, bei Auswahl oder Tastaturfokus.
- Rechts die Breite ziehen, unten die Höhe und an der Ecke beides gleichzeitig. Drei Griffe erscheinen beim Darüberfahren oder nach Auswahl einer Spalte.
- Die Flächen rasten an den tatsächlichen Rasterlinien ein, auch bei unterschiedlich breiten Spalten oder hohen Zeilen. Die gegenüberliegende Kante bleibt beim Ziehen einer Kante stehen.
- Beim Aufziehen wandert zunächst die gemeinsame Kante: Nachbarspalten werden entsprechend kleiner oder größer. Auch durchgehende Kanten an T-Verbindungen bleiben zusammen. Erreicht ein Nachbar seine Mindestgröße von einem Rasterfeld, wächst die gezogene Fläche weiter und betroffene Nachbarn weichen nach unten aus. Inhalte und Gestaltung bleiben erhalten.
- Beim Verschieben und Aufziehen können belegte Nachbarspalten nach unten rücken. Der Container wächst bei Bedarf bis zu 24 Rasterzeilen. Bei mehreren belegten Zeilen ändert das Ziehen die einzelne Fläche; die Rasterbreiten anderer Zeilen bleiben erhalten.
- Mit „Überlappende Flächen erlauben“ bleiben Nachbarspalten stehen. Über Ebenen lassen sich Flächen übereinanderlegen.
- Während des Ziehens zeigt die Leinwand die komplette neue Aufteilung. Erst beim Loslassen wird sie gespeichert, als ein Rückgängig-Schritt. Escape, ein abgebrochener Zeigerkontakt oder der Verlust der Zeigeraufnahme verwirft den Zug.
- Die Spaltenaktionen stehen oberhalb des Containers und lassen die Ziehgriffe frei. Beim Einfügen eines Bausteins werden die Spaltengriffe ausgeblendet; der Inhalt hat einen eigenen Bereich unter dem Namensgriff.
- Pfeiltasten am Namensgriff verschieben; Umschalt + Pfeil ändert Breite oder Höhe. An den Kanten und Ecken verändern die passenden Pfeiltasten die jeweilige Kante.
- Desktop, Tablet und Mobil lassen sich getrennt gestalten. Neue Zeilen und verschobene Flächen werden nur für das aktuelle Gerät gespeichert. Mobil stapelt die Flächen zunächst untereinander.

Spaltenzahl und Zeilenhöhe werden im Einstellungsbereich festgelegt. Die Zeilenzahl ergibt sich automatisch aus den Flächen: Neue oder größer gezogene Flächen fügen Zeilen hinzu, leere Zeilen unten fallen weg. Die Höhe des ganzen Grids lässt sich am Griff ↕ unten mittig ziehen; dabei wachsen oder schrumpfen alle Zeilen gemeinsam und füllen den Rahmen genau aus (Zahlenwert: „Zeilenhöhe“, auch unter Stil → Größe). Zusätzliche Zeilen erhalten dieselbe Basishöhe; vorhandene Rasterlinien verschieben sich beim Ziehen nicht. Bisherige individuelle Zeilenverhältnisse bleiben als feste Höhen erhalten. Die Vorschau aktualisiert nur veränderte Spalten beim Einrasten und vermisst nicht bei jeder Zeigerbewegung die gesamte Leinwand.

Der Export verwendet CSS Grid mit `grid-column`, `grid-row` und Gerätewerten in Media Queries. Die Verschiebegriffe und die Berechnung beim Bearbeiten werden nicht exportiert. Für die Aufteilung der Flächen ist kein Layout-JavaScript nötig.
