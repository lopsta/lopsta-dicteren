---
id: LOP-DOC-0015
schemaVersion: 1
status: historical
references: [LOP-DOC-0004, LOP-DOC-0011]
---
> Historische v003-Dokumentation. Aktueller Vertrag: [Architektur](ARCHITECTURE.md), [Tests](TESTING.md), [Pflege](MAINTENANCE.md). Aussagen über bytegleiche Dateien gelten für den damaligen Vergleich, nicht für die heutige JSDoc-Ergänzung.

# Whistle-Integration v003 – Herkunft, Anpassung und Grenzen

## Vergleichsgrundlage

Quelle: Projekt `whistle-diktierstudio` (verfügbarer Quellstand `src/main.js`, README).
Es handelt sich bewusst **nicht** um einen Komplettimport der Whistle-App:
Die v002-React-/Redux-/MUI-App bleibt in Aufbau und Tonspurbedienung unverändert.

## Rechtschreibung

- Whistle: `nspell` und deutsche Hunspell-Dateien aus `dictionary-de` (`index.aff`, `index.dic`), `engine.correct(word)` und `engine.suggest(word)`.
- v003: dieselbe Browser-Technik; `scripts/prepare-dictionary.mjs` kopiert Dateien nach dem Installieren. Die Wortfundstellen werden an den aktuellen Redux-Dokumenttext und dessen Revision gebunden.
- Die v002-Vorschlagskarte zeigt den ersten konkreten nspell-Vorschlag pro unbekanntem Wort; weitere Alternativen würden eine von der Vorgabe ausgeschlossene UI-Änderung erfordern.

## Interpunktion

- Whistle: Transformers.js `pipeline('token-classification','Horizon-Labs/punctuation-restoration-small',{device:'wasm',dtype:'q8'})`.
- Whistle gruppiert maximal 65 Wörter zu einem Abschnitt, wertet Token-Endpositionen aus und setzt nur `. , ? : -` bzw. einen Gedankenstrich. Bereits vorhandene Interpunktion bleibt erhalten.
- v003: gleicher Modellaufruf und Segmentierungsansatz, aber keine direkt generierte Text-Zweitfassung: Es entstehen exakt positionierte, nachvollziehbare Vorschläge im **v002-Korrekturmodell**.
- Basis-Interpunktionsregeln der v002 (Abstände, Wiederholungen, Satzende) bleiben zusätzlich vorhanden.

## Revisionssichere Übernahme

Alle Vorschläge enthalten die Dokumentrevision sowie `start`, `end`, `original`, `replacement`. Die vorhandene Funktion `applyCorrections` prüft diese Daten; `documentActions.applyCorrections` aktualisiert die einzige Dokumentfassung. Einzelauswahlen rebasierten die verbliebenen Vorschläge auf die neue Revision. Veraltete Resultate aus einem noch laufenden Modelllauf werden nicht übernommen.

## Download / Datenschutz / Lizenzen

- Das Modell wird beim ersten Laden über Hugging Face abgerufen; Gewichte sind nicht im Quellcode-ZIP enthalten. Inferenz findet lokal im Browser statt. Der Erstdownload ist groß (~270 MB q8) und benötigt Onlinezugang.
- Die Rechtschreibdateien kommen aus dem npm-Paket `dictionary-de@3.0.0`; die ZIP verteilt sie nicht. Sie werden bei `npm install` automatisch für den Browser bereitgestellt.
- Die Lizenz der Wörterbuchdateien lautet `GPL-2.0 OR GPL-3.0`; vor Verteilung eines fertigen Builds müssen Lizenzpflichten geprüft werden. Das Interpunktionsmodell führt Apache-2.0 als Lizenz, `nspell` MIT.
- Sprachprüfung ist keine fachlich/juristische Validierung. Besonders Namen, Zitate und Aktenzeichen müssen vom Anwender geprüft werden.
