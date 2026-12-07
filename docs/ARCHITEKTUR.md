---
id: LOP-DOC-0012
schemaVersion: 1
status: historical
references: [LOP-DOC-0004, LOP-DOC-0011]
---
> Historische v003-Dokumentation. Aktueller Vertrag: [Architektur](ARCHITECTURE.md), [Tests](TESTING.md), [Pflege](MAINTENANCE.md). Aussagen über bytegleiche Dateien gelten für den damaligen Vergleich, nicht für die heutige JSDoc-Ergänzung.

# Technische Architektur v003

## Rahmen

- **Browser-only**: Vite + React (JSX) + Redux Toolkit + MUI Material.
- **Eine Seite**: ein einziges React-Root mit festem `100dvh`-Layout; interne Scrollbereiche.
- **Keine Electron-Dateien / kein IPC / kein AppShell / kein LopstaMenu**.

## Komponenten

- `src/app/App.jsx`: Sitzungswiederherstellung, automatische Speicherung, UI-Layout.
- `src/app/AudioContext.jsx`: Browser-Mikrofonaufnahme und Audiowiedergabe, Blob-Ressourcen, transkriptionsseitige Aktionen. **Keine großen Audioobjekte in Redux**.
- `src/features/RecordingPanel.jsx`: Aufnahme und globaler Transkribieren-Knopf.
- `src/features/Workspace.jsx`: vier echte MUI-Tabs.
- `TextTab.jsx`: gemeinsamer Text und Dokumentoperationen.
- `ProofreadingTab.jsx`: links markierter Text, rechts Vorschlagsliste, Auswahl und atomare Übernahme.
- `AudioTab.jsx`: Original-Wellenform, Abspielcursor, Segmentliste, Teilung, Zusammenführung, Editor, Einzeltranskription.
- `Waveform.jsx`: Waveform per Canvas, Browser-Audiobuffer; kontrollierte Segmentanzeige.
- `ConsoleTab.jsx`: strukturierte Diagnoseereignisse ohne vollständige Diktatpassagen.
- `src/services/transcriber.js`: lazy-loaded `@huggingface/transformers`, Whisper Tiny, 16-kHz-Audiosignale; nachträgliche Transkription bereits vorhandener Audiodaten.
- `src/services/storage.js`: Metadaten per LocalStorage und Blob in IndexedDB, Downloads per Object URL.

## Datenmodell

`state/store.js`: `document`, `audio`, `proof`, `session`, `logs`.

**Document** enthält `text`, `revision`, `source`, `undo`, `redo`. Revisionen werden bei jeder inhaltlichen Änderung erhöht. `source=manual` blockiert automatisch neue ASR-Texte. Für die bewusste Übernahme von Segmenttranskriptionen existiert ein Dialog.

**Audio** enthält `id`, `duration`, `name`, `segments[]`, `selectedId`, Bearbeitungshistorie und Transkriptionsstatus. Jeder Segmentdatensatz enthält `id,title,start,end,transcript,transcriptStatus`. Start/Ende referenzieren die Originalaufnahme in Sekunden; Audio bleibt unverändert.

**Proof** enthält eine geprüfte Dokumentrevision, positionsgebundene Vorschläge, ausgewählte IDs und Filter. Bei jeder Textänderung wird die alte Prüfung logisch veraltet. `applyCorrections` validiert Revision, Originalausschnitt, Koordinaten und Überschneidungen; ersetzt alle gewählten Bereiche von hinten nach vorne. Leere Originalbereiche (Satzzeichen einfügen) sind unterstützt.

## Asynchroner Workflow

1. Aufnahme: MediaStream → MediaRecorder-Blob → AudioContext für Dekodierung/Visualisierung → IndexedDB.
2. Segmentierung: lokale Energieanalyse vor Inferenz, danach Redux-Operationen auf Zeitgrenzen; kein physisches Zerschneiden der Audiodatei.
3. Transkription: Segment PCM → OfflineAudioContext (Mono, 16 kHz) → Whisper Tiny Pipeline → Segmenttext. Seit 2026-10-28 werden zuerst alle Segmente pausengesteuert gebildet (Ziel 25 s, hart 29 s); jeder Listeneintrag wird ungeteilt erkannt (Modell bleibt im RAM).
4. Dokument: Segmenttexte können zum gemeinsamen Dokument zusammengefügt werden. Manuell veränderte Inhalte werden nicht automatisch überschrieben.
5. Prüfung: `nspell`/deutsches Hunspell-Wörterbuch und Whistle-KI-Interpunktionsmodell (Transformers.js) → positionsgebundene Vorschläge → User-Auswahl → revisionssichere Dokumentaktualisierung und Undo. Konservative v002-Formatregeln bleiben ergänzend erhalten.

## Grenzen

- Tiny-Sprachmodell wird extern geladen; die initiale Offlinefähigkeit ist nicht garantiert.
- Das Modell erkennt insbesondere Kommasetzung und Satzzeichen, aber nicht fehlerfrei; nur explicit bestätigte Vorschläge werden übernommen. Bei Ausfall der externen Modelldateien bleiben die v002-Formatregeln als Teilfunktion verfügbar.
- Längere Aufnahmen können CPU/GPU und RAM belasten; ein Web Worker und modellseitige Fortschritts-/Abbruchkontrolle sind sinnvolle Folgearbeiten.
- Erstes Ziel ist ein vollständig browserbasierter **funktionsfähiger Prototyp**, kein freigegebener Produktionsbetrieb für vertrauliche Mandatsdaten.

## Änderungen v003 (gezielt gegenüber v002)

- **Historisch bei der damaligen Textprüfung unverändert (nicht für den Ausbau vom 2026-10-28):** alle Komponenten der Tonspur (`AudioTab.jsx`, `Waveform.jsx`, `AudioContext.jsx`), vier Tabs, gesamte Shell, Redux-Store und Transkriptionsservice.
- **Neu:** `services/whistleProofreader.js` lädt die beiden Sprachprüf-Engines aus whistle-diktierstudio bei Bedarf. Fehler werden separat abgefangen und verständlich angezeigt.
- **Neu:** `lib/whistleProofreading.js` bildet originale Textpositionen, wandelt Tokenklassifikationen in Einfügeoperationen um, kombiniert kollisionsfreie Vorschläge und revidiert die restlichen Offsets nach einer Einzelkorrektur.
- **Geändert:** `ProofreadingTab.jsx`: asynchrones `Text prüfen`; Vorhersagen bleiben Vorschläge; Einzel-/Sammelübernahme gehen durch die bestehende dokumentweite Redux-Aktion; Revisionskontrolle schützt veränderte Texte.
- **Geändert:** `RecordingPanel.jsx`/`App.jsx`: deutlich sichtbarer Button „Neues Diktat“ öffnet den vorhandenen Bestätigungsdialog.
- **Neu:** `scripts/prepare-dictionary.mjs`: nach `npm install` werden die Wörterbuchdateien in `public/dictionaries/de` bereitgestellt.

Es wurden keine weiteren Fach- oder UI-Komponenten aus v002 geändert. Interpunktionsmodellgewichte werden nicht im ZIP bereitgestellt.
