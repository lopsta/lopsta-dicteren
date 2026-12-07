---
id: LOP-DOC-0013
schemaVersion: 1
status: historical
references: [LOP-DOC-0004, LOP-DOC-0011]
---
> Historische v003-Dokumentation. Aktueller Vertrag: [Architektur](ARCHITECTURE.md), [Tests](TESTING.md), [Pflege](MAINTENANCE.md). Aussagen über bytegleiche Dateien gelten für den damaligen Vergleich, nicht für die heutige JSDoc-Ergänzung.

# Abnahmetest v003

## Browser-Workflow

- [ ] `npm install` und `npm run dev`, Browser öffnet die SPA ohne Electron.
- [ ] Auf 100dvh wird nur der Inhalt einzelner Panels gescrollt, nie `html` oder `body`.
- [ ] Nach Mikrofonfreigabe kann die Aufnahme gestartet, pausiert, fortgesetzt und beendet werden.
- [ ] Audio importieren, anhören und herunterladen.
- [ ] **Transkribieren** startet bei vorhandener Tonspur die Whisper-Pipeline; Modell wird initial geladen, danach wird Text im Text-Tab angezeigt.
- [ ] Die Tonspur zeigt eine Wellenform mit anklickbarem Cursor.
- [ ] Segment teilen, Segment bearbeiten, Segment anhören, Segment löschen, Löschung rückgängig machen.
- [ ] Benachbarte Segmente verbinden; nicht benachbarte werden abgelehnt.
- [ ] Ein Segment separat transkribieren und Segmenttext zum Dokument übernehmen.
- [ ] Beispieltext laden, `Text prüfen` lädt das deutsche Hunspell-Wörterbuch (nspell) sowie `Horizon-Labs/punctuation-restoration-small` für KI-Interpunktion.
- [ ] Wortkorrekturen und KI-Interpunktionsvorschläge einzeln und gesammelt annehmen; veränderten Text im Text-Tab prüfen.
- [ ] Nach einer Einzelkorrektur weitere Vorschläge ohne verschobene Fundstellen übernehmen.
- [ ] Bei offline/fehlendem Modell klare Fehlermeldung und nutzbare Teilfunktion der jeweils anderen Engine.
- [ ] Linke Spalte: „Neues Diktat“ öffnet denselben Sicherheitsdialog wie „Neue Sitzung“ im Kopfbereich.
- [ ] Einen Vorschlag **einzeln** und mehrere **gesammelt** übernehmen; tatsächliche Änderung im Text-Tab sehen.
- [ ] Änderung rückgängig machen; danach alte Korrekturvorschläge nicht ungeprüft verwenden.
- [ ] Manuelle Textkorrektur wird bei späterer Segmenttranskription nicht überschrieben.
- [ ] Neu laden: Text, Segmentliste und Audio werden lokal wiederhergestellt.
- [ ] Neue Sitzung: explizite Löschbestätigung; alte Sitzung wird zurückgesetzt.

## Automatisierter Stand

`npm test`: reine Segment- und Korrekturlogik. Für einen finalen Browser-Abnahmestand zusätzlich echte End-to-End-Tests ergänzen.

## Versionskonstanz

- [ ] Aufnahme- und Tonspur-Oberfläche gegenüber v002 (außer neuem Button) visuell unverändert.
- [ ] Segmentliste, Segmentbearbeitung und Einzeltranskription arbeiten wie in v002.
- [ ] Nach `npm install` liegen `public/dictionaries/de/index.aff` und `index.dic` vor.
- [ ] Produktionsbuild startet ohne Electron.

## Ergänzung Pausensegmentierung (2026-10-28)

- [ ] Vollständige Aufnahme/Import zuerst pending; beide Transkriptionsstarts bilden alle Segmente vor Erkennung.
- [ ] Pausenmitten relativ bei 20–29 s, Ziel/Rückfall 25 s; Original unverändert, kein Bereich über 29 s.
- [ ] Bestehende Zeilen einzeln bearbeiten/erkennen, Grenzen prüfen, Löschen/Undo, Neuladen.
- [ ] Altbestand bestätigen, vorherige Liste sichern und wiederherstellen; manueller Text bleibt geschützt.
- [ ] Tatsächliche Mikrofon-, Whisper- und Hörabnahme; verzögertes Restore, Tastatur und 700-px-Layout.

Diese offene Gesamtliste ersetzt nicht die konkreten Teilnachweise in docs/changes/2026-10-28-pause-segmentation.json.
