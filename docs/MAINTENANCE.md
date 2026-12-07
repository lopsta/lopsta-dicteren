---
id: LOP-DOC-0010
schemaVersion: 1
status: active
references: [LOP-DOC-0001, LOP-DOC-0002, LOP-DOC-0009]
---
# Gezielte Dokumentationspflege

| Befehl | Wirkung |
| --- | --- |
| `npm run docs:generate` | Struktur/Referenzen prüfen, deterministischen Index erzeugen |
| `npm run docs:check` | Index, Register, JSDoc und offene Änderungen prüfen; schreibt nichts |
| `npm run docs:impact` | Neue/geänderte/entfernte IDs seit Review zeigen |
| `npm run docs:id -- FN "Beschreibung"` | Nächste ID unter lokaler Sperre reservieren |
| `npm run docs:ack -- --record docs/changes/DATE-name.json` | Nachweis prüfen und Stand bestätigen |
| `npm run baseline:check` | Historische Verhaltenskonstanz prüfen |
| `npm run check` | Dokumentation, Tests und Produktionsbuild |

## Änderungsablauf

1. ID, JSDoc, Code, Regeln und Tests lesen. Auftrag eingrenzen.
2. Implementierung/Vertrag gemeinsam ändern. Betroffene übergeordnete Abschnitte aktualisieren, behobene Befunde nur mit Nachweis schließen.
3. generate und impact ausführen. Modul-ID ändert sich zusätzlich zur Funktion; äußere Funktionen umfassen innere Funktionen.
4. Nachweis anhand changes/README.json erstellen. affectedIds enthält mindestens alle impact-IDs. rules benennt betroffene Schutzregeln. Dokumentationsentscheidungen begründen, auch wenn keine übergeordnete Änderung nötig ist.
5. Passende Tests/Build ausführen, Ergebnisse und offene Browserprüfungen notieren. Erst dann ack und check. Nachträgliche Dokumentationsänderungen erfordern erneutes Review.

## Lebenszyklus

Neue ID reservieren, JSDoc anlegen, Register auf active setzen. Bei Verschiebung ID erhalten. Beim Entfernen retired plus reason und ggf. replacedBy setzen; aktive Verweise bereinigen. Historische Nachweise bleiben erhalten. Reserved darf unbenutzt sein, active nicht.

## Umfang und Grenzen

Scanner umfasst JS/JSX/MJS in src/scripts plus Vite-Konfiguration; Markdown-Metadatenpflicht gilt für AGENTS, README und oberste docs-Dateien. Tests und Paketdateien sind zusätzlich über die passenden TEST-IDs an die Änderungsbewertung gebunden. Neue Testdateien müssen in dieser Zuordnung ergänzt werden. Neue Markdown-Unterordner vor Nutzung in Scanner aufnehmen; Änderungen werden als JSON in changes geführt. Original-ZIPs bleiben unverändert. Bereits bestätigte Register-IDs dürfen nur stillgelegt, nicht entfernt werden. Die Bestätigung fordert auch die Schutzregeln der tatsächlich geänderten Codebausteine. Lokale Qualitätskontrolle ist nicht manipulationssicher. CLI-Fehler sind fehlgeschlagene Prüfungen, kein Abschlussnachweis.
