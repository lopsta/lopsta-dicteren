---
id: LOP-DOC-0016
schemaVersion: 1
status: active
references: [LOP-DOC-0001, LOP-DOC-0002, LOP-DOC-0004, LOP-DOC-0010, LOP-DOC-0011, LOP-DOC-0018]
---
# Ausbauprojekt: Einstieg für Menschen und KI

Die bestehende Anwendung bleibt funktional unverändert. Vor jeder Erweiterung [AGENTS.md](AGENTS.md) lesen. Auch KI-Werkzeuge ohne automatische AGENTS-Unterstützung müssen diese Arbeitsregeln erhalten.

- [Dokumentationsstandard und ID-Regeln](docs/DOCUMENTATION_STANDARD.md)
- [Aktuelle Architektur](docs/ARCHITECTURE.md) und [Daten](docs/DATA_AND_STORAGE.md)
- [Abläufe](docs/WORKFLOWS.md), [UI-Vertrag](docs/UI_CONTRACT.md), [Schutzregeln](docs/PROTECTION_RULES.md)
- [Bekannte Grenzen](docs/KNOWN_LIMITATIONS.md), [Tests](docs/TESTING.md), [Entscheidungen](docs/DECISIONS.md)
- [Änderungen gezielt dokumentieren](docs/MAINTENANCE.md)
- [Konzept: Pausengesteuerte Segmentierung vor der Transkription](docs/SEGMENTATION_CONCEPT.md) – umgesetzt; Ziel 25 s, harte Grenze 29 s
- [Maschinenlesbarer Codeindex](docs/generated/code-index.json) und [ID-Register](docs/registry.json)

Nach Installation: npm run check. Dokumentation aktualisieren: npm run docs:generate, npm run docs:impact; nach tatsächlicher Prüfung Änderungsnachweis mit docs:ack bestätigen. Die ursprüngliche Baseline liegt unter docs/baseline.

Der folgende Abschnitt beschreibt weiterhin die Bedienung der Anwendung 0.3.0. Sein historischer Prüfhinweis ist durch docs/TESTING.md und docs/IMPLEMENTATION_REPORT.md ergänzt.

# LOPSTA Diktierstudio – v003

Browserbasierte Ein-Seiten-Anwendung mit **Vite, React 19, Redux Toolkit, Material UI**. Keine Electron-Laufzeit, kein eigener Transkriptionsserver, kein `LopstaMenu`, kein Routing. Der Bildschirm ist auf 100dvh fixiert; nur die Inhalte der einzelnen Arbeitsbereiche scrollen intern.

## Installation

Voraussetzung: Node.js **20.19 oder neuer**, npm und ein aktueller Desktopbrowser. Für Mikrofonfunktionen `localhost` oder HTTPS verwenden.

```bash
npm install
npm run dev
```

Die angezeigte lokale URL (normalerweise <http://127.0.0.1:5173>) im Browser öffnen.

Bei `npm install` werden auch die Dateien des deutschen Hunspell-Wörterbuchs aus `dictionary-de` nach `public/dictionaries/de/` kopiert. Bei Bedarf erneut ausführen: `npm run prepare:dictionary`.

Für einen Produktionsbuild:

```bash
npm run build
npm run preview
```

Unit-Tests:

```bash
npm test
```

## Bedienung

1. In der linken Spalte startet der neue, deutlich sichtbare Button **Neues Diktat** über denselben Sicherheitsdialog wie die bisherige obere Aktion eine neue Sitzung; bestehende Daten werden erst nach Bestätigung verworfen. Anschließend **Aufnehmen** wählen, Mikrofonfreigabe erteilen, ggf. pausieren und **Stopp** betätigen. Alternativ eine bestehende Audiodatei importieren.
2. **Transkribieren** betätigen. Zunächst bildet die App alle Segmente: geeignete Pausenmitten zwischen 20 und 29 Sekunden je Abschnitt, Ziel und Rückfall 25 Sekunden. Erst danach wird jedes Segment separat erkannt. Die App lädt bei der **ersten Transkription** automatisch ein mehrsprachiges Whisper-Sprachmodell von Hugging Face und führt die Spracherkennung im Browser aus. Internet ist hierfür initial erforderlich. Die Audiodatei wird nicht zur Transkription an einen eigenen API-Server übertragen.
3. Im Tab **Text** den Inhalt bearbeiten, kopieren oder als TXT exportieren. Bei manueller Textbearbeitung verhindern Schutzregeln eine automatische Überschreibung durch spätere Transkriptionen.
4. Im Tab **Rechtschreibung** auf **Text prüfen** klicken, Vorschläge auswählen oder einzeln annehmen und **Korrekturen übernehmen**. Die tatsächlichen Textänderungen erscheinen auch im Text-Tab. Die Rechtschreibung verwendet jetzt **nspell mit deutschem Hunspell-Wörterbuch aus whistle-diktierstudio**. Für **Interpunktion** nutzt die App ebenfalls wie whistle-diktierstudio **Transformers.js mit `Horizon-Labs/punctuation-restoration-small`** im Browser. Vorschläge werden rechts zur Bestätigung angezeigt und nur nach Auswahl oder Einzelannahme ins gemeinsame Redux-Dokument übernommen. Die mechanischen Interpunktionsregeln der v002 bleiben ergänzend erhalten. Keine juristische Inhaltsprüfung.
5. Im Tab **Tonspur** eine beliebige Stelle in der Wellenform anklicken, um den Abspielcursor zu setzen. Mit **Am Cursor teilen** das markierte Segment teilen, **Verbinden** mit dem folgenden unmittelbaren Segment vereinigen. Jede Segmentzeile bietet **Anhören**, **Segment transkribieren**, **Bearbeiten** und **Löschen**.
6. Mit **Segmenttext → Dokument** alle transkribierten Segmente zum Text zusammensetzen. Wenn der Text bereits manuell verändert wurde, erscheint eine ausdrückliche Sicherheitsabfrage.
7. Sitzungsmetadaten und Dokumenttext werden automatisch per `localStorage` gespeichert. Die Originaltonspur wird als Blob in **IndexedDB** gehalten. **Audio** und **TXT** dienen zusätzlich als unabhängige Download-Exporte. Die Aufnahme wird beim Bearbeiten der Segmentgrenzen nicht destruktiv verändert.

## Bedienkonzept Tonspur

- **Wellenform**: zeigt die komplette Originalaufnahme und farbige Segmentabschnitte; roter Abspielcursor.
- **Segmentliste**: nummerierte/benannte Segmente mit Zeitbereich und Status sowie drei Kernaktionen Anhören / Bearbeiten / Löschen. Zusätzlich pro Zeile ein Symbol für erneute Segmenttranskription.
- **Bearbeiten**: Titel, Segmentbeginn, -ende und Segmenttext ändern; Überlappungen sind ausgeschlossen. Bei Änderung von Grenzen wird der betroffene Segmenttext sicherheitshalber geleert. Rechtsklick ist nicht erforderlich.
- **Segment teilen**: Abspielcursor muss innerhalb eines Segments liegen. Nach dem Teilen werden die daraus abgeleiteten Segmenttexte bewusst zurückgesetzt, damit keine falsche Audio-Text-Zuordnung entsteht.
- **Löschen**: betrifft zunächst nur die Segmentdefinition; die Originalaufnahme bleibt bestehen. Über **Rückgängig** wird die gelöschte Definition wiederhergestellt.
- **Verbinden**: nur bei unmittelbar angrenzenden Segmenten mit zusammen höchstens 29 Sekunden.
- **Altbestand**: Lange vorhandene Segmente werden erst nach Bestätigung aufgeteilt und zuvor gesichert. „Segmentsicherung“ stellt die vorherige Liste wieder her. Neue Aufnahmen/Importe zeigen die Segmentliste nach dem ersten Transkriptionsstart.

## Datenhaltung und Datenschutz

Alle lokalen Sitzungsdaten liegen im Browserprofil des Benutzers. Die Audioaufnahmen können groß werden und Browser-Speicherlimits erreichen; die App meldet Speicherfehler. Die automatisierte Sitzungssicherung ersetzt **keine** revisionsfeste Ablage. Für vertrauliche Mandatsdaten sind Datensicherung, Browserprofil-Schutz und ein technisches/organisatorisches Datenschutzkonzept zusätzlich erforderlich.

**Transkriptionsmodell**: `@huggingface/transformers` mit `Xenova/whisper-tiny` (multilingual, deutsche Erkennung). Das Modell wird **nicht** im ZIP mitgeliefert; beim ersten Aufruf erfolgen Netzwerkanfragen für die Modelldateien. Nach einem erfolgreichen Download kann die lokale Browsercache-Nutzung einen späteren Offlinebetrieb erlauben, ist aber nicht garantiert. Die Erkennungsqualität des Tiny-Modells ist limitiert, besonders bei juristischen Begriffen. Für lange Aufnahmen können hohe CPU-/RAM-Last und längere Verarbeitungszeiten entstehen. Keine API-Schlüssel erforderlich.

**Interpunktions- und Rechtschreibprüfung**: Regeln prüfen definierte, häufige Fehler und einfache Zeichensetzung (z. B. Kommaabstände, doppelte Satzzeichen, Satzabschluss). Keine freie Grammatik-, Stil- oder juristische Bedeutungsanalyse. Das Ergebnis muss vom Anwender geprüft werden.

## Browserkompatibilität

- Für die Aufnahme werden `navigator.mediaDevices.getUserMedia`, `MediaRecorder`, `AudioContext` und HTTPS/localhost benötigt.
- Für importierte Dateien muss der Browser deren Audiocodec dekodieren können.
- Für die Spracherkennung werden WebAssembly/ONNX und genügend Arbeitsspeicher benötigt. Der erstmalige Modelldownload hängt von Netzwerk- und Hugging-Face-Verfügbarkeit ab.
- Testziel: Chromium-basierte Desktopbrowser. Firefox/Safari und Mobile werden nicht ausdrücklich garantiert.

## Tests und Qualität

`npm test` prüft derzeit die wesentlichen reinen Operationen zur Korrekturübernahme, Revisionsvalidierung, Interpunktion, Segmentteilung, -verbindung, Zeitgrenzen und Verkettung. Konkrete Build-/Browsernachweise und nicht ausgeführte Modell-/Hörprüfungen stehen in `docs/changes/`; die Pausensegmentierung besitzt zusätzliche synthetische Signal-, Ablauf- und Persistenztests.

Weitere Details: `docs/ARCHITEKTUR.md`, `docs/ABNAHME.md`.
