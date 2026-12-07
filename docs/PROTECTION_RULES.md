---
id: LOP-DOC-0003
schemaVersion: 1
status: active
references: [LOP-RULE-0001, LOP-RULE-0002, LOP-RULE-0003, LOP-RULE-0004, LOP-RULE-0005, LOP-RULE-0006]
---
# Schutzregeln und Nachweisgrenzen

## LOP-RULE-0001 — Manuelle Dokumentfassung schützen

Automatische Segmentübernahme darf nichtleeren Text mit `source=manual` nicht ersetzen. Bewusstes Ersetzen benötigt den bestehenden Dialog. Undo muss die vorherige Fassung wiederherstellen können. `loadExample` ersetzt Text dagegen derzeit ohne Bestätigungsdialog; diese bestehende Ausnahme nicht als allgemeine Überschreibsicherheit darstellen.

## LOP-RULE-0002 — Originalaudio erhalten

Segmentaktionen ändern nur Zeitreferenzen und Transkripte. Sie dürfen den Original-Blob nicht schneiden oder überschreiben. Import ersetzt Audio nach bestehender Bestätigung; neue Sitzung darf nach Bestätigung löschen. Browserpersistenz ist kein unabhängiges Backup.

## LOP-RULE-0003 — Korrekturen revisionsgebunden übernehmen

Vor Übernahme Revision, ganzzahlige Positionen, Originalausschnitt und Überschneidungen prüfen. Ergebnisse einer inzwischen geänderten Dokumentfassung verwerfen. Eine Prüfung erzeugt zunächst Vorschläge. Redux `applyCorrections` selbst prüft keine Fundstellen: Aufrufer müssen den Validator verwenden.

## LOP-RULE-0004 — Oberfläche und Bedienung erhalten

100dvh-Shell, linkes Aufnahmepanel, vier Tabs, Farben, Beschriftungen, interne Scrollbereiche und Bestätigungsdialoge erhalten, soweit keine ausdrücklich beauftragte Fehlerbehebung/Erweiterung anderes erfordert. Abweichung im Änderungsnachweis benennen. Für die Dokumentationseinführung werden ausführbare Syntax und statische Einstiegsdatei gegen die Baseline geprüft.

## LOP-RULE-0005 — Speicherkontrakt bewahren

`lopsta-v002-session`, JSON-Version 2, IndexedDB `lopsta-dicteren-v002`, DB-Version 1, Store `audio` bleiben kompatibel. Änderungen erfordern Migration, Fehlerpfad und Wiederherstellungsprüfung. Audio und Metadaten liegen in getrennten Speichern ohne gemeinsame Transaktion. Keine Garantie atomarer Speicherung behaupten.

## LOP-RULE-0006 — Asynchrone Ergebnisse und Ressourcen kontrollieren

Neue Abläufe müssen Besitzer, Lebensdauer, Sperren und Umgang mit veralteten Ergebnissen dokumentieren. Streams, AudioContext, Object URLs und Timer freigeben. Audiojobs prüfen Token, Audio-ID, Revision und Bufferbesitz. Segment-Undo ist während des Jobs gesperrt; Restore-Ergebnisse verlangen passende Ressourcenepoche und Audio-ID. Nachweise und verbleibende Grenzen stehen in `KNOWN_LIMITATIONS.md`; physischer Modellabbruch wird nicht zugesichert.
