---
id: LOP-DOC-0006
schemaVersion: 1
status: active
references: [LOP-FLOW-0001, LOP-FLOW-0002, LOP-FLOW-0003, LOP-FLOW-0004, LOP-FLOW-0005, LOP-FLOW-0006, LOP-RULE-0001, LOP-RULE-0002, LOP-RULE-0003, LOP-RULE-0006]
---
# Abläufe und Zustandsübergänge

## LOP-FLOW-0001 — Aufnehmen und importieren

Ohne vorhandene Audio-ID: Browserprüfung → requesting → Mikrofonfreigabe → Recorder/Pegelmesser/Timer → recording. Pause → paused; Weiter → recording, Pausenzeit wird abgezogen. Stopp → processing; onstop schließt Stream/Timer, bildet Blob, dekodiert/speichert und setzt eine leere Liste mit segmentation.state=pending → stopped. Startfehler → idle mit Meldung; Verarbeitungsfehler → error. Recorder-onerror meldet nur Fehler, vollständiges Recovery fehlt.

Import verwendet denselben Ladepfad. Vorhandenes Audio erfordert UI-Bestätigung. Während Aufnahme/Verarbeitung/Transkription gesperrt; Codec muss dekodierbar sein. Fehlschlag vor Ressourcenwechsel erhält altes sichtbares Audio. Nach Erfolg wird alter Blob best effort gelöscht. Dokumenttext bleibt beim Import bestehen.

## LOP-FLOW-0002 — Transkribieren

Vorbedingungen: aktueller Buffer, abgeschlossene Aufnahme und kein Audiojob. Beide Startbuttons verwenden runAudioJob. Bei pending: working/segmenting → gesamte Aufnahme analysieren → alle Grenzen validieren → Liste gemeinsam übernehmen und speichern. Suche relativ zu jedem Segmentbeginn nach mindestens 0,30 s Pause mit Mittelpunkt zwischen 20 und 29 s; nächster Mittelpunkt zu 25 s gewinnt, sonst Schnitt bei 25 s. Rest bis 29 s bleibt vollständig. Danach working/transcribing → je Listensegment genau ein Modellaufruf → Ergebnis nur bei passender Audio-ID, Revision, Token, Segment-ID und Grenzen übernehmen. Keine erneute interne Blockteilung. Wiederholung verwendet bestehende Grenzen; bewusst geleerte ready-Listen bleiben leer. Lange Altbereiche verlangen Bestätigung und erfolgreiche Speicherung ihrer wiederherstellbaren Sicherung vor Ersetzung. Gesamttext wird geschützt übernommen. Fehler erhalten Original, vollständige Liste und fertige Texte. Nur der eigene Token darf den Jobstatus freigeben; Undo/Mutationen bleiben während des Jobs gesperrt.

## LOP-FLOW-0003 — Text bearbeiten und exportieren

Eingabe erzeugt manual-Commit, Undo-Snapshot und erhöhte Revision, außer bei identischem Text. Undo/Redo erhöhen Revision. Clipboard-Fehler erscheinen als Hinweis. TXT erzeugt UTF-8-Blob, Audioexport verwendet Original-Blob. Beispieltext ersetzt ohne Bestätigung, Undo möglich. Dokumentänderungen werden nicht in Segmente zurückgeschrieben.

## LOP-FLOW-0004 — Prüfen und übernehmen

Der Tab besitzt eine frei editierbare, flüchtige Arbeitsfassung des Dokumenttextes. Beide Prüfungen starten ausschließlich durch eigene Buttons, beliebig oft und in beliebiger Reihenfolge. Ein laufender Job sperrt weitere Prüfstarts; Eingaben und Zurücksetzen bleiben möglich und invalidieren sein Ergebnis. Tabwechsel erhält Entwurf und Sperre. Externe Dokumentänderungen laden eine neue Basis und verwerfen die alte Arbeitsfassung mit Hinweis.

Rechtschreibung → deutsches Wörterbuch → alle unbekannten Wörter (höchstens 150 Fundstellen) mit bis zu fünf Alternativen. Wortklick in der Liste selektiert exakt diese Fundstelle im Editor; Alternativklick ersetzt nur dieses Vorkommen nach Validatorprüfung und verschiebt die übrigen Fundstellen. Ohne Alternative erscheint nur das unbekannte Wort. Freie Eingaben entfernen veraltete Markierungen; erneute Prüfung erfolgt ausschließlich manuell.

Interpunktion → Modell → Formatregeln → konfliktfreie, validierte Ersetzungen im Entwurf. Eingefügte/ersetzte Satzzeichen und Formatänderungen werden grün markiert, Löschpositionen durch einen grünen Rand. Wiederholte Prüfung erhält noch gültige Änderungsmarkierungen. Vorhersagen mit Zeichenpositionen und exakt ausrichtbare Transformers.js-Worttokens werden unterstützt; nicht ausrichtbare Tokens melden einen Enginefehler. Unterstützte Satzzeichen werden ersetzt, O entfernt vorhandene Satzzeichen. Modellfehler lassen Formatregeln nutzbar und werden sichtbar gemeldet.

Jobergebnisse verlangen unveränderte Entwurfsversion und Dokumentbasis (Text und Revision). „Änderungen in Text übernehmen“ validiert die gesamte Ersetzung gegen die Basis und erzeugt einen manual-Commit mit Undo. „Ursprungstext wiederherstellen“ verwirft lokale Änderungen und Hinweise zugunsten der aktuellen Basis. Nach Übernahme wird diese zur neuen Basis. Kein automatischer Haupttext-Commit; keine neue Persistenz.

## LOP-FLOW-0005 — Segmente bearbeiten

Wellenformklick setzt Cursor/Auswahl. Teilen verlangt mehr als 0,2 s Abstand von beiden Grenzen; linke ID bleibt, rechte ist neu, beide Texte werden geleert. Verbinden erlaubt unmittelbar angrenzende Nachbarn (numerische Toleranz 1e-9 s) nur bei Gesamtdauer bis 29 s. Editor/Hinzufügen prüfen Mindestlänge, Höchstdauer 29 s, Grenzen und Überlappung; jede tatsächliche Grenzänderung löscht nur das betroffene Transkript. Unveränderte kurze Restsegmente und alte lange Bereiche bleiben im Titel/Text editierbar. Löschen entfernt nach Dialog nur Definition, Undo stellt wieder her. Lücken ab 0,2 s lassen sich neu belegen.

Speichern einer Segmenttextkorrektur aktualisiert den Gesamttext in zeitlicher Reihenfolge automatisch, sofern dieser nicht separat manuell bearbeitet wurde. Segment-Undo synchronisiert geänderte Texte ebenfalls; Dokument-Undo kann die vorherige Gesamtfassung wiederherstellen. Titeländerungen erzeugen keinen Dokument-Commit. Bei manuellem Dokument meldet der Editor den Schutz und verweist auf die bewusste Übernahme.

Segmenttext → Dokument verbindet nichtleere Texte zeitlich. Nichtleerer manual-Text verlangt Bestätigung. Danach Quelle segments, automatische Übernahme wieder möglich. Keine Segmentaktion verändert Originalaudio.

Der Exportknopf jeder Segmentzeile erzeugt aus dem aktuellen, dekodierten Zeitbereich eine PCM-16-WAV-Datei und aus dem gespeicherten Segmenttranskript genau eine UTF-8-JSONL-Zeile für Cactus Whistle (`audio`, `text`, `language: de`). Die Dateien tragen denselben Stamm nach dem Formatvertrag von `@lopsta/lopsta-guid` 0.1.0: 38 Zeichen mit äußeren `X` und Gruppen 8–4–4–4–12 aus `lopstaLOPSTA0123456789`. `audio` verweist relativ auf die WAV-Datei im selben Ordner. Wenn der Browser eine nutzbare Ordnerauswahl anbietet, schreibt ein Dialog beide Dateien in den gewählten Ordner. Fehlt die API oder verweigert der Browser den Aufruf, wird genau ein ZIP mit beiden Dateien heruntergeladen; vor dem Posttraining entpacken. So blockiert eine Browserregel für mehrere automatische Downloads nicht mehr die JSONL-Datei. Ein Benutzerabbruch der Ordnerauswahl erzeugt weder Download noch Erfolgsmeldung; bei Schreibfehlern werden bereits geschriebene Dateien best effort entfernt. Leere Texte, Ausschnitte über 30 s, fehlender Buffer sowie laufende Aufnahme/Audiojobs sperren den Export. Der manuell bearbeitete Gesamttext wird hierfür nicht verwendet, da er nicht auf die Segmentgrenzen zurückgeschrieben wird. Original-Blob und Segmentzustand bleiben unverändert.

## LOP-FLOW-0006 — Speichern, restaurieren, zurücksetzen

App hydratisiert Metadaten; Provider lädt Blob asynchron. Relevante Änderungen starten 650-ms-Timer, weitere Änderungen ersetzen ihn. Fehler werden geloggt. Beide Neustartaktionen öffnen denselben Dialog; während Aufnahme/Verarbeitung/Transkription gesperrt. Bestätigung räumt Audio/Dokument/Prüfung auf und entfernt Metadaten. Logs bleiben mit Neustarthinweis. Audio-Ressourcenepoche und Audio-ID verwerfen überholte Restore-Ergebnisse; kein physischer Abbruch der Promises. Ungültige Audio-Metadaten stoppen Autosave; ein bestätigter Neustart aktiviert ihn wieder. „Segmentsicherung“ stellt nach Bestätigung die gesicherte alte Liste wieder her, ohne Original oder Dokumenttext zu ändern.
