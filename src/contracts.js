/**
 * @id LOP-MOD-0001
 * @description Gemeinsame JSDoc-Datenverträge; keine Laufzeitinitialisierung und kein Import in die UI erforderlich.
 * @sideEffects Keine; diese Datei enthält ausschließlich Typdokumentation.
 * @related LOP-RULE-0001 LOP-RULE-0002 LOP-RULE-0003 LOP-RULE-0005
 */

/**
 * @id LOP-DATA-0001
 * @description Ein nichtdestruktiver Ausschnitt mit präzisen Sekundenwerten. Neue vorbereitete Bereiche höchstens 29 s; lange Altbereiche werden vor Erkennung ausdrücklich aufgeteilt.
 * @typedef {Object} Segment
 * @property {string} id - Laufzeit-UUID, nicht die stabile Dokumentations-ID.
 * @property {string} title - Benutzeränderbarer Anzeigename.
 * @property {number} start - Inklusive Startzeit, mindestens 0.
 * @property {number} end - Exklusive Endzeit innerhalb der Aufnahme; geänderte Grenzen verlangen 0,2 s Mindestdauer, unveränderte kurze Restsegmente bleiben bearbeitbar.
 * @property {string} transcript - Erkannter oder manuell bearbeiteter Segmenttext; leer nach Grenzänderung/Teilung.
 * @property {'idle'|'done'} transcriptStatus - Status der Textzuordnung; kein globaler Jobstatus.
 */

/**
 * @id LOP-DATA-0002
 * @description Vorschlag mit UTF-16-Zeichenpositionen im exakt geprüften Dokument; end ist exklusiv.
 * @typedef {Object} Correction
 * @property {string} id - Laufzeitkennung der Fundstelle, nicht stabile Baustein-ID.
 * @property {number} revision - Dokumentrevision der Prüfung.
 * @property {number} start - Ganzzahliger Beginn; bei Einfügung identisch mit end.
 * @property {number} end - Ganzzahliges exklusives Ende.
 * @property {string} original - Erwarteter Originalausschnitt; leer bei Einfügung.
 * @property {string} replacement - Ersetzung; leer bei Löschung, gleich original bei unbekanntem Wort ohne Alternative.
 * @property {string[]} [suggestions] - Wörterbuchalternativen; leere Liste bei unbekanntem Wort ohne Vorschlag.
 * @property {string} type - Rechtschreibung, Interpunktion, Grammatik oder Stil; aktive Engine liefert vor allem die ersten beiden.
 * @property {string} note - Begründung bzw. Unsicherheitshinweis.
 */

/**
 * @id LOP-DATA-0003
 * @description Gemeinsame Dokumentfassung. Undo/Redo werden nicht persistiert; Revision steigt nur bei Inhaltsänderung bzw. Undo/Redo.
 * @typedef {Object} DocumentState
 * @property {string} text - Bearbeitbarer Gesamttext.
 * @property {number} revision - Revisionszähler der aktuellen Sitzung; kein global eindeutiger Versionsschlüssel.
 * @property {'none'|'manual'|'segments'} source - Herkunft für den automatischen Überschreibschutz.
 * @property {Array<{text:string,source:string}>} undo - Bis zu 50 reguläre Änderungsschnappschüsse.
 * @property {Array<{text:string,source:string}>} redo - Bei neuer Änderung geleert.
 * @property {?string} savedAt - Vorhandenes Feld; aktuelle App nutzt für Speicheranzeige lokalen React-Zustand.
 */

/**
 * @id LOP-DATA-0004
 * @description Serialisierbare Audiometadaten; Blob, MediaRecorder und AudioBuffer gehören dem AudioProvider.
 * @typedef {Object} AudioState
 * @property {?string} id - Schlüssel des Blobs in IndexedDB.
 * @property {string} name - Importname oder Aufnahmebezeichnung.
 * @property {number} duration - Dekodierte Originaldauer ohne Rundung; alte gespeicherte Sekundenwerte bleiben lesbar.
 * @property {number} size - Größe des komprimierten Blobs in Bytes.
 * @property {string} mime - MIME-Typ des Blobs.
 * @property {Segment[]} segments - Bearbeitbare Zeitreferenzen; Original bleibt erhalten.
 * @property {?string} selectedId - Gewähltes Segment.
 * @property {Array<Segment[]>} undoSegments - Bis zu 25 Bearbeitungsschnappschüsse, nicht persistiert.
 * @property {'idle'|'working'|'done'|'error'} transcription - Globaler Erkennungsstatus.
 * @property {string} transcriptionMessage - Benutzerhinweis oder Fehlertext.
 * @property {number} transcriptionProgress - Fortschritt je Jobphase von 0 bis 1.
 * @property {SegmentationState} segmentation - Persistenter Vorbereitungsstand, unabhängig von einer eventuell bewusst leeren Liste.
 * @property {?SegmentBackup} segmentBackup - Persistenter, ausdrücklich wiederherstellbarer Vorzustand.
 * @property {number} revision - Flüchtige monotone Mutationsrevision; Jobresultate erhöhen sie nicht.
 * @property {?string} jobId - Flüchtiger Besitzer des exklusiven Audiojobs.
 * @property {?string} jobPhase - segmenting oder transcribing während working, sonst null.
 */

/**
 * @id LOP-DATA-0005
 * @description Ergebnisverwaltung der Textprüfung; Ergebnisse sind bei abweichender Dokumentrevision veraltet.
 * @typedef {Object} ProofState
 * @property {?number} revision - Geprüfte Revision; null vor erster Prüfung.
 * @property {Correction[]} items - Positionssortierte Vorschläge.
 * @property {string[]} selected - Ausgewählte Laufzeit-IDs; results wählt sämtliche Vorschläge aus.
 * @property {'Alle'|'Fehler'|'Stil'} filter - Ansicht, kein zusätzlicher Schutz vor Sammelübernahme.
 * @property {string} notice - Fortschritts-/Ergebnishinweis.
 */

/**
 * @id LOP-DATA-0006
 * @description Flüchtiger Aufnahmezustand; weder Gerät noch Aufnahmefortschritt werden wiederhergestellt.
 * @typedef {Object} SessionState
 * @property {'idle'|'requesting'|'recording'|'paused'|'processing'|'stopped'|'error'} status - Aufnahmelebenszyklus.
 * @property {number} elapsed - Vergangene Aufnahmezeit ohne Pausen in Sekunden.
 * @property {number} level - Visualisierter Pegel von 0 bis 100, kein kalibrierter dB-Wert.
 * @property {string} error - Angezeigter Fehler oder leer.
 * @property {string} inputDevice - Browser-Gerätekennung; leer für Systemstandard.
 */

/**
 * @id LOP-DATA-0007
 * @description Gesamter Redux-Zustand; nicht vollständig als JSON persistieren.
 * @typedef {Object} RootState
 * @property {DocumentState} document - Gemeinsames Dokument.
 * @property {AudioState} audio - Audio-Metadaten.
 * @property {ProofState} proof - Prüfresultate.
 * @property {SessionState} session - Aufnahmezustand.
 * @property {Array<{id:string,time:string,level:string,source:string,message:string}>} logs - Neueste zuerst, maximal 140; keine vollständigen Diktate.
 */

/**
 * @id LOP-DATA-0008
 * @description Persistiertes JSON unter lopsta-v002-session; getrennt vom Audio-Blob und ohne gemeinsame Transaktion.
 * @typedef {Object} StoredSession
 * @property {2} version - Unveränderte Schema-Version.
 * @property {{id:?string,name:string,duration:number,size:number,mime:string,segments:Segment[],selectedId:?string,segmentation?:SegmentationState,segmentBackup?:?SegmentBackup}} audio - Teilmenge des Audiozustands.
 * @property {{text:string,revision:number,source:string}} document - Teilmenge des Dokumentzustands.
 * @property {string} savedAt - ISO-Zeitpunkt der Metadatenspeicherung.
 */

/**
 * @id LOP-DATA-0009
 * @description Wörterbuchvertrag des nspell-Adapters; mehrere Alternativen oder unbekanntes Wort ohne Alternative.
 * @typedef {Object} Dictionary
 * @property {function(string):boolean} correct - Erkennt akzeptierte Schreibweise.
 * @property {function(string):string[]} suggest - Geordnete Alternativen, eventuell leer.
 */

/**
 * @id LOP-DATA-0010
 * @description Modellinput mit Zuordnung normalisierter Abstände auf ursprüngliche UTF-16-Positionen.
 * @typedef {Object} PunctuationChunk
 * @property {string} input - Wörter durch jeweils ein Leerzeichen verbunden.
 * @property {Array<{text:string,start:number,end:number,relativeStart:number,relativeEnd:number}>} words - Original- und Modellpositionen pro Wort.
 */

/**
 * @id LOP-DATA-0011
 * @description Teilfehlertolerantes Ergebnis; Zähler vor Konsolidierung können größer als items.length sein.
 * @typedef {Object} InspectionReport
 * @property {Correction[]} items - Wortfundstellen einschließlich unbekannter Wörter oder konsolidierte Interpunktionsvorschläge.
 * @property {string[]} warnings - Fehler einzelner Engines; andere Ergebnisse bleiben nutzbar.
 * @property {number} spellingCount - Wörterbuchvorschläge vor Konfliktauflösung.
 * @property {number} punctuationCount - KI-Vorschläge vor Konfliktauflösung.
 */

/**
 * @id LOP-DATA-0012
 * @description UI-Zugriff auf vom Provider besessene Audioressourcen; keine Persistenzgarantie durch Existenz einer URL.
 * @typedef {Object} AudioController
 * @property {string} url - Object URL oder leer.
 * @property {?Blob} blob - Originalaudio.
 * @property {?AudioBuffer} audioBuffer - Vollständig dekodierte Aufnahme im Speicher.
 * @property {boolean} playing - Lokaler Wiedergabestatus.
 * @property {number} playhead - Abspielposition in Sekunden.
 * @property {Array<{id:string,label:string}>} micDevices - Zuletzt enumerierte Eingabegeräte.
 * @property {function():Promise<void>} scanMics - Geräteliste aktualisieren.
 * @property {function():Promise<void>} startRecording - Mikrofon anfordern und Aufnahme starten.
 * @property {function():void} pauseRecording - Aufnahme pausieren.
 * @property {function():void} resumeRecording - Aufnahme fortsetzen.
 * @property {function():void} stopRecording - Asynchrones Speichern über onstop auslösen.
 * @property {function(File):Promise<void>} importAudio - Datei dekodieren und ersetzen.
 * @property {function(number,?number):Promise<void>} play - Zeitbereich abspielen.
 * @property {function():void} pause - Wiedergabe pausieren.
 * @property {function(number):void} seek - Abspielcursor setzen.
 * @property {function((string|string[]),Object=):Promise<void>} transcribe - Zuerst vollständig vorbereiten, dann alle oder gewählte Segmente erkennen; zweite Option nur nach ausdrücklicher Bestätigung.
 * @property {function():void} restoreSegmentBackup - Gesicherte Segmentliste nach Bestätigung wiederherstellen.
 * @property {function():void} downloadAudio - Originaldatei exportieren.
 * @property {function():Promise<boolean>} resetAudio - Ressourcen und Sitzungsaudio entfernen, false bei aktivem Job.
 */

/**
 * @id LOP-DATA-0013
 * @description Additiver Schema-2-Vorbereitungsstand. Fehlende oder unbekannte Werte bedeuten legacy; ready mit leerer Liste darf keine neue Segmentierung auslösen.
 * @typedef {Object} SegmentationState
 * @property {'pending'|'ready'|'legacy'} state - Neue Aufnahme, bewusst vorbereitete Liste oder Altbestand.
 * @property {1} version - Algorithmus-/Vertragsversion, unabhängig von der gespeicherten Sitzungs-Version 2.
 * @property {20} min - Beginn des relativen Suchfensters in Sekunden.
 * @property {25} target - Ziellänge und Rückfall in Sekunden.
 * @property {29} max - Harte Höchstdauer in Sekunden.
 */

/**
 * @id LOP-DATA-0014
 * @description Originaldefinitionen vor ausdrücklich bestätigter Altbestandskonvertierung. Wird vor Listenersetzung synchron gespeichert und bei Wiederherstellung erhalten.
 * @typedef {Object} SegmentBackup
 * @property {string} audioId - Zugehöriger unveränderter Original-Blob.
 * @property {string} savedAt - ISO-Zeitpunkt der Sicherung.
 * @property {Segment[]} segments - Vollständige vorherige Liste mit ursprünglichen IDs, Titeln und Texten.
 * @property {?string} selectedId - Vorherige Auswahl.
 * @property {SegmentationState} segmentation - Vorheriger Vorbereitungsstand.
 */

/**
 * @id LOP-DATA-0015
 * @description Injizierbare Audiojob-Abhängigkeiten für produktive Verarbeitung und synthetische Tests; keine Testschalter in der Benutzeroberfläche.
 * @typedef {Object} AudioJobOptions
 * @property {function():boolean} [isCurrent] - Buffer-/Lebensdauerprüfung, standardmäßig true.
 * @property {function(AudioBuffer,Object):Promise<Segment[]>} [analyze] - Standard ist segmentAudio; liefert nur vollständig geprüfte Listen.
 * @property {function(AudioBuffer,number,number,Function):Promise<string>} [recognize] - Standard ist transcribeRange; genau ein Bereich je Aufruf.
 * @property {function(RootState):void} [persist] - Synchrone Persistenz, Standard persistSession; muss bei Fehler werfen.
 * @property {{audioId:string,revision:number,segmentIds:string|string[]}} [confirmed] - Ausdrücklich bestätigte Altbestandskonvertierung mit unverändertem Zustand.
 */
