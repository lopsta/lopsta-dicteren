---
id: LOP-DOC-0009
schemaVersion: 1
status: active
references: [LOP-DOC-0002, LOP-DOC-0003]
---
# Architekturentscheidungen

## ADR-001 — Verhalten bei Einführung erhalten

Angenommen am 2026-10-25. Funktionierendes Projekt soll gezielt erweiterbar werden. Kommentare/Verträge, Werkzeuge und Tests ergänzen; keine Laufzeitkorrekturen nebenbei. Nachweis: Syntaxvergleich ursprünglicher Module und unveränderte Tests/HTML/Wörterbücher. Bekannte Fehler bleiben sichtbar dokumentiert.

## ADR-002 — Offene Formate und stabile Identität

IDs enthalten Typ/Nummer, keine Pfade. Markdown/JSDoc/JSON benötigen keinen KI-Anbieter. Registry speichert Lebenszyklus, keine Signaturen; entfernte IDs bleiben. Verschiebungen bleiben referenzierbar; parallele Branches müssen Vergabekonflikte lösen.

## ADR-003 — Syntaxanalyse

Babel-Parser analysiert JS/JSX mit verschachtelten Methoden/Wrappern. Explizite Entwicklungsabhängigkeit, keine neue Browserabhängigkeit. Anwendung wird nicht ausgeführt. Anonyme einfache Inline-Callbacks erben äußeren Vertrag. Parser/Regeln brauchen Negativtests; dynamische Semantik bleibt Reviewaufgabe.

## ADR-004 — Inkrementelle Inhalte, Gesamtindex

Menschliche Dokumente abschnittsweise fortschreiben. Abgeleiteten Index deterministisch vollständig erzeugen, ohne aktuellen Zeitstempel. Fingerabdrücke zeigen geänderte/entfernte IDs. Expliziter Änderungsnachweis bestätigt Bewertung. Generieren allein bedeutet keine fachliche Freigabe.

## ADR-005 — Baseline ohne Git-Voraussetzung

Übergebener Ordner war kein Repository. Originalquellen und Dokumente liegen in zwei ZIPs mit SHA-256-Manifest. Keine fingierte Historie. Versionsverwaltung bleibt für weitere Entwicklung sinnvoll. Historische Baseline wird bei späteren Änderungen nicht neu geschrieben.

## ADR-006 — Getrennte Prüfungen auf einer Arbeitsfassung

Angenommen am 2026-10-25 für den beauftragten Ausbau. Ein lokaler, über Tabwechsel erhaltener Entwurf trennt Korrekturarbeit von der bewussten Dokumentübernahme. Rechtschreibung bietet Alternativen und manuelle Navigation; Interpunktion bearbeitet ausschließlich nach manuellem Start den Entwurf. Der bestehende Validator schützt Einzelersetzungen und abschließenden Commit. Keine Speicherformatänderung, keine automatischen Prüfstarts, keine ungefragten Modellgewicht-Downloads im Prüfverfahren.

## ADR-007 — Statische Informationsseiten neben der Sitzung

Angenommen am 2026-10-25 für Hilfe und Kontakt. Separate skriptfreie Seiten in einem neuen Tab vermeiden Unmount oder erneute Hydration der laufenden Sitzung. Relative Ressourcenlinks funktionieren auch unter Hosting-Unterpfaden. Kontaktbild lokal aus der beauftragten Vorlage übernehmen; E-Mail-Programm bewusst öffnen statt einen externen Formulardienst einzuführen. Die Datenschutzaussage bezieht sich auf Audio-/Textinhalte, nicht auf die zum Laden der Anwendung und Modelle erforderlichen Netzwerkverbindungen.

## ADR-008 — Vollständige Pausensegmentierung vor Inferenz

Umgesetzt am 2026-10-28 nach freigegebenem Konzept LOP-DOC-0018. Lokale RMS-Analyse (20-ms-Fenster, höchster Kanalpegel) wählt Pausenmittelpunkte im relativen Fenster 20–29 s, Ziel/Rückfall 25 s, Mindestpause 0,30 s. Adaptive lokale Rauschschwelle mit mindestens vierfachem Pegelkontrast; Gleichstand bevorzugt längere, dann frühere Pause. Sämtliche Zeitreferenzen werden vor der ersten Inferenz gemeinsam veröffentlicht; Originalbuffer/Blob bleiben unverändert. Ein Listensegment entspricht genau einem Modellaufruf.

Der gemeinsame Audiojob verwendet Token, Audio-ID, Revision und Bufferbesitz. Neue optionale Schema-2-Felder unterscheiden pending/ready/legacy; bestätigte Altbestandskonvertierung sichert vorherige Definitionen persistent. Äußere Altgrenzen bleiben ohne Rundung erhalten, neue Schnitte basieren auf Samples. Die bewusste Strukturaktion Verbinden bleibt bis 29 s erhalten. Pegelanalyse garantiert keine linguistischen Grenzen; echte Modell-/Hörabnahme bleibt separat.
