# Gestaltbare Navigation

Links „Seiteneinstellungen → Navigation“ öffnen oder auf der Leinwand „Navigation gestalten“ am Header wählen. Die Einstellungen sind in „Links“, „Kopfzeile“ und „Menü & Toggle“ aufgeteilt.

## Links und Seiten

- „Automatisch“ erzeugt eine gemeinsame Liste aus Projektseiten und den benannten Ankern der Startseite. Der Kontakt-Button wird bei vorhandenem Kontaktabschnitt ergänzt. Sobald eine Zeile bearbeitet, umsortiert oder entfernt wird, entsteht eine eigene Linkliste. Über das Auswahlfeld kann wieder zur automatischen Liste gewechselt werden.
- Mit „Link hinzufügen“ einen Menüpunkt anlegen. Als Ziel stehen Seiten, Abschnitte aller Seiten und externe Adressen zur Verfügung. Beschriftung leer lassen, um automatisch den Seitennamen oder Abschnittsnamen zu verwenden. Jeder Link kann als normaler Text oder als Button erscheinen. Buttons verwenden das globale Button-Design.
- „Neue Seite anlegen“ erstellt die Seite und bietet „Zur Navigation hinzufügen“. Wenn die Kopfzeile ausgeblendet ist, kannst du sie gleich mit „Kopfzeile anzeigen“ aktivieren. Den Menülink abwählen, wenn sie beispielsweise nur aus dem Footer erreichbar sein soll. Nach dem Anlegen kann ein Abschnitt der neuen Seite als zusätzliches Linkziel gewählt werden.
- „Seiten verwalten“ öffnet die Seitenliste. Der Stift ändert Name und Dateiname, die Startseite behält index.html. Verweise in der Navigation nutzen stabile IDs und folgen dem neuen Dateinamen. Manuell getippte externe Adressen werden nicht umgeschrieben.
- Bei Abschnittslinks wird auf derselben Seite ein Fragment wie #kontakt erzeugt. Auf anderen Seiten lautet es etwa studio.html#kontakt. Abschnitte ohne selbst gewählten Anker bekommen eine stabile Sprungmarke. Auch doppelt eingegebene Ankernamen erzeugen eindeutige Ziele im exportierten HTML.
- Wird eine verlinkte Seite oder ein Abschnitt gelöscht, bleibt der Menüeintrag im Editor als „Ziel fehlt“ sichtbar. Ein neues Ziel wählen oder den Eintrag entfernen. Im Website-Export wird der ungültige Link ausgelassen und als Warnung gemeldet.

## Kopfzeile

Hintergrund als Farbe, linearen oder radialen Verlauf mit mehreren Farbstopps, optimiertes Bild mit Überlagerung oder transparent gestalten. Die zusätzliche große Farbvorschau entfällt; die Änderungen erscheinen direkt auf der Leinwand. Schrift-/Hoverfarbe, Schriftgröße und -stärke, Linkabstände, Ausrichtung, seitliche/vertikale Abstände und Logoabmessungen lassen sich einstellen. Der Schieberegler „Logogröße“ skaliert Höhe und maximale Breite proportional von 25 bis 300 %. Transparenz zeigt den globalen Seitenhintergrund; die Kopfzeile bleibt im normalen Dokumentfluss. „Beim Scrollen oben halten“ macht sie sticky. Bei vorhandener Laufzeit werden Ankerabstände an ihre gemessene Höhe angepasst.

## Menüschalter und geöffnete Menüfläche

Oben „Sichtbare Navigationslinks“ oder „Menü über Schalter öffnen“ für die aktuelle Ansicht wählen. Standardmäßig sieht Desktop die Links direkt; Tablet und Mobil verwenden einen Schalter. Die vier Öffnungsarten sind Vollfläche, nach unten, von links und von rechts. Seitenmenüs haben eine einstellbare Breite. Vollbild-/Seitenmenüs dunkeln den Hintergrund ab und sperren das Scrollen, Aufklappmenüs schließen auch beim Klick außerhalb.

Die geöffnete Menüfläche hat einen eigenen Hintergrund (Farbe, Verlauf, Bild oder transparent), Schrift- und Hoverfarben, Schriftgröße, Linkabstände und Innenabstände. Verläufe verwenden den gewohnten Farbstopp-Editor: bis zu 32 Farben mit eigener Deckkraft hinzufügen, auf dem Balken verschieben, über Prozentwerte positionieren und entfernen. Die Textposition lässt sich horizontal (links, mittig, rechts) und vertikal (oben, mittig, unten) kombinieren. Lange Menüs bleiben unabhängig von der Position scrollbar. Für Aufklappmenüs ist zusätzlich die Rundung einstellbar. Über „Menü auf der Leinwand öffnen“ kann während der Gestaltung getestet werden. Im geöffneten Vollbild-/Seitenmenü zeigt die Leinwand einen begrenzten Ausschnitt; im Vorschaufenster gilt die tatsächliche Fensterhöhe.

Für den Schalter stehen Linien, Punkte, Plus, Text oder ein eigenes Bild zur Verfügung. PNG, SVG, WebP und JPG werden unterstützt; SVG wird bereinigt. Symbolfarbe, Hintergrund, Größe, Rundung und Rahmen sind einstellbar. Beim Hover gibt es nur Hintergrund und Rahmenfarbe; die Symbolfarbe bleibt gleich. Doppelte Felder für Rahmenbreite und Rahmenfarbe entfallen. Bei einem eigenen Bild skaliert der Regler „Schalterbildgröße“ das Bild proportional von 25 bis 500 %, unabhängig von der Mindestgröße des Schalters. Der Schalterrahmen kann eine gemeinsame Rundung, vier einzeln einstellbare Ecken oder eine vollständig runde Form erhalten. Quadratische Schalter werden dabei kreisrund, breitere Schalter kapselrund. Der Reiter „Schließsymbol“ bietet unabhängige Farben, Rahmen, Rundungen, Button-Größe und X-Größe für den Schließen-Button. Sein Hover umfasst ebenfalls nur Hintergrund und Rahmenfarbe. Bestehende Projekte übernehmen bei der ersten Umstellung die bisherige Gestaltung; danach sind beide Buttons unabhängig. Ein zusätzlicher Text neben dem Symbol ist möglich. Das Menü hat einen eigenen Schließen-Button und schließt per Escape oder nach Linkauswahl. Vollbild-/Seitenmenüs halten den Tastaturfokus innerhalb der Menüfläche und deaktivieren den übrigen Seiteninhalt bis zum Schließen. Reduzierte Bewegung wird berücksichtigt.

## Ansichten und Export

Menüpunkte, sticky und die drei Anzeigearten sind gemeinsam verwaltet. Gestaltung und Öffnungsart können für Tablet und Mobil separat überschrieben werden. Beide erben zunächst Desktop, jedoch keine Überschreibungen voneinander. „Desktop-Gestaltung übernehmen“ entfernt alle eigenen Gestaltungswerte der gewählten Ansicht; die Anzeigeart bleibt erhalten. Änderungen werden lokal gespeichert, über JSON gesichert und können rückgängig gemacht werden.

Im ZIP bleiben HTML, styles.css, script.js und Assets getrennt. Header-/Menübilder und Bildschalter werden dedupliziert als Dateien abgelegt. Schriftvorschau und lokaler Font-Export funktionieren weiterhin wie zuvor. Sind überall nur sichtbare Links eingestellt und weder sticky noch andere Interaktionen vorhanden, braucht die Website keine script.js. Menüs benötigen die mitgelieferte Datei.

## Erster Prüfdurchgang

1. „Navigation → Kopfzeile“: einen Verlauf einstellen. Zwischen Desktop und Tablet wechseln und nur auf Tablet den Innenabstand verändern.
2. „Links“: eine Seite hinzufügen und einen Abschnitt der Startseite als weiteren Menüpunkt wählen. Reihenfolge und Buttondarstellung ausprobieren.
3. „Menü“: für Tablet Vollfläche, für Mobil ein Seitenmenü wählen. Je einen passenden Hintergrund und eine Schriftgröße setzen; optional ein SVG-Schalterbild hochladen.
4. In der Vorschau öffnen, schließen, Escape und Tab testen. Zu einer anderen Seite und zurück zu einem Anker auf der Startseite navigieren.
5. Website-ZIP entpacken und Navigation bei 1120, 768 und 390 px prüfen. Dateien gemeinsam hochladen.

Syntaxprüfung, SASS-Build und die automatisierten Tests sind erfolgreich. DOM-Tests prüfen unter anderem Seitenanlage/Umbenennung, Linktypen, Reihenfolge, Undo, SVG-Upload, Fokusführung, Breakpointwechsel und exportierte lokale Ressourcen. Eine visuelle Prüfung über direkte Browsersteuerung war mangels verbundenem Browser nicht möglich.
