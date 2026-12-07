---
id: LOP-DOC-0004
schemaVersion: 1
status: active
references: [LOP-DOC-0002, LOP-DOC-0003, LOP-DATA-0007, LOP-DOC-0005, LOP-DOC-0006]
---
# Architektur des Ausbauprojekts

## Systemgrenze

Browserbasierte Single-Page-Anwendung mit Vite, React 19, Redux Toolkit und Material UI. Kein Routing, eigener API-/Transkriptionsserver oder Electron. Einstieg: main.jsx montiert StrictMode → Redux Provider → ThemeProvider/CssBaseline → AudioProvider → App. Ordner v004, Anwendung 0.3.0 und Speicherschlüssel v002 sind unterschiedliche Versionsverträge; Dokumentationsschema 1 ersetzt keinen davon.

## Zuständigkeiten

| Schicht | Quellbereich | Verantwortung |
| --- | --- | --- |
| Shell | app/App, app/theme | Layout, Hydration, Autosave, bestätigter Sitzungswechsel |
| Audioverwaltung | app/AudioContext | Stream, Recorder, Audioelement, Buffer, URLs, Aufnahme und Transkription |
| Arbeitsbereiche | features/* | Benutzeraktionen, Dialoge, Auswahl und Darstellung |
| Zustand | state/store | Serialisierbares Dokument, Revisionen, Undo, Metadaten und Status |
| Dienste | services/* | Persistenz, Downloads, lazy geladene Modelle |
| Reine Logik | lib/* | Zeitgrenzen, Fundstellen, Validierung und Vorschlagsadaption |
| Verträge | contracts.js | JSDoc-Datenmodelle ohne Laufzeitlogik |
| Werkzeuge | scripts/docs, doc-model | Dokumentationsanalyse ohne Ausführen der Anwendung |

Exakte IDs und Signaturen stehen direkt im Code und im generierten Index. Dienste dürfen keinen Dokumenttext ungefragt ersetzen; Browserressourcen gehören nicht in Redux.

## Datenfluss

Mikrofon/Datei → AudioProvider → Original-Blob in IndexedDB und dekodierter Buffer im Speicher → Audiometadaten/Segmente in Redux. Benutzerstart → lokale Energieanalyse (lib/segmentation) → vollständige Segmentliste → services/audioJob → Segmentzeitbereich bis 29 s → Mono/16 kHz → Whisper → Segmenttranskript → geschützte Dokumentübernahme. Dokument-Snapshot → editierbarer lokaler Entwurf → manuell gewähltes Wörterbuch oder Interpunktion → lokale Änderungen → validierte Benutzerübernahme → neue Revision. Relevante Änderungen → verzögerte Metadatenspeicherung; Blob und Metadaten sind getrennt.

Dokument und Segmenttexte sind unterschiedliche Bearbeitungsebenen. Manuelle Dokumentänderungen werden nicht in Segmente zurückverteilt. Textkorrekturen im Segmenteditor und Segment-Undo aktualisieren den abgeleiteten Gesamttext atomar im Root-Reducer; der bestehende Dokument-Commit erhält Revision und Undo. Nichtleerer manueller Dokumenttext bleibt geschützt. Neue Erkennung kann segmentbasierte Dokumente aktualisieren, nicht jedoch nichtleere manuelle Dokumente.

Der Segmentexport liest nur den aktuellen AudioBuffer und den zugeordneten Segmenttext. `lib/segmentExport` kodiert den Bereich als PCM-16-WAV und liefert die Cactus-JSONL-Zeile mit relativem Dateinamen; für Browser ohne Ordner-API baut es ein unkomprimiertes ZIP aus beiden Dateien. `services/storage` schreibt über eine Ordnerauswahl beide Dateien oder startet einen einzigen ZIP-Download. Redux, IndexedDB und Original-Blob werden dabei nicht verändert.

Die Dateinamenkennung erzeugt und validiert das vom Benutzer bereitgestellte Paket `@lopsta/lopsta-guid` 0.1.0. Das Paket liegt als lokales npm-Archiv unter `vendor/`, damit die Anwendung nicht von dessen nur lokal erreichbarer Registry abhängt. Die Generatorimplementierung wird hier nicht dupliziert.

## Lebensdauer und Parallelität

AudioProvider überlebt Tabwechsel. Workspace erhält den Prüftab auch unsichtbar montiert: Entwurf und Jobsperre überleben Tabwechsel. Andere inaktive Tabs werden unmountet. Modelle werden als modulweite Promises lazy gecacht; Fehler setzen Ladecache zurück. Das ist weder garantierte Offlineverfügbarkeit noch automatische Modellfreigabe.

Der gemeinsame Redux-Audiojob sperrt doppelte Starts und Segmentmutationen einschließlich Undo. Audio-ID, Jobtoken, Mutationsrevision und Bufferbesitz begrenzen die Ergebnisannahme; alle Segmente werden vor der ersten Inferenz gemeinsam übernommen. Provider-Ressourcenepoche verwirft überholte Lade-/Restore-Ergebnisse. Textprüfung vergleicht Dokumenttext, Revision und lokale Entwurfsversion vor Ergebnisübernahme. Zurücksetzen und Unmount invalidieren Ergebnisse; der Modelllauf selbst ist nicht abbrechbar. Effekte/finally räumen Browserressourcen auf; offene Restore-/Modell-Promises sind nicht allgemein abbrechbar. Grenzen stehen in KNOWN_LIMITATIONS.md.

## Netz und Erweiterungspunkte

Modelle werden von Hugging Face geladen, Wörterbücher vom lokalen App-Pfad. Kein eigener Audio-/Textuploaddienst implementiert. Erste Nutzung benötigt verfügbare Modellressourcen und ausreichend Speicher; historische Größenangaben sind Schätzungen.

Neues Modell: Servicevertrag/Statuspfad erhalten und Qualität/Laufzeit/Fehler prüfen. Weitere Textprüfung: Correction-Modell, Konfliktpriorität und Revisionsschutz verwenden. Speicheränderung: Migration anhand DATA_AND_STORAGE. Audioaktion: Original und Ressourcenbesitz beachten. UI-Erweiterung: konkret betroffenen Bereich benennen und übrigen UI-Vertrag erhalten. Fachliche Gründe stehen in DECISIONS, Änderungen in changes; keine zweite manuell gepflegte Signaturliste.

## Informationsseiten

Hilfe und Kontakt sind statische, skriptfreie HTML-Seiten unter `public/help/` mit gemeinsamem lokalem Stylesheet und lokalem Kontaktbild. Die Links im Text-Tab verwenden die Vite-Basisadresse und öffnen mit `noopener noreferrer` einen separaten Tab. Workspace und AudioProvider bleiben erhalten; die Informationsseiten greifen nicht auf Sitzungsspeicher zu. Kontakt erfolgt bewusst über `mailto`, ohne Formularbackend oder automatische Anhänge. Kein zusätzlicher Router oder App-Zustand.
