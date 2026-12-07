---
id: LOP-DOC-0018
schemaVersion: 1
status: active
references: [LOP-DOC-0001, LOP-DOC-0002, LOP-DOC-0003, LOP-DOC-0004, LOP-DOC-0005, LOP-DOC-0006, LOP-DOC-0007, LOP-DOC-0008, LOP-DOC-0009, LOP-DOC-0010, LOP-DOC-0011, LOP-DATA-0001, LOP-DATA-0004, LOP-DATA-0008, LOP-DATA-0012, LOP-FLOW-0001, LOP-FLOW-0002, LOP-FLOW-0005, LOP-FLOW-0006]
---
# Konzept: Pausengesteuerte Segmentierung vor der Transkription

Freigegebenes Konzept vom 2026-10-27, umgesetzt am 2026-10-28. Die folgenden Planungsabschnitte dokumentieren den genehmigten Entwurf; der historische Ist-Befund in Abschnitt 2 beschreibt ausdrücklich den Stand vor Umsetzung. Bestätigte fachliche Vorgaben: Zielwert 25 Sekunden, harte Obergrenze 29 Sekunden und Auswahl einer geeigneten Pause im relativen Zeitfenster 20 bis 29 Sekunden. Die unten genannten Analyseparameter sind ein konkreter Umsetzungsvorschlag und benötigen die aufgeführte Abnahme.

## 1. Ziel und Umfang

Nach dem vollständigen Abschluss einer Aufnahme startet der erste Klick auf **Transkribieren** zunächst eine Analyse der gesamten Originaltonspur. Erst wenn sämtliche Segmente gebildet, validiert und gemeinsam in die Segmentliste übernommen wurden, beginnt deren Transkription in zeitlicher Reihenfolge. **Alle transkribieren** im Tonspur-Tab verwendet denselben Ablauf.

Die durchgehende Originalaufnahme und ihre Wellenform bleiben erhalten. Ein Segment ist ein Zeitbereich dieser Aufnahme, keine zusätzliche Audiodatei. Jeder Bereich erscheint als eigener Eintrag im bestehenden Design mit Titel, Zeiten, Status und den bisherigen Bedienelementen. Die Segmentlänge ergibt sich aus Sprechpausen; 25 Sekunden sind keine feste Rasterung.

Neue Dateiimporte sollen denselben Ablauf wie neue Aufnahmen verwenden, weil beide bereits denselben Ladepfad nutzen. Bestehende Sitzungen werden nach der gesonderten Übergangsregel in Abschnitt 7 behandelt. Eine laufende Mikrofonaufnahme wird weder segmentiert noch transkribiert.

## 2. Historischer Ist-Zustand vor Umsetzung

| Baustein | Tatsächliches Verhalten | Konsequenz für die Umsetzung |
| --- | --- | --- |
| `AudioProvider.startRecording.r.onstop`, LOP-FN-0040 | Fügt Recorder-Daten zum vollständigen Original-Blob zusammen und ruft `loadBlob` auf. | Vollständige Aufnahme weiterhin vor jeder Analyse abschließen. |
| `AudioProvider.loadBlob`, LOP-FN-0029 | Dekodiert und speichert Audio, übernimmt Buffer und Metadaten. | Dekodierten Buffer für die spätere Analyse bereitstellen. |
| `audioSlice.load`, LOP-ACT-0011 | Erzeugt genau ein Segment von 0 bis Aufnahmeende. | Für neue Aufnahmen künftig Zustand „Segmentierung ausstehend“ anlegen. |
| `AudioTab`, LOP-CMP-0003 | Rendert bereits alle Segmente mit `sorted.map`. | Vorhandene Zeilen wiederverwenden; keine neue Listengestaltung. |
| `AudioProvider.transcribe`, LOP-FN-0048 | Transkribiert ausgewählte Segmente seriell und ordnet Ergebnisse per ID zu. | Vorbereitungsphase und Schutz vor veralteten Ergebnissen ergänzen. |
| `transcribeRange`, LOP-FN-0100 | Zerlegt jeden übergebenen Bereich intern in starre 25-s-Blöcke und verbindet deren Texte. | Vorbereitete Bereiche bis 29 s jeweils zusammenhängend an das Modell geben. |
| `validateBounds` / `mergeSegments`, LOP-FN-0070 / LOP-FN-0072 | Prüfen Grenzen bzw. Nachbarschaft, aber keine Höchstdauer. | Harte Obergrenze auch nach manuellen Aktionen sicherstellen. |
| `persistSession` / `restoreSession`, LOP-FN-0093 / LOP-FN-0094 | Speichern Segmentmetadaten in Schema 2; bisher ohne Segmentierungskennzeichen. | Additive, rückwärtskompatible Kennzeichnung und expliziten Altbestandspfad planen. |

Der Ausgangsbefund wurde zusätzlich mit synthetischen Audiometadaten bestätigt: 65 Sekunden erzeugen derzeit ein einziges Segment von 0 bis 65 Sekunden. Dies ist ein Nachweis der Redux-Initialisierung, keine Mikrofon- oder Modellabnahme.

## 3. Fachlicher Segmentierungsalgorithmus

### 3.1 Parameter und verbindliche Grenzen

| Parameter | Konzeptwert | Bedeutung |
| --- | --- | --- |
| Angestrebte Länge | 25 s | Auswahlziel und Rückfall ohne geeignete Pause |
| Frühester regulärer Schnitt | 20 s | Beginn des Suchfensters relativ zum aktuellen Segmentanfang |
| Spätester Schnitt / Höchstdauer | 29 s | Harte Grenze; gilt auch bei Bearbeitung und Transkription |
| Mindestdauer einer erkannten Pause | zunächst 0,30 s | Vermeidet Schnitte an sehr kurzen Energieabfällen; durch Audiotests zu bewerten |
| Analysefenster | zunächst 20 ms | Kurze Zeitabschnitte für die Lautstärkeanalyse; keine zusätzlichen Audiosegmente |
| Mindestrest nach einem regulären Schnitt | 0,20 s | Verhindert neu erzeugte Kleinstsegmente am Aufnahmeende |

Die 20 Sekunden sind keine Mindestlänge für das letzte Segment oder für manuell geteilte Segmente. Eine vollständig kurze Aufnahme bleibt ein einzelnes Segment. Auch sehr kurze Originalaufnahmen werden nicht stillschweigend verworfen.

### 3.2 Pausen erkennen

Die Analyse liest ausschließlich den bereits dekodierten Originalbuffer. Für jedes kurze Zeitfenster wird die Signalenergie ermittelt. Bei mehreren Kanälen werden Energiewerte je Kanal betrachtet und der höchste Wert verwendet, damit Sprache auf einem einzelnen Kanal oder gegenphasige Signale nicht fälschlich als Stille gelten.

Der Pausenschwellwert wird aus dem lokalen Geräuschniveau und dem Lautstärkeverlauf des aktuellen Analysebereichs abgeleitet. Ein einzelner fester Amplitudenwert reicht bei unterschiedlich lauten Mikrofonen nicht aus. Die spätere Implementierung soll eine begrenzte adaptive Schwelle, eine Mindestabsenkung gegenüber dem Sprachpegel und eine Prüfung der Aussagekraft der Pegelverteilung verwenden. Liefert der Bereich keine belastbare Trennung zwischen Sprache und Hintergrund, wird keine Pause behauptet und die Rückfallregel genutzt. Exakte Schwellen und Glättungswerte werden zentral benannt, dokumentiert und anhand der synthetischen sowie manuellen Prüffälle festgelegt; sie sind noch kein abgenommener Qualitätsnachweis.

Zusammenhängende leise Zeitfenster von mindestens 0,30 s gelten als Pausenkandidaten. Eine reine Pegelanalyse garantiert keine Wort- oder Satzgrenze. Störgeräusche, sehr leise Sprache und Atmer sind ausdrücklich Gegenstand der Abnahme. Für diese erste Ausbaustufe ist kein zusätzliches Modell zur Spracherkennung oder Stimmaktivitätserkennung vorgesehen.

Pausen werden mit ihren tatsächlichen zusammenhängenden Grenzen erfasst. Das Suchfenster begrenzt die zulässigen **Pausenmittelpunkte**, nicht die Messung der Pausengrenzen: Eine Pause darf am Rand über 20 oder 29 Sekunden hinausreichen, sofern ihre tatsächliche Mitte im zulässigen Fenster liegt. Eine am Fensterrand abgeschnittene Pause darf keinen künstlichen Mittelpunkt erzeugen. Eine sehr lange Pause mit Mittelpunkt außerhalb des Fensters ist dort kein Kandidat; auch dann gilt der Rückfall auf 25 Sekunden.

### 3.3 Schnittpunkte auswählen

Für den aktuellen Startpunkt `s` und das Aufnahmeende `D` gilt:

1. Liegt die Restdauer bei höchstens 29 Sekunden, wird der gesamte Rest zum letzten Segment. Es wird kein zusätzlicher Schnitt gesucht.
2. Andernfalls werden alle geeigneten Pausen betrachtet, deren Mittelpunkt zwischen `s + 20 s` und `s + 29 s` liegt.
3. Ein Kandidat entfällt, wenn er einen Rest unter 0,20 Sekunden erzeugt. So entsteht beispielsweise bei 29,02 Sekunden Gesamtdauer kein letzter Eintrag von nur 0,03 Sekunden hinter einem Schnitt bei 28,99 Sekunden.
4. Gewählt wird die Pause mit dem kleinsten Abstand ihres Mittelpunkts zu `s + 25 s`. Bei Gleichstand entscheidet zuerst die längere Pause und danach der frühere Mittelpunkt. Die Auswahl ist damit reproduzierbar.
5. Fehlt ein geeigneter Kandidat, liegt der Schnitt bei `s + 25 s`. Bei durchgehender Sprache kann dies ein Wort trennen; diese unvermeidbare Grenze der Rückfallregel wird nicht als erkannte Pause dargestellt.
6. Das Segment reicht von `s` bis zum Schnittpunkt. Der nächste Startpunkt ist exakt dieser Schnittpunkt. Die Suche beginnt erneut relativ zu diesem neuen Startpunkt.

Pausen werden vollständig erhalten: Die erste Hälfte gehört zum vorherigen, die zweite Hälfte zum nächsten Segment. Die automatisch erzeugte Gesamtliste deckt die Aufnahme genau einmal, ohne Lücken oder Überlappungen, ab. Diese Vollständigkeitsregel gilt für die automatische Erstellung; bewusstes späteres Löschen oder Kürzen darf weiterhin Lücken erzeugen.

Die Berechnung erfolgt intern mit Samplepositionen. Nach Wahl des Pausenmittelpunkts wird der nächste zulässige Samplepunkt verwendet. Vor der Übernahme werden positive Dauer, Reihenfolge, vollständige Abdeckung und höchstens 29 Sekunden je Segment nochmals geprüft. Rundungsfehler dürfen weder die harte Grenze überschreiten noch das letzte Audiostück verlieren. Nichtendliche Zeitwerte oder ungültige Buffer führen zu einem sichtbaren Fehler und keiner Teilübernahme.

### 3.4 Beispiele

| Aufnahme / Pausensituation | Ergebnis |
| --- | --- |
| 18 s Aufnahme | Ein Segment 0–18 s |
| Genau 29 s Aufnahme | Ein Segment 0–29 s |
| 29,02 s, einziger Pausenmittelpunkt bei 28,99 s | Kandidat wegen Kleinstrest verwerfen; 0–25 s und 25–29,02 s |
| 65 s, geeignete Mittelpunkte bei absolut 24 und 50 s | 0–24 s, 24–50 s, 50–65 s; Längen 24, 26 und 15 s |
| 65 s ohne geeignete Pause | 0–25 s, 25–50 s, 50–65 s |
| Pause relativ zum Segmentbeginn bei 28 s | Schnitt bei 28 s, sofern nicht bereits der gesamte Rest höchstens 29 s beträgt |
| Sehr lange oder vollständig stille Aufnahme | Gültige Pausenmittelpunkte nach derselben Regel; sonst 25-s-Rückfall, keine Audiodaten verwerfen |

Die Segmentanzahl ergibt sich aus den gefundenen Pausen und nicht mehr aus einem festen Vielfachen von 25 oder 30 Sekunden.

## 4. Ablauf und Darstellung

1. **Aufnahme beenden:** Recorder abschließen, Stream und Timer freigeben, Original speichern und dekodieren. Danach zeigt die bestehende Wellenform die vollständige Tonspur.
2. **Bereit zur Segmentierung:** Für neue Aufnahmen ist die Segmentliste zunächst leer. Ihr vorhandener Hinweisbereich erklärt: „Die Aufnahme wird beim Transkribieren in Segmente aufgeteilt.“ Das ersetzt in diesem Zustand den bisherigen Hinweis auf eine leere bzw. gelöschte Liste. Es gibt keinen vorläufigen Vollaufnahme-Eintrag, der die Höchstdauer verletzen könnte.
3. **Transkribieren anklicken:** Ein gemeinsamer Provider-Ablauf übernimmt sowohl den linken Button als auch „Alle transkribieren“. Beide sind bei dekodierter neuer Aufnahme trotz noch leerer Segmentliste aktiv. Mehrfachklicks starten keinen zweiten Job.
4. **Analysieren:** Bestehender Statusbereich meldet „Aufnahme wird segmentiert …“ und den Analysefortschritt. Die Analyse wird in zeitlich begrenzten Arbeitsschritten ausgeführt, damit der Browser Ereignisse und Darstellung weiter bearbeiten kann. Es wird noch kein Transkriptionsaufruf gestartet.
5. **Gesamtliste übernehmen:** Erst nach vollständiger Berechnung und Prüfung werden alle Einträge in einer Redux-Aktion gemeinsam gesetzt und das erste Segment ausgewählt. Titel lauten „Segment 1“, „Segment 2“ usw. Das vorhandene Wellenform-Overlay erhält dieselben Bereiche.
6. **Transkribieren:** Erst danach Modell vorbereiten und jedes Segment nacheinander erkennen. Der Status zeigt beispielsweise „Segment 2 von 4 wird transkribiert …“. Ergebnisse erscheinen am zugehörigen Eintrag; die vorhandene geschützte Übernahme zum Dokument bleibt bestehen.
7. **Erneut transkribieren:** Eine fertige oder manuell bearbeitete Segmentliste wird wiederverwendet. Der Klick erzeugt keine neue Segmentierung und füllt bewusst gelöschte Bereiche nicht wieder auf.

Vor Erstellung der Liste stehen keine Segmentaktionen zur Verfügung. Nach Erstellung werden die bestehenden Einträge und Dialoge verwendet. Farben, Panelaufteilung, vier Tabs, interne Scrollbereiche und Bestätigungsdialoge bleiben gemäß LOP-RULE-0004 erhalten. Erforderliche sichtbare Änderungen beschränken sich auf den Zustand vor Segmentbildung, Statusmeldungen, Fortschritt und begründete Aktionssperren.

## 5. Segmentbezogene Bearbeitung

| Aktion | Zielverhalten |
| --- | --- |
| Anhören | Nur von Start bis Ende des ausgewählten Segments; die bekannte Ungenauigkeit des browsergetakteten Wiedergabestopps wird separat bewertet. |
| Einzeln transkribieren | Nur den ausgewählten Bereich an das Modell geben und ausschließlich dessen Segmenttranskript ersetzen. Bereits vorhandener Schutz manuellen Dokumenttexts bleibt wirksam. |
| Titel / Text bearbeiten | Nur Felder des ausgewählten Segments ändern. Textänderung überschreibt nicht automatisch den Dokumenttext. |
| Grenzen bearbeiten | Nur das gewählte Segment ändern; keine Nachbargrenzen verschieben, keine Überlappung und keine Dauer über 29 s. Veränderte Audiogrenzen setzen nur dessen Transkript zurück. |
| Am Cursor teilen | Nur das ausgewählte Segment in zwei Nachfolger aufteilen. Die bestehenden Regeln zum Zurücksetzen seiner Transkripte und zur ID-Erhaltung bleiben erhalten. |
| Löschen | Nur die ausgewählte Definition nach Bestätigung entfernen. Originalaudio und andere Segmente bleiben bestehen. |
| Hinzufügen | Einen freien Bereich innerhalb der Aufnahme mit höchstens 29 s und ohne Überlappung anlegen. Keine automatische Neusegmentierung anderer Bereiche. |
| Rückgängig | Die letzte Segmentbearbeitung wiederherstellen; während Segmentierung und Transkription gesperrt. |
| Verbinden | Als bestehende ausdrückliche Strukturaktion nur das ausgewählte Segment und seinen unmittelbaren Nachbarn verbinden, sofern deren Gesamtdauer höchstens 29 s beträgt. Keine weiteren Segmente einbeziehen. |

**Abgrenzung zu „nur das jeweilige Segment“:** Die normalen Zeilenaktionen wirken ausschließlich auf den gewählten Eintrag. „Verbinden“ betrifft definitionsgemäß zwei benachbarte Segmente. Dieses Konzept erhält diese bestehende Funktion als ausdrücklich ausgelöste Strukturaktion mit der oben genannten Begrenzung; es führt kein automatisches Verbinden oder Verschieben von Nachbarsegmenten ein. Soll die Ein-Segment-Regel auch diese Strukturaktion ausschließen, muss „Verbinden“ vor Umsetzung aus dem beauftragten Funktionsumfang genommen werden. Diese Auslegung ist bei der Umsetzungsabnahme ausdrücklich zu prüfen.

Die 29-s-Grenze muss sowohl im UI-Validator als auch in den zuständigen Zustandsaktionen und vor dem Modellaufruf gelten. Ein deaktivierter Button allein ist keine fachliche Absicherung. Unveränderte sehr kurze Restsegmente dürfen weiterhin umbenannt und im Text bearbeitet werden; die bisherige Mindestlänge des Grenzeditors darf solche Änderungen nicht unbeabsichtigt blockieren.

## 6. Technische Einbindung, Lebensdauer und Fehler

### 6.1 Zuständigkeiten und betroffene IDs

| Bereich | Geplante Verantwortung / bestehende IDs |
| --- | --- |
| Neue reine Segmentierungslogik | Energieauswertung, Kandidatenwahl und Grenzprüfung; kein Redux, kein Speichern und keine Änderung des Originalbuffers. Neue Modul-/Funktions-IDs erst bei Umsetzung reservieren. |
| `src/lib/segments.js` | Zeit- und Grenzverträge sowie manuelle Operationen erweitern: LOP-MOD-0016, LOP-FN-0068 bis LOP-FN-0073. |
| `src/app/AudioContext.jsx` | Gesamtablauf und Ressourcenbesitz: LOP-MOD-0006, LOP-CMP-0002, LOP-FN-0029, LOP-FN-0030, LOP-FN-0040, LOP-FN-0044, LOP-FN-0048, LOP-FN-0050. |
| `src/state/store.js` | Vorbereitung, atomare Listenübernahme, Mutationsrevision, Sperren, Undo und Ergebnisannahme: LOP-MOD-0022, insbesondere LOP-ACT-0011 bis LOP-ACT-0022 und LOP-FN-0105. |
| `src/features/AudioTab.jsx` | Liste unverändert wiederverwenden, Status/Sperren/Validierung anpassen: LOP-MOD-0008, LOP-CMP-0003, LOP-FN-0052 bis LOP-FN-0056. |
| `src/features/RecordingPanel.jsx` | Neuer Startzustand und gemeinsame Jobsperre: LOP-MOD-0011, LOP-CMP-0007. |
| `src/services/transcriber.js` | Ein vorbereiteter Bereich pro Erkennung ohne erneute 25-s-Teilung: LOP-MOD-0020, LOP-FN-0099, LOP-FN-0100. |
| `src/contracts.js` | Segment-, Audio-, Persistenz- und Controllerverträge: LOP-MOD-0001, LOP-DATA-0001, LOP-DATA-0004, LOP-DATA-0008, LOP-DATA-0012. |
| `src/services/storage.js`, `src/app/App.jsx` | Persistenz, Wiederherstellung und Sitzungswechsel: LOP-MOD-0019, LOP-FN-0093, LOP-FN-0094, LOP-MOD-0005, LOP-CMP-0001, LOP-FN-0023. |

Diese Tabelle ist eine voraussichtliche Auswirkungsmenge, keine Behauptung bereits geänderter Bausteine. Die endgültigen `affectedIds` werden bei Umsetzung mit `docs:impact` bestimmt; betroffene Module, äußere Funktionen und Testzuordnungen sind zusätzlich einzubeziehen.

### 6.2 Gemeinsamer Job und veraltete Ergebnisse

Ein Provider-Job umfasst **Segmentierung → vollständige Listenübernahme → Transkription**. Eine gemeinsame Sperre verhindert parallele Starts, Import, Sitzungswechsel und Segmentmutationen einschließlich Undo während des Jobs. Pausieren/Abspielen der vorhandenen Originalaufnahme darf die Analyse nicht verändern.

Zusätzlich bekommt jeder Job einen flüchtigen Token und einen Snapshot aus Audio-ID, Bufferidentität und Segmentrevision. Vor Listenübernahme wird die unveränderte Audiozuordnung geprüft. Nach der Listenübernahme arbeitet die Transkription mit deren neuer Revision; vor jedem Ergebnis-Commit werden Token, Audio-ID, Revision sowie Segment-ID und Grenzen geprüft. Veraltete Ergebnisse werden verworfen. Die Revision wird bei allen Segmentmutationen einschließlich Undo monoton erhöht und nicht aus einem alten Snapshot zurückgesetzt.

Unmount oder Ressourcenersatz invalidieren den Token. Die Analyse prüft ihn zwischen ihren Arbeitsschritten. Modellinferenz muss nicht physisch abbrechbar sein, darf nach Invalidierung aber keine Texte oder Statuswerte einer neueren Sitzung mehr überschreiben. Nur der jeweilige Jobbesitzer darf seine Sperre und seinen Status im `finally` freigeben. Aufgelöste oder fehlgeschlagene Wiederherstellungsaufrufe benötigen dieselbe Prüfung, bevor sie einen Buffer zuordnen. Das konkretisiert LOP-RULE-0006 und schließt die für diesen Ablauf relevanten Restore-/Undo-Rennen ein.

### 6.3 Fehlerverhalten

- **Analysefehler:** Vorheriger gültiger Zustand und Original bleiben erhalten; keine halbe Liste. Die Meldung erlaubt einen erneuten Start.
- **Keine erkennbare Pause:** Regulärer 25-s-Rückfall, kein Fehlerzustand.
- **Modellfehler nach Segmentbildung:** Die vollständige Liste und bereits fertige Transkripte bleiben bestehen. Wiederholung verwendet die vorhandenen Grenzen. „Alle transkribieren“ führt weiterhin bewusst alle aus; Einzelauswahl beschränkt die Wiederholung auf das gewählte Segment.
- **Speicherfehler:** Sichtbare Meldung, keine behauptete dauerhafte Sicherung. Blob und Metadaten bleiben getrennte Speicher ohne Gesamttransaktion.
- **Ungültige oder zu lange bestehende Bereiche:** Kein stilles Abschneiden und keine verborgene Ersatzsegmentierung während der Inferenz; Klärung erfolgt vor dem ersten Modellaufruf.
- **Leeres Erkennungsergebnis:** Segment bleibt vorhanden und erhält den vorhandenen Abschlussstatus; Stille wird nicht automatisch aus der Aufnahme gelöscht.

Der neue Transkriptionsvertrag verarbeitet den vollständigen Bereich, einschließlich kurzer Restsegmente. Die bisherige Schleifenbedingung, die Schlussreste unter etwa 0,05 s auslassen kann, darf nicht in den neuen Pfad übernommen werden.

## 7. Datenvertrag und bestehende Sitzungen

### 7.1 Additive Metadaten

Das Konzept sieht ein optionales persistentes Kennzeichen für den Vorbereitungsstand vor, beispielsweise `audio.segmentation` mit `state: pending | ready | legacy`, einer Algorithmusversion und den verwendeten Zeitparametern. Die konkrete Feldstruktur wird bei Umsetzung in `src/contracts.js` festgelegt. Ein vorhandenes `ready` bedeutet: Die Liste ist bewusst festgelegt, auch wenn der Benutzer inzwischen alle Einträge gelöscht hat. Eine leere Liste allein darf deshalb keine automatische Neusegmentierung auslösen.

Analysefortschritt, Jobtoken, Sperre, Buffer, Energiehüllkurve und Mutationsrevision bleiben flüchtig. Beim Wiederherstellen wird ein ehemals laufender Job niemals als weiterlaufend markiert. Ein gespeichertes `pending` kann nach erneutem Benutzerklick weiterbearbeitet werden; ein gespeichertes `ready` verwendet seine vorhandenen Einträge. Die erstmalige erfolgreiche automatische Segmentierung wird als Ausgangsstand übernommen; Undo betrifft die anschließenden Bearbeitungen und erzeugt nicht unbemerkt wieder einen unvorbereiteten Gesamtbereich.

Für automatisch berechnete Grenzen sollen samplebasierte Zeiten mit ausreichender numerischer Präzision gespeichert werden. Die bisherige Rundung aller Werte auf Hundertstelsekunden wird für diese Grenzen und die dekodierte Gesamtdauer gezielt geändert; Anzeige und manuelle Eingabeschritte dürfen weiterhin gerundet sein. Alte Sekundenwerte bleiben gültige Eingaben. Jede Übernahme prüft Grenzen gegen die echte Bufferdauer und die harte Höchstdauer. Diese Änderung des Präzisionsvertrags ist in LOP-DATA-0001, LOP-DATA-0004 und `DATA_AND_STORAGE.md` ausdrücklich zu dokumentieren, nicht als unverändertes Zeitverhalten auszugeben.

### 7.2 Kompatibilität und Migration

Gemäß LOP-RULE-0005 bleiben `lopsta-v002-session`, JSON-Version 2, IndexedDB `lopsta-dicteren-v002`, DB-Version 1 und Store `audio` bestehen. Das neue Kennzeichen ist optional und additiv; eine fehlende Kennzeichnung wird beim Lesen ausdrücklich als Altbestand behandelt. Zusätzliche Felder benötigen einen dokumentierten Lesepfad, Validierung und Wiederherstellungstests, auch ohne Änderung der äußeren Versionsnummer.

Vorhandene Segment-IDs, Titel, Zeiten, Transkripte und Original-Blobs werden beim Öffnen bewahrt. Eine alte einzelne Vollaufnahme darf nicht allein aufgrund ihrer Form als unbearbeitet eingestuft werden. Es könnte sich um einen bewusst zusammengeführten oder korrigierten Bereich handeln.

Für Altbestand gilt daher:

1. Eine gültige vorhandene Liste mit ausschließlich Bereichen bis 29 s kann unverändert transkribiert und als vorbereitet gekennzeichnet werden. Es erfolgt keine automatische neue Pausensuche.
2. Enthält die angeforderte Transkriptionsmenge einen Bereich über 29 s, wird dies **vor** jedem Modellaufruf sichtbar gemeldet. Der Benutzer kann die vorhandene Teilungsfunktion verwenden oder ausdrücklich die automatische Aufteilung dieser zu langen Bereiche wählen. Andere Bereiche und gewollte Lücken bleiben erhalten.
3. Bei bestätigter Aufteilung werden alle erforderlichen neuen Teilbereiche zuerst vollständig berechnet. Titeländerungen und vorhandene Texte der betroffenen Eltern dürfen nicht still verloren gehen: Der Dialog weist auf deren neue Zuordnung hin; die ursprünglichen Segmentdatensätze werden vor dem Ersetzen als persistenter, wiederherstellbarer Sicherungsstand unter derselben Sitzung erhalten. Erst nach erfolgreicher Speicherung dieses Stands darf die Aufteilung übernommen werden. Scheitert das Speichern, bleibt die bestehende Liste aktiv.
4. Bestehender Text lässt sich ohne zeitliche Wortzuordnung nicht verlässlich auf neue Segmente verteilen. Neue Teilbereiche starten deshalb nach Bestätigung ohne Transkript; das bisherige Originaltranskript bleibt im Sicherungsstand erhalten. Ein manueller Dokumenttext wird gemäß LOP-RULE-0001 weder gelöscht noch ersetzt.
5. Der Sicherungsstand benötigt bei Umsetzung einen eigenen dokumentierten optionalen Vertrag sowie eine sichtbare Wiederherstellungsmöglichkeit. Er wird nur durch ausdrückliches Ersetzen eines solchen Stands oder bestätigte neue Sitzung verworfen. Ein bloßer flüchtiger Undo-Snapshot genügt hierfür nicht.

Die Übernahme von Altbestand ist ein eigener Umsetzungsschritt mit Migrationstests. Der neue Zustand darf nicht mit einem heuristischen „ein Segment = unbearbeitet“ eingeführt werden. Eine alte Anwendungsversion kann neue optionale Metadaten beim Speichern entfernen; bei erneutem Öffnen mit der neuen Version greift dann wieder der vorsichtige Altbestandspfad. Eine verlustfreie Rückwärtsbearbeitung neuer Sicherungsstände durch alte Versionen wird nicht zugesichert.

## 8. Verbindliche Dokumentationsfortschreibung bei Umsetzung

Die Vorgaben aus `AGENTS.md`, `DOCUMENTATION_STANDARD.md` und `MAINTENANCE.md` gelten vollständig. Dieses Konzept ersetzt weder JSDoc noch spätere Prüf- und Änderungsnachweise.

| Dokument / Vertrag | Erforderliche gezielte Fortschreibung |
| --- | --- |
| `src/contracts.js` und JSDoc der geänderten Funktionen | Felder, Einheiten, Genauigkeit, Zustände, Vorbedingungen, Seiteneffekte, Fehlerpfade, Sperren, Revisionen und Ressourcenbesitz gemeinsam mit dem Code ändern. |
| `docs/ARCHITECTURE.md` | Analysekomponente, gemeinsamer Job, Datenfluss und Schutz vor veralteten Ergebnissen ergänzen. |
| `docs/WORKFLOWS.md` | LOP-FLOW-0001, LOP-FLOW-0002, LOP-FLOW-0005 und LOP-FLOW-0006 um Vorbereitung, Modellstart nach Listenübernahme, lokale Bearbeitung und Wiederherstellung erweitern. |
| `docs/DATA_AND_STORAGE.md` | Optionale Felder, Präzisionsänderung, Altbestand, Sicherungsstand, Fehlerpfade, flüchtige Zustände und weiterhin getrennte Speicher beschreiben. |
| `docs/UI_CONTRACT.md` | Bestehendes Layout festhalten; ausstehende Segmentierung, Meldungen, Aktionssperren, 29-s-Grenze und ausdrückliche Altbestandsentscheidung dokumentieren. |
| `docs/DECISIONS.md` | Bei tatsächlicher Umsetzung neue ADR für pausengesteuerte Vorbereitung, 25/29-s-Regel, lokale Analyse, ungeteilte Inferenz je Listensegment und Kompatibilitätsstrategie ergänzen. Bis dahin ist dies ein Entscheidungsvorschlag. |
| `docs/TESTING.md` | Automatische Grenz-/Ablauf-/Speichertests und konkrete manuelle Abnahmefälle ergänzen; bestehende TEST-IDs verwenden oder erforderliche neue reservieren. |
| `docs/KNOWN_LIMITATIONS.md` | Grenzen der Pegelerkennung und Rückfallschnitte ergänzen. Restore-/Undo-Befunde nur mit konkretem Nachweis schließen; weitere bekannte Lücken nicht pauschal als behoben erklären. |
| `README.md`, `public/help/hilfe.html`, ggf. `docs/ARCHITEKTUR.md` und `docs/ABNAHME.md` | Betroffene Bedien- und Ablaufabschnitte gezielt auf die neue tatsächliche Funktion bringen bzw. historische Aussagen eindeutig einordnen. |
| `docs/SEGMENTATION_CONCEPT.md` | Umsetzungsstand und Abweichungen nachführen; geplante Eigenschaften erst nach Nachweis als umgesetzt kennzeichnen. |
| `docs/registry.json`, `docs/generated/code-index.json` | Bestehende IDs erhalten; neue IDs ausschließlich mit `npm run docs:id -- TYP "Beschreibung"` reservieren. Registerlebenszyklus pflegen, Index ausschließlich generieren. |
| `docs/changes/DATE-pause-segmentation.json` | Reales Vorher/Nachher, tatsächlich betroffene IDs, Regeln, Dokumentationsentscheidungen und konkrete Prüfresultate einschließlich nicht ausgeführter Fälle festhalten. |

Schutzregeln für die fachliche Umsetzung sind insbesondere LOP-RULE-0001 (manueller Dokumenttext), LOP-RULE-0002 (Originalaudio), LOP-RULE-0004 (UI), LOP-RULE-0005 (Speicherkompatibilität) und LOP-RULE-0006 (asynchrone Ergebnisse/Ressourcen). Weitere Invarianten der tatsächlich geänderten Bausteine müssen nach dem Index ebenfalls im Nachweis enthalten sein; bestehende Regelreferenzen werden nicht zur Vereinfachung entfernt.

Neue Modul-, Funktions-, Aktions- oder Daten-IDs werden erst bei der Implementierung für tatsächlich benötigte Bausteine reserviert. Eine neue Testdatei muss zusätzlich in der Fingerabdruckzuordnung des Dokumentationswerkzeugs berücksichtigt werden; alternativ werden die vorhandenen zugeordneten Testdateien erweitert. Die Baseline unter `docs/baseline/` bleibt unverändert. `baseline:check` ist nach späteren Funktionsänderungen kein dauerhafter Freigabeschritt.

## 9. Prüfplan und Abnahmekriterien

Alle automatischen Prüfdaten sind synthetisch. Keine Benutzeraufnahme und kein Diktattext wird in Tests, Logs, Nachweisen oder Dokumentation übernommen. Modellgewichte werden im Prüfverfahren nicht automatisch heruntergeladen.

| Prüfbereich | Konkrete Fälle / erwarteter Nachweis |
| --- | --- |
| Schnittwahl | Eine Pause, mehrere Kandidaten, Gleichstand, Pause bei 20/25/29 s, randübergreifende Pause, lange Pause mit Mittelpunkt außerhalb des Fensters; exakt dokumentierte Auswahl. |
| Signal | Konstante Stille, durchgehendes Signal, leise synthetische Sprache, Rauschen, kurze Energieeinbrüche, unterschiedliche Kanalpegel und gegenphasige Kanäle; keine Kanal-Auslöschung als falsche Pause. |
| Zeitgrenzen | Dauer unter 0,20 s, 20 s, 25 s, exakt 29 s, knapp über 29 s, mehrere Minuten sowie unterschiedliche Sampleraten; kein leeres Segment, kein verlorener Rest, kein Bereich über 29 s. |
| Relative Suche | Schnitt bei 24 s, nächster Suchbereich bei 44–53 s; ein absolut festes Raster wird damit erkannt. |
| Gesamtliste | Erst nach vollständiger Berechnung veröffentlichen; zusammenhängende vollständige Abdeckung und eindeutige IDs. Fehler bei der Analyse erzeugt keine Teilübernahme. |
| Reihenfolge | Mit künstlichem Transkriptionsadapter nachweisen: kein Modellaufruf vor Übernahme aller Segmente, ein Aufruf pro vorbereitetem Segment, identische Grenzen bei Anzeige und Inferenz. |
| Wiederholung | Doppelklick startet nur einen Job; erneuter Klick ändert keine IDs/Grenzen; nach Löschen aller Segmente keine unerwartete Wiederherstellung. |
| Bearbeitung | Grenzen/Hinzufügen/Verbinden über 29 s ablehnen; Text/Titel/Löschen/Einzeltranskription verändern keine fremden Segmente; Undo korrekt, während Job gesperrt. |
| Asynchronität | Sitzungswechsel, Unmount, verzögertes Restore und überholte Ergebnisse mit künstlichen Verzögerungen prüfen; keine Zuordnung zur neuen Sitzung, keine Freigabe einer fremden Jobsperre. |
| Persistenz | Alte Schema-2-Sitzungen ohne Kennzeichen, neue pending/ready-Zustände, bearbeitete/leere Listen, unbekannte oder beschädigte optionale Felder, Speicherfehler und wiederherstellbare Altbestandssicherung. |
| Original- und Textschutz | Identische Originaldaten vor/nach Segmentaktionen; manueller Dokumenttext geschützt; bewusste Übernahme weiterhin mit Dialog und Undo. |
| Manuelle Browserabnahme | Aufnahme/Pause/Weiter/Stopp, beide Transkriptionsbuttons, Import, Wellenform, mehrere Listeneinträge, Scrollen, Tastatur/Fokus, Einzelaudio/-text, Neuladen, Altbestandssicherung und deren Wiederherstellung. |
| Modellabnahme | Tatsächliches Whisper mit vorbereiteten 25–29-s-Bereichen und kurzen Resten prüfen, wenn Modellressourcen ausdrücklich verfügbar sind. Synthetische Adaptertests beweisen keine Erkennungsqualität. |
| Hörprüfung | Freigegebene Testaufnahme mit Sprechpausen nahe 20/25/29 s, leiser Sprache und Hintergrundgeräusch; Pausenmitte und hörbare Grenzqualität beurteilen, Inhalte nicht ins Protokoll übernehmen. |

Abnahmebedingung ist nicht nur eine grüne Strukturprüfung: Listensegmente müssen den tatsächlich transkribierten Bereichen entsprechen, die gesamte neue Aufnahme muss vor der ersten Erkennung aufgeteilt sein, und alle resultierenden Bereiche müssen die 29-s-Grenze einhalten. Fehlende Browser-, Hör- oder Modellprüfungen werden im Nachweis ausdrücklich als offen benannt.

## 10. Reihenfolge der späteren Umsetzung und Freigabe

1. Auftrag und endgültige Regeln gegen dieses Konzept prüfen; insbesondere die begrenzte Strukturaktion „Verbinden“ und die Altbestandsbehandlung festhalten. Betroffene IDs, verknüpfte Verträge, Tests und Befunde anhand des aktuellen Index und des tatsächlichen Codes erneut prüfen.
2. Neue IDs über `docs:id` reservieren. Reine Analyse-/Auswahllogik mit synthetischen Grenzfällen umsetzen; JSDoc gemeinsam pflegen.
3. Datenvertrag, rückwärtskompatiblen Lesepfad und Sicherung/Wiederherstellung für Altbestand umsetzen und prüfen. Keine Speicherschlüssel umbenennen.
4. Gemeinsamen Provider-Job, atomare Listenübernahme und Transkriptionsvertrag integrieren; Revisionen/Sperren und manuelle Operationen durchgängig absichern.
5. Bestehende UI anbinden und nur die in Abschnitt 4 beschriebenen Zustände ergänzen. Zugehörige Dokumentabschnitte und ADR gezielt nachführen.
6. `npm run docs:generate`, `npm run docs:check` und `npm run docs:impact` ausführen. Vor der Bestätigung meldet `docs:check` bei korrekter Struktur noch ausstehendes Review; das ist kein bestandener Abschlusscheck.
7. Passende Tests sowie manuelle Fälle aus `docs/TESTING.md` und Abschnitt 9 ausführen. Nicht mögliche Fälle und konkret beobachtete Grenzen dokumentieren. `affectedIds` mit der tatsächlichen Impact-Ausgabe abgleichen.
8. Vollständigen Änderungsnachweis mit `schemaVersion`, `changeId`, `summary`, `affectedIds`, `rules`, `documentation` und `verification` erstellen. Erst nach inhaltlicher Prüfung mit `npm run docs:ack -- --record docs/changes/DATE-pause-segmentation.json` bestätigen; Review-Fingerabdrücke nicht manuell ersetzen.
9. `npm run docs:check` und vor Abschluss `npm run check` ausführen. Verifikationsergebnisse müssen wahrheitsgemäß sein; nach einer nachträglichen Protokolländerung erneut `docs:ack` und die Dokumentationsprüfung ausführen. Abschluss mit tatsächlichen Ergebnissen und offenen Prüfungen berichten.

Die ursprüngliche Konzepterstellung änderte ausschließlich Dokumentation. Die Implementierung ist in docs/changes/2026-10-28-pause-segmentation.json nachgewiesen; Architektur, Abläufe, Verträge und Bedienhilfe wurden gemeinsam fortgeschrieben.

## 11. Umsetzungsstand 2026-10-28

Umgesetzt in LOP-MOD-0024 (Analyse) und LOP-MOD-0025 (Audiojob), mit LOP-DATA-0013 bis LOP-DATA-0015 für Vorbereitung, Sicherung und Jobadapter. Konkrete Parameter: RMS 20 ms, Pause mindestens 0,30 s, Mindestrest 0,20 s, Schwellenobergrenze 0,02, Rauschfaktor 3, Sprachanteil 0,25, Stillegrenze 0,00001. Die Rauschschätzung nutzt ein niedriges lokales Perzentil; mindestens vierfacher Pegelkontrast verhindert falsche Pausen in konstantem Rauschen. Keine geeignete Pause führt zum 25-s-Schnitt.

Bestehende gültige kurze Listen bleiben zur Herkunftskennzeichnung legacy, werden aber unverändert erkannt; eine Umkennzeichnung ist nicht notwendig. Alte äußere Grenzen werden exakt erhalten, auch wenn sie zwischen Samples liegen. Die ursprünglichen Analyse-/Abnahmevorschläge sind keine Behauptung bestandener Hör- oder Modellprüfung. Die tatsächlichen automatischen und Browsernachweise sowie offene Fälle stehen ausschließlich im Implementierungsnachweis.
