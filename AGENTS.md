---
id: LOP-DOC-0001
schemaVersion: 1
status: active
references: [LOP-DOC-0002, LOP-DOC-0003, LOP-DOC-0004, LOP-DOC-0005, LOP-DOC-0006, LOP-DOC-0007, LOP-DOC-0008]
---
# Einstieg für Menschen und KI

Dieses Projekt ist ein browserbasiertes Diktierstudio und eine gezielt erweiterbare Codebasis. Lies vor Änderungen `docs/DOCUMENTATION_STANDARD.md`, `docs/PROTECTION_RULES.md` und die zum Auftrag passenden Architektur-/Ablaufabschnitte. Nutze `docs/generated/code-index.json` zur Suche nach IDs; lies anschließend den tatsächlichen Code. Ein Index ersetzt keine Quellcodeprüfung.

## Verbindlicher Änderungsablauf

1. Auftrag, betroffene IDs und gewünschtes Verhalten festhalten. Bestehende Oberfläche und Funktionen erhalten, soweit der Auftrag keine Änderung erfordert. Keine beiläufigen Refactorings oder Fehlerkorrekturen.
2. Verknüpfte Regeln, Datenverträge, bekannte Befunde und Tests prüfen. Ist-Zustand und Ziel unterscheiden. Gespeicherte Browserdaten niemals durch Umbenennung der Speicherschlüssel unzugänglich machen.
3. Code und zugehöriges JSDoc gemeinsam ändern. IDs beim Verschieben/Umbenennen erhalten. Neue IDs ausschließlich mit `npm run docs:id -- FN "Kurzbeschreibung"` reservieren; Typ entsprechend wählen.
4. Betroffene übergeordnete Abschnitte gezielt ändern. Architekturentscheidungen bei tatsächlicher Entscheidungsänderung ergänzen. Keine vollständige Neugenerierung menschlich gepflegter Dokumente.
5. `npm run docs:generate`, `npm run docs:check` und passende Tests ausführen. Vor Abschluss `npm run check` ausführen. Bei UI-/Audioänderungen zusätzlich die betroffenen manuellen Abläufe aus `docs/TESTING.md` prüfen; nicht ausgeführte Prüfungen ausdrücklich melden.
6. `npm run docs:impact` zeigt noch nicht geprüfte Quelländerungen. Erst nach inhaltlicher Prüfung mit `npm run docs:ack -- --record docs/changes/DATE-short-name.json` bestätigen. Das Änderungsprotokoll muss die betroffenen IDs, Dokumentationsentscheidung, Regeln und konkrete Prüfnachweise enthalten.
7. Checks erneut ausführen und Ergebnis mit Einschränkungen berichten. Eine grüne Strukturprüfung beweist weder Sprachmodellqualität noch Browserfunktionalität.

## Grenzen

Keine Aufnahmen oder Diktattexte in Dokumentation, Tests oder Logs übernehmen. Tests verwenden synthetische Inhalte. Externe Modellgewichte sind keine Projektquellen und werden nicht automatisch heruntergeladen. Keine modellspezifischen Prompts oder proprietären Werkzeuge voraussetzen. Alle Verträge sind in Markdown, JSON und JSDoc verfügbar.

Die Einführungsbaseline unter `docs/baseline/` bleibt unverändert. `npm run baseline:check` ist ein Nachweis für diese reine Dokumentationseinführung; nach späteren beauftragten Funktionsänderungen darf er erwartungsgemäß scheitern. Er ist deshalb nicht Teil des dauerhaften `check`-Befehls.
