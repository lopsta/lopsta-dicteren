---
id: LOP-DOC-0007
schemaVersion: 1
status: active
references: [LOP-RULE-0004, LOP-FLOW-0001, LOP-FLOW-0004, LOP-FLOW-0005, LOP-FLOW-0006]
---
# Zu erhaltender UI-Vertrag

Beschreibt den Quellstand, keine behauptete Screenshot-Abnahme. Dokumentationseinführung verändert keine ausführbare UI-Syntax.

## Struktur

100dvh-Shell, Mindestbreite 700 px, kein äußerer Scrollbereich. Header 55 px: Name, Status, Datenschutzhinweis, Speicherstatus und Sitzungslöschung. Hauptbereich links Aufnahme (etwa 28–32 Prozent), rechts Workspace; Inhalte scrollen intern. Unter 700 px ist vollständige Nutzbarkeit nicht zugesichert.

Theme: #ba020e Primärrot, #93000a dunkel, #f4f5f6 Hintergrund, weiße Panels, Grundradius 9 px. UI-Systemschrift; Dokument/Prüftext Georgia/Cambria. Farben, Typografie, Panelstruktur und Beschriftungen nicht beiläufig ändern.

## Arbeitsbereiche

- Aufnahme: Geräteoptionen, Status/Zeit, Aufnehmen/Pause/Weiter/Stopp, Pegel, Neues Diktat, Transkription, Import/Export, Fehler.
- Tabs in Reihenfolge Text, Rechtschreibung, Tonspur, Konsole; Prüftab bleibt unsichtbar montiert, andere inaktive Inhalte werden entfernt.
- Text: Undo/Redo, Kopieren, TXT, Editor, Hinweis, Beispieltext.
- Rechtschreibung: editierbare Arbeitsfassung mit roten Wort- und grünen Interpunktionsmarkierungen links, Wortfundstellen und klickbare Alternativen ohne Checkboxen rechts. Getrennte manuelle Prüfbuttons, Ursprungstext wiederherstellen und explizite Übernahme in Text. Wortbuttons fokussieren/selektieren die Fundstelle; alle Aktionen per Tastatur erreichbar.
- Tonspur: Wellenform/Cursor, Wiedergabe, Teilen/Verbinden, Liste/Editor; Dialoge für Löschen und bewusstes Dokumentersetzen.
- Konsole: Zeitpunkt, Stufe, Quelle, Meldung und Leeren.

Neue Elemente benötigen konkreten Erweiterungsauftrag und Tastatur-/Fokusprüfung. Reine Kommentare werden durch AST-Baselinevergleich abgesichert. Spätere UI-Änderungen benötigen zusätzlich Browserprüfung der betroffenen Abläufe und Fenstergrößen. Bestehende Sperrlücken stehen in KNOWN_LIMITATIONS.

## Hilfe und Kontakt

Beauftragte Erweiterung: einzeilige Fußleiste im Text-Tab mit Hinweis links und „Hilfe“, „Kontakt“, „Beispieltext“ rechts in dieser Reihenfolge; bei wenig Platz wird der Hinweis gekürzt, die Aktionen bleiben ohne Umbruch; separate Tabs mit zugänglicher Ankündigung. Die Hilfeseite beginnt mit Quickstart, beschreibt die Arbeitsbereiche in inklusiver Du-Ansprache und hebt lokale Inhaltsverarbeitung hervor. Modelldownloads und Browsereinstellungen werden von Audio-/Textuploads unterschieden. Inhaltsanker, Skip-Link und Fokusrahmen unterstützen die Navigation. Impressum am Ende gemäß bereitgestellter LOPSTA-Vorlage; Kontaktseite mit lokal eingebundenem Originalbild, Adresse, Telefon und E-Mail-Aufruf. Informationsseiten passen sich unabhängig von der Studio-Mindestbreite kleinen Fenstern an.

## Pausensegmentierung (beauftragte Erweiterung 2026-10-28)

Originalwellenform und bestehende Segmentzeilen bleiben erhalten. Neue Aufnahme/Import zeigt bis zum Benutzerstart eine ausstehende Segmentierung und keine künstliche Vollaufnahme-Zeile. Beide Transkriptionsbuttons starten zuerst die vollständige Listenbildung. Fortschritt unterscheidet Segmentierung und Erkennung. Hinzufügen ist bei pending gesperrt; Segmentmutationen, Undo, Import und Sitzungswechsel sind während des gemeinsamen Jobs gesperrt. Verbinden ist nur bis insgesamt 29 s möglich. Lange Altbereiche öffnen einen Sicherungs-/Aufteilungsdialog; „Segmentsicherung“ erlaubt bestätigtes Wiederherstellen. Einzelauswahl, Anhören, Editor, Löschen und Einzeltranskription verwenden weiterhin die bestehende Zeile.

## Segmentexport

Jede Segmentzeile bietet neben Transkribieren einen tastaturbedienbaren Exportknopf. Mit vorhandenem Audio und nichtleerem Segmenttext speichert er ein gleichnamiges WAV-/JSONL-Dateipaar für Cactus Whistle über eine Ordnerauswahl. Ohne Unterstützung der Ordner-API startet stattdessen ein einzelner ZIP-Download mit beiden Dateien; der Hinweis nennt das nötige Entpacken. Die JSONL-Zeile referenziert die WAV im selben Ordner. Während laufender Aufnahme/Verarbeitung, bei einem Altsegment über 30 Sekunden oder während eines weiteren Exports ist der Knopf gesperrt.
