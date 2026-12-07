---
id: LOP-DOC-0005
schemaVersion: 1
status: active
references: [LOP-DATA-0001, LOP-DATA-0002, LOP-DATA-0003, LOP-DATA-0004, LOP-DATA-0005, LOP-DATA-0006, LOP-DATA-0007, LOP-DATA-0008, LOP-RULE-0005]
---
# Daten und Persistenz

Vollständige Feldtypen stehen in src/contracts.js. Stabile Dokumentations-IDs identifizieren Bausteine; Laufzeit-UUIDs identifizieren Aufnahmen/Segmente. Textpositionen sind UTF-16-Indizes mit exklusivem Ende, keine Byte-/Codepointpositionen. Audiogrenzen und dekodierte Dauer sind ungerundete Sekunden. Automatische neue Grenzen beruhen auf Samplepositionen; äußere Altgrenzen bleiben auch zwischen Samples exakt erhalten. Anzeige/Eingabe darf gerundet sein, unverändert angezeigte Werte verlieren beim Speichern keine Präzision.

| Slice | Persistent | Flüchtig |
| --- | --- | --- |
| document | text, revision, source | undo, redo, savedAt-Feld |
| audio | id, name, duration, size, mime, segments, selectedId, segmentation, segmentBackup | undoSegments, transcription, transcriptionMessage, transcriptionProgress, revision, jobId, jobPhase |
| proof | nichts | Revision, Fundstellen, Auswahl, Filter, Hinweis |
| session | nichts | Aufnahmestatus, Zeit, Pegel, Fehler, Gerätekennung |
| logs | nichts | maximal 140 Meldungen |

Der Prüftab hält zusätzlich eine flüchtige Arbeitsfassung, die Basisrevision, Entwurfsversion, Wortfundstellen, Änderungsmarkierungen und Jobsperre lokal. Tabwechsel erhält sie; Dokumentwechsel verwirft sie. Sie werden nicht gespeichert. Der bisherige proof-Slice bleibt für bestehende Verträge verfügbar, steuert den überarbeiteten Tab jedoch nicht.

Gespeichertes savedAt steht auf Envelope-Ebene, nicht im DocumentState-Feld. Die Speicheranzeige ist React-Zustand und bestätigt nur den Metadaten-Schreibaufruf.

## Speicherschnittstelle

| Medium | Schlüssel/Schema | Daten |
| --- | --- | --- |
| localStorage | `lopsta-v002-session`, version 2 | StoredSession-JSON |
| IndexedDB | `lopsta-dicteren-v002`, Version 1, Store audio | Blob unter Audio-ID |
| Browsercache | Modellbibliothek | Modellressourcen; nicht durch Projekt migriert |

loadBlob dekodiert, speichert neuen Blob und ersetzt danach sichtbare Ressourcen/Metadaten. Import löscht alten Blob erst nach erfolgreichem Laden. Autosave schreibt nach 650 ms ohne weitere relevante Änderung. Keine gemeinsame Transaktion beider Speicher, kein garantierter Flush beim Schließen.

## Wiederherstellung und Fehler

restoreSession akzeptiert version=2 und fängt JSON-/Zugriffsfehler ab, validiert aber nicht das gesamte Schema. Document-Hydration prüft string-text und Revision; Audio-Restore übernimmt definierte Felder, validiert Segmente (einschließlich erlaubter langer Altbereiche) und normalisiert optionale Vorbereitung/Sicherung. Ungültige Pflichtmetadaten führen zum Fehler und verhindern automatisches Überschreiben des gespeicherten Zustands. Anschließend lädt AudioProvider den Blob asynchron. Fehlender Blob/Dekodierungsfehler erzeugt Log, setzt Metadaten nicht zurück. Audio bereit beweist daher keine erfolgreiche Dekodierung.

## Migration

Vor Formatänderung alten Lesevertrag und synthetische Beispieldaten sichern. Neue Version nur mit Migration, Tests für fehlende/beschädigte Felder, Speicherfehler und Rückfallstrategie einführen. Alte Daten erst nach verifizierter Übertragung entfernen. Schemawechsel niemals allein aus Produktversion ableiten. Die Erweiterung vom 2026-10-28 belässt Schlüssel und Schema 2; sie ergänzt optionale Felder.

## Undo und Ressourcen

Dokument-Undo speichert Text/Herkunft, normalerweise maximal 50 Stände; Segment-Undo bis zu 25 Segmentlisten. Beide gehen bei Wiederherstellung verloren. Segmentaktionen verändern keine Audiodatei. Buffer, Stream, Recorder, Audioelement und URLs gehören dem Provider; Modelle dem Servicecache. Dekodiertes Audio kann deutlich größer als der komprimierte Blob sein.

## Optionale Segmentierungsmetadaten (2026-10-28)

`segmentation` enthält `version:1`, `min:20`, `target:25`, `max:29` und `state:pending|ready|legacy`. Fehlende/unbekannte oder widersprüchliche Kennzeichen werden als legacy gelesen, niemals als Auftrag zur stillen Neusegmentierung. ready bleibt auch nach bewusstem Löschen aller Segmente erhalten. Laufende Jobs werden nicht restauriert.

`segmentBackup` enthält Audio-ID, savedAt, vollständige vorherige Segmentliste, selectedId und segmentation. Vor bestätigter Aufteilung langer Altbereiche wird diese Sicherung synchron persistiert; bei Schreibfehler bleibt die aktive alte Liste erhalten. Spätere bestätigte Konvertierung ersetzt die Sicherung mit Hinweis im Dialog. Wiederherstellung persistiert die alte Liste vor dem Redux-Commit und behält die Sicherung. Ungültige/fremde Sicherungen werden verworfen und gemeldet. Ältere App-Versionen können die Zusatzfelder beim Speichern verlieren. Browserstorage bleibt kein unabhängiges Backup.
