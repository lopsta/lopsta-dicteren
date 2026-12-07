---
id: LOP-DOC-0008
schemaVersion: 1
status: active
references: [LOP-RULE-0001, LOP-RULE-0003, LOP-RULE-0005, LOP-RULE-0006]
---
# Bekannte Einschränkungen

Quellcodebefunde, soweit nicht anders angegeben ohne Browser-Reproduktion. Diese Einführung behebt sie nicht. Funktions-IDs über den Index auflösen.

| Befund | Auswirkung | Reproduktionsidee |
| --- | --- | --- |
| Fehlender Blob lässt Metadaten stehen | Audio bereit trotz fehlender Tonspur | Blob bei vorhandenen Metadaten entfernen, neu laden |
| Restore durch Ressourcenepoche/Audio-ID geschützt; Verzögerungsfall bisher nur Codeprüfung | Browser-Rennfall benötigt zusätzliche End-to-End-Abnahme | Verzögerte Dekodierung, neue Sitzung |
| Autosave nach 650 ms | Letzte Eingabe beim sofortigen Schließen gefährdet | Schreiben und unmittelbar neu laden |
| Zwei Speicher ohne Gesamttransaktion | Metadaten/Blob können auseinanderlaufen | Speicherfehler zwischen Schreibschritten |
| Teilweise Hydrationvalidierung | Fehler bei strukturell ungültigem JSON | Synthetische ungültige Segmentfelder |
| Beispieltext ohne Dialog | Ersetzt vorhandenen Text, Undo möglich | Beispieltext bei vorhandener Fassung |
| Keine Modellabbruch-/Workersteuerung | Lange Jobs belasten UI/RAM | Lange synthetische Aufnahme |
| Modelltests mit künstlicher Vorhersage | Testpass beweist keine Modellqualität/-kompatibilität | Tatsächliche Modellinitialisierung/Sprachprobe |
| Energieanalyse erkennt Ruhe, keine sprachlichen Satzgrenzen | Rauschen/leise Sprache oder Rückfallschnitt können Wörter treffen; keine Segmentüberlappung | Hörprüfung nahe 20/25/29 s |
| Kontextarme Formatregeln | Unpassende Vorschläge bei Abkürzungen möglich | Synthetische Fachtexte |

ID-/JSDoc-Prüfung beweist keine fachliche Korrektheit. Freitextnachweise benötigen Review; lokale Prüfdaten sind editierbar und keine manipulationssichere Auditspur. Browserstorage ersetzt kein unabhängiges Backup.

Die frühere Tabwechsel-Sperrlücke und Checkbox-Restauswahl entfallen im überarbeiteten Prüftab. Entwürfe sind flüchtig; Änderungen im Text-Tab ersetzen die Arbeitsfassung mit Hinweis. Freie Eingaben entfernen Fundstellen und Markierungen. Maximal 150 Wortfundstellen pro Lauf; weitere werden nach Korrekturen in erneuten manuellen Läufen sichtbar. KI-Sprachqualität und Modellverfügbarkeit sind nicht durch synthetische Adaptertests nachgewiesen. Exakte Tokenausrichtung kann bei normalisierten/ unbekannten Modelltokens scheitern; dann wird sichtbar auf die ergänzenden Formatregeln begrenzt.

Segment-Undo und sämtliche Listenmutationen sind jetzt während der Erkennung gesperrt; synthetische Redux-/Jobtests prüfen dies sowie überholte Analyse-/Inferenzergebnisse nach Reset. Die lokale 20-ms-RMS-Analyse gibt regelmäßig den Eventloop frei, läuft jedoch ohne eigenen Worker. Tatsächliche Whisper-Qualität, Mikrofonablauf und Hörqualität werden durch synthetische Tests nicht bewiesen.
