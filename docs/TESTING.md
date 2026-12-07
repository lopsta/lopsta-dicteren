---
id: LOP-DOC-0011
schemaVersion: 1
status: active
references: [LOP-TEST-0001, LOP-TEST-0002, LOP-TEST-0003, LOP-TEST-0004, LOP-TEST-0005, LOP-TEST-0006, LOP-RULE-0001, LOP-RULE-0002, LOP-RULE-0003, LOP-RULE-0004, LOP-RULE-0005, LOP-RULE-0006]
---
# Prüf- und Abnahmevertrag

## LOP-TEST-0001 — Reine Fachlogik

`npm test` führt Node-Tests aus. Ursprüngliche 23 Tests prüfen Segmentteilung/-verbindung, Grenzen, Textverkettung, Revisions-/Originalschutz und Vorschlagsadaption. Gefälschtes Wörterbuch/künstliche Modellvorhersagen sind bewusst keine Prüfung tatsächlich geladener Modelle. Insbesondere ein künstliches Komma hinter „dass“ testet Positionstransformation, keine grammatische Richtigkeit.

## LOP-TEST-0002 — Dokumentationswerkzeuge

Tests prüfen Syntaxerkennung, fehlende/fehlerhafte JSDoc-Angaben, Kommentarunabhängigkeit des AST-Fingerabdrucks und Änderungen ausführbarer Syntax. Isolierte Projektkopien prüfen CLI-Ende-zu-Ende: Index, reservierte IDs, unbekannte Verweise, doppelte IDs, entfernte Definitionen, veralteten Index, offene Änderungen und unvollständige Änderungsnachweise. Fixtures sind temporär und werden entfernt; kein Anwendungszustand wird verwendet.

## LOP-TEST-0003 — Bestehende Schutzregeln

Zusätzliche Redux-/Speichertests prüfen manuellen Überschreibschutz, bewusste Übernahme mit Undo, unveränderte Originalmetadaten bei Segmentaktionen, Hydration ohne Undo, stale Korrekturabweisung und das gespeicherte JSON-Format. Synthetischer localStorage-Ersatz prüft den Serialisierungsvertrag, nicht reale Browserquoten oder IndexedDB.

## LOP-TEST-0004 — Historische Verhaltenskonstanz

`npm run baseline:check` vergleicht ausführbare Syntax ursprünglicher Module gegen `baseline/ast.json`. Positionen und Kommentare werden ignoriert, JSX-Attribute, Texte, Literale, Funktionskörper und Imports bleiben relevant. Originaltests, HTML und Wörterbuchdateien werden zusätzlich byteinhaltlich per SHA-256 geprüft. Dies beweist die Unverändertheit des dokumentierten Anwendungsquellstands, nicht seine Fehlerfreiheit. Nach späteren beauftragten Änderungen kann diese historische Prüfung absichtlich fehlschlagen; Baseline nicht einfach überschreiben.

## LOP-TEST-0005 — Build und Lieferung

`npm run check` prüft Dokumentation, Tests und Vite-Produktionsbuild. Warnungen separat bewerten. Der erfolgreiche Build beweist Modulauflösung/Bündelung, keine funktionierende Mikrofonfreigabe oder Modellinferenz. Abhängigkeiten über Lockfile installieren; Modellgewichte werden nicht als Testdownload vorausgesetzt.

## LOP-TEST-0006 — Manuelle Browser-Abnahme

Diese Prüffälle sind für funktionale/UI-Änderungen erforderlich und bei dieser Dokumentationseinführung nicht als durchgeführt zu markieren:

| Ablauf | Erwartung |
| --- | --- |
| Desktopfenster, vier Tabs, interne Scrollbereiche | Bestehendes Layout/Bedienung, keine äußere Scrollfläche |
| Mikrofon erlauben/ablehnen, Pause/Weiter/Stopp | Klare Zustände, nutzbare Aufnahme, Stream nach Ende frei |
| Audio importieren, abspielen, exportieren | Dekodierbare Datei, Originalexport, Fehler erhält vorheriges Audio |
| Tatsächliches Whisper-Modell | Erfolgreicher Download/Erkennung oder verständlicher Fehler |
| Manuell korrigieren, erneut transkribieren | Dokument bleibt geschützt, bewusste Übernahme mit Undo möglich |
| Teilen, Grenzen, Verbinden, Löschen/Undo | Korrekte Zeitreferenzen, Original unverändert |
| Tatsächliche Wörterbuch-/KI-Prüfung | Teilfehler sichtbar, Vorschläge korrekt positioniert |
| Ändern während Prüfung | Veraltetes Ergebnis verworfen |
| Neuladen und neue Sitzung | Dokument/Audio restauriert bzw. nach Bestätigung gelöscht |
| Tastatur und Fokus | Tabs, Markierungen, Wellenform und Dialoge bedienbar |

Bekannte Lücken aus KNOWN_LIMITATIONS getrennt prüfen; keine pauschale grüne Gesamtabnahme trotz offener Befunde.

## Abnahme des überarbeiteten Prüftabs

Mit synthetischem Text prüfen: unabhängige und wiederholte Rechtschreibstarts, unbekanntes Wort ohne Alternative, Alternativklick, genaue Auswahl wiederholter Wörter, freie Eingabe, interner Scroll-/Markierungsabgleich, Tabwechsel mit Entwurf, Zurücksetzen, explizite Übernahme und Text-Undo. Beide Reihenfolgen mit Interpunktion prüfen; Grünmarkierung für Einfügen/Ersetzen/Löschen, Fehleranzeige bei Modellproblemen, Eingabe/Zurücksetzen/Dokumentwechsel während Job und erneuten Start kontrollieren. Keine Modellgewichte automatisch zur Abnahme herunterladen. Tatsächlich ausgeführte Fälle und offene Modellprüfung stehen im Änderungsnachweis.

## Abnahme Hilfe und Kontakt

Im Text-Tab die einzeilige Fußleiste mit Hinweis links und Hilfe/Kontakt unmittelbar vor Beispieltext rechts kontrollieren, auch bei 700 px Studio-Fensterbreite. Hilfe/Kontakt per Tab und Enter öffnen; ursprüngliche Sitzung und Prüftabentwurf müssen erhalten bleiben. Quickstart als ersten Inhaltsabschnitt, Inhaltsanker, Impressum am Ende, Navigation zwischen den Seiten und lokales Kontaktbild prüfen. Desktop sowie schmale Informationsseite kontrollieren; Fokusmarkierungen und Skip-Link testen. E-Mail-/Telefonziele nur kontrollieren, keine Nachricht versenden. Build muss beide HTML-Seiten, Stylesheet und Bild ausliefern, auch bei App-Basisunterpfad. Nicht ausgeführte Sicht-/Tastaturprüfungen ausdrücklich im Änderungsnachweis angeben.

## Abnahme der Pausensegmentierung

LOP-TEST-0001 umfasst synthetische Pausenwahl, Gleichstände, relative Fenster, 20/25/29-s-Ränder, Stille/Rauschen/gegenphasige Kanäle, verschiedene Sampleraten, kurze Reste, unveränderte Originalsamples, genaue Altgrenzen und 29-s-Validierung. LOP-TEST-0003 prüft vollständige Listenübernahme vor Inferenz, einen Adapteraufruf je Segment, Wiederholung, Einzellokalität, Sperren einschließlich Undo, veraltete Ergebnisse nach Reset, Analyse-/Modell-/Speicherfehler, Bestätigung und persistente Sicherung/Restore.

Browserfälle: synthetische 65-s-Datei mit Pausenmitten bei 24 und 50 s importieren; pending prüfen, beide Startbuttons, drei bestehende Zeilen (24/26/15 s), lokale Bearbeitung und Einzeltranskription, Grenzablehnung, Löschen/Undo, manueller Textschutz und Neuladen. Zusätzlich Altbestandsdialog/-sicherung, verzögertes Restore, Tastatur/Fokus, interne Scrollbereiche und 700-px-Breite prüfen. Mikrofon/Pause/Weiter/Stopp sowie tatsächliche Whisper- und Hörabnahme mit freigegebenem Material separat durchführen. Tatsächlich ausgeführte Fälle und offene Prüfungen stehen im Änderungsnachweis; ein Modelladapter beweist keine Erkennungsqualität.

## Segmentkorrektur und Gesamttext

Regressionsprüfung in LOP-TEST-0003: Korrektur im mittleren Segment erscheint in zeitlicher Reihenfolge im Gesamttext, andere Segmente und Audio bleiben erhalten. Segment-Undo aktualisiert den Gesamttext; Dokument-Undo erhält die Vorfassung. Leerer Segmenttext entfernt dessen Textanteil, Titeländerungen erzeugen keinen Dokument-Commit, gesperrte Updates bleiben wirkungslos. Nichtleerer manueller Haupttext bleibt geschützt. Im Browser Speichern → Text-Tab sowie den Schutzhinweis prüfen; konkrete Nachweise in changes.

## Segmentexport für Cactus Whistle

LOP-TEST-0001 prüft mit synthetischem Stereobuffer WAV-Header, PCM-Samples, unverändertes Original und eine JSONL-Zeile mit relativem WAV-Namen, Unicode-Text und `language: de`. Leerer Text und Clips über 30 Sekunden werden abgewiesen. Im Browser den Exportknopf einer korrigierten Segmentzeile per Maus und Tastatur prüfen, beide Dateien in denselben Ordner legen und die WAV abspielen. Sperren bei fehlendem Text, laufender Aufnahme/Erkennung und langem Altsegment sowie Verhalten bei blockierten Mehrfachdownloads prüfen. Echte Aufnahmen und Diktattexte bleiben außerhalb von Tests und Logs.

Zusätzlich beide Dateinamen mit `isLopstaGuid` aus dem bereitgestellten Paket prüfen und eine RFC-UUID als Stamm abweisen. Ein synthetischer Test prüft, dass der ZIP-Rückfall genau einen Download auslöst und beide passenden Dateien enthält; ein Adaptertest prüft beide Schreibvorgänge im gewählten Ordner ohne Browserdownload. Im Browser beide Wege einschließlich Dialogabbruch, Tastatur/Fokus und blockierten Mehrfachdownloads prüfen. Das lokale Archiv unter `vendor/` muss bei einer frischen `npm ci`-Installation aufgelöst werden.
