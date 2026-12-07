---
id: LOP-DOC-0014
schemaVersion: 1
status: historical
references: [LOP-DOC-0004, LOP-DOC-0011]
---
> Historische v003-Dokumentation. Aktueller Vertrag: [Architektur](ARCHITECTURE.md), [Tests](TESTING.md), [Pflege](MAINTENANCE.md). Aussagen über bytegleiche Dateien gelten für den damaligen Vergleich, nicht für die heutige JSDoc-Ergänzung.

# Unveränderte Komponenten gegenüber v002

Das Projekt v003 ist eine direkte Fortführung des bereitgestellten `LOPSTA_Diktierstudio_v002_Browser-App.zip`.

## Geänderte bestehende Dateien

- `package.json`: Version und Abhängigkeiten `dictionary-de`, `nspell` sowie postinstall-Wörterbuchvorbereitung.
- `src/features/ProofreadingTab.jsx`: asynchrone, zweigleisige Whistle-Prüfung und sichere Fortschreibung noch offener Fundstellen.
- `src/features/RecordingPanel.jsx`: gut sichtbarer Button „Neues Diktat“.
- `src/app/App.jsx`: Button öffnet den bereits in v002 vorhandenen Sicherheitsdialog.
- `README.md`, `docs/ARCHITEKTUR.md`, `docs/ABNAHME.md`: aktualisierte Dokumentation.

## Neu hinzugefügt

- `src/lib/whistleProofreading.js`: reiner Adapter für Wort- und Token-Fundstellen.
- `src/services/whistleProofreader.js`: Wörterbuch und KI-Interpunktion.
- `scripts/prepare-dictionary.mjs`: Vorbereitung des deutschen Wörterbuchs.
- `tests/whistleProofreading.test.js`: ergänzende Regressionstests.
- `docs/WHISTLE_INTEGRATION.md`: Herkunft und Nutzungsgrenzen.
- `public/dictionaries/de/README.md`: Herkunft/Lizenz der später installierten Dateien.

## Unverändert

Alle übrigen Dateien aus v002 sind bytegleich, insbesondere:

- `src/features/AudioTab.jsx`
- `src/features/Waveform.jsx`
- `src/app/AudioContext.jsx`
- `src/services/transcriber.js`
- `src/lib/segments.js`
- `src/state/store.js`
- `src/features/TextTab.jsx`
- `src/features/Workspace.jsx`
- `src/features/ConsoleTab.jsx`
- `src/app/theme.js`
- `vite.config.js`
- `src/main.jsx`

Damit bleiben Oberfläche und Verhalten der Tonspur v002 im Quellcode unberührt.
