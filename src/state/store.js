/**
 * @id LOP-MOD-0022
 * @description Redux-Slices für Dokument, Audio, Prüfung, Logs und Aufnahmezustand. Immer-Drafts ermöglichen Mutationssyntax; Browserobjekte und Modellinstanzen gehören nicht in Redux.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
  * @related LOP-DATA-0007
 */
import { combineReducers, configureStore, createSlice } from '@reduxjs/toolkit';
import { splitSegment, mergeSegments, makeSegment, joinedTranscript, seconds, validateBounds, validateSegmentList, normalizeSegmentation, normalizeSegmentBackup, SEGMENTATION_SETTINGS } from '../lib/segments.js';

const initialDocument={ text:'', revision:0, source:'none', undo:[], redo:[], savedAt:null };

/**
 * @id LOP-FN-0104
 * @description Überspringt identischen Text; sonst speichert vorherigen Text/Herkunft im Undo (maximal 50), leert Redo, erhöht Revision und setzt Quelle.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {DocumentState} d - Veränderbarer Immer-Draft.
 * @param {string} text - Neue Dokumentfassung.
 * @param {string} [source=manual] - Herkunft des neuen Inhalts.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
function commit(d, text, source='manual') {
  if (d.text===text) return;
  d.undo.push({text:d.text,source:d.source});
  if(d.undo.length>50) d.undo.shift();
  d.redo=[];d.text=text;d.revision++;d.source=source;
}
const documentSlice=createSlice({name:'document',initialState:initialDocument,reducers:{
  
/**
 * @id LOP-ACT-0001
 * @description Commit als manuelle Texteingabe.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {DocumentState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
setText(s,a){commit(s,a.payload,'manual');},
  
/**
 * @id LOP-ACT-0002
 * @description Commit des bereits extern validierten Korrekturergebnisses als manual; führt selbst keine Positionsprüfung aus.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {DocumentState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
  * @throws {Error} Ungültige Revision/Position/Originalstelle oder überlappende Änderungen.
 */
applyCorrections(s,a){commit(s,a.payload,'manual');},
  
/**
 * @id LOP-ACT-0003
 * @description Übernimmt nur bei Quelle none/segments oder leerem Dokument; schützt nichtleere manuelle Fassung.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {DocumentState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
setFromSegments(s,a){ if(s.source==='none' || s.source==='segments' || !s.text.trim()) commit(s,a.payload,'segments'); },
  
/**
 * @id LOP-ACT-0004
 * @description Ersetzt bewusst durch Segmenttext; erforderliche Bestätigung liegt beim UI-Aufrufer.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {DocumentState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
forceFromSegments(s,a){commit(s,a.payload,'segments');},
  
/**
 * @id LOP-ACT-0005
 * @description Ersetzt durch eingebauten Beispieltext als manual; kein Bestätigungsdialog, Undo über commit.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {DocumentState} s - Veränderbarer Immer-Draft des Slices.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
loadExample(s){commit(s,'Der Angeklagte hatt erklärt,dass er sich an den Vorfall nich erinnern könne.  Die Staatsanwaltshaft hat einen Wiederspruch protokoliert,, die Zeugin bestätigte dies','manual');},
  
/**
 * @id LOP-ACT-0006
 * @description Stellt letzten Text/Quelle wieder her, verschiebt aktuellen Stand nach Redo und erhöht Revision; leerer Stack ist wirkungslos.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {DocumentState} s - Veränderbarer Immer-Draft des Slices.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
undo(s){if(!s.undo.length)return;s.redo.push({text:s.text,source:s.source});const d=s.undo.pop();s.text=d.text;s.source=d.source;s.revision++;},
  
/**
 * @id LOP-ACT-0007
 * @description Stellt letzten Redo-Stand wieder her und erhöht Revision; leerer Stack ist wirkungslos.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {DocumentState} s - Veränderbarer Immer-Draft des Slices.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
redo(s){if(!s.redo.length)return;s.undo.push({text:s.text,source:s.source});const d=s.redo.pop();s.text=d.text;s.source=d.source;s.revision++;},
  
/**
 * @id LOP-ACT-0008
 * @description Setzt vorhandenes savedAt-Feld; aktuell nicht für Speicheranzeige verwendet.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {DocumentState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
markSaved(s,a){s.savedAt=a.payload;},
  
/**
 * @id LOP-ACT-0009
 * @description Übernimmt string-text und Revision/Herkunft aus Persistenz; setzt Undo/Redo leer. Ungültiger Text wird ignoriert.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {DocumentState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:Partial<DocumentState>}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
hydrate(s,a){const d=a.payload||{};if(typeof d.text!=='string')return;s.text=d.text;s.revision=Number.isInteger(d.revision)?d.revision:0;s.source=d.source||'manual';s.undo=[];s.redo=[];},
  
/**
 * @id LOP-ACT-0010
 * @description Ersetzt Dokument durch Initialzustand; Undo/Redo gehen verloren.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @returns {DocumentState|void} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0007
 */
reset(){return {...initialDocument};}
}});
const initialAudio={id:null,name:'',duration:0,size:0,mime:'',segments:[],selectedId:null,undoSegments:[],transcription:'idle',transcriptionMessage:'',transcriptionProgress:0,segmentation:{...SEGMENTATION_SETTINGS,state:'legacy'},segmentBackup:null,revision:0,jobId:null,jobPhase:null};

/**
 * @id LOP-FN-0105
 * @description Sichert die Segmentliste, begrenzt Undo auf 25 Einträge und erhöht die flüchtige Mutationsrevision. Keine Audioressourcen enthalten.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Audio-Draft.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
function snapshot(s){s.undoSegments.push(JSON.parse(JSON.stringify(s.segments)));if(s.undoSegments.length>25)s.undoSegments.shift();s.revision++;}
const audioSlice=createSlice({name:'audio',initialState:initialAudio,reducers:{
  
/**
 * @id LOP-ACT-0011
 * @description Übernimmt ungerundete Originaldauer und setzt neue Aufnahme auf pending mit leerer Liste; setzt Job/Historie/Sicherung zurück. Während Job gesperrt.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:{id:string,name:string,duration:number,size?:number,mime?:string}}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
load(s,a){if(s.transcription==='working')return;const d=a.payload;return {...initialAudio,id:d.id,name:d.name,duration:d.duration,size:d.size||0,mime:d.mime||'',revision:s.revision+1,segmentation:{...SEGMENTATION_SETTINGS,state:'pending'}};},
  
/**
 * @id LOP-ACT-0012
 * @description Prüft gespeicherte Liste und optionale Metadaten; fehlender Stand bleibt legacy. Ungültige Sicherung wird gemeldet; Jobs/Undo werden nicht restauriert. Während Job gesperrt.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:Partial<AudioState>}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {AudioState|void} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0007
 */
restore(s,a){
  if(s.transcription==='working')return;
  const d=a.payload;validateSegmentList(d.segments,d.duration,true);
  const backup=normalizeSegmentBackup(d.segmentBackup,d.id,d.duration);
  return {...initialAudio,id:d.id,name:d.name,duration:d.duration,size:d.size||0,mime:d.mime||'',segments:d.segments,selectedId:d.segments.some(x=>x.id===d.selectedId)?d.selectedId:d.segments[0]?.id||null,segmentation:normalizeSegmentation(d.segmentation,d.segments,d.duration),segmentBackup:backup,revision:s.revision+1,transcriptionMessage:d.segmentBackup&&!backup?'Die gespeicherte Segmentsicherung ist ungültig. Die aktive Segmentliste wurde erhalten.':''};
},
  
/**
 * @id LOP-ACT-0013
 * @description Setzt ausgewählte Laufzeit-ID ohne Existenzprüfung.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string|null}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
select(s,a){s.selectedId=a.payload;},
  
/**
 * @id LOP-ACT-0014
 * @description Ändert nur erlaubte Felder des ausgewählten Segments, validiert Grenzen bis 29 s und leert Text bei jeder Grenzänderung. Während Job gesperrt; erhöht Revision und sichert Undo.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:{id:string,updates:Partial<Segment>}}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
updateSegment(s,a){
  if(s.transcription==='working')return;const idx=s.segments.findIndex(v=>v.id===a.payload.id);if(idx<0)return;
  const old=s.segments[idx],u=a.payload.updates,start=u.start??old.start,end=u.end??old.end;
  const error=validateBounds(start,end,s.duration,s.segments,old.id);if(error)throw new Error(error);
  const changed=start!==old.start||end!==old.end;const title=u.title??old.title,transcript=changed?'':u.transcript??old.transcript;
  if(typeof title!=='string'||typeof transcript!=='string')throw new Error('Ungültiger Segmenttext.');
  snapshot(s);s.segments[idx]={...old,start,end,title,transcript,transcriptStatus:changed?'idle':transcript.trim()?'done':'idle'};s.segments.sort((a,b)=>a.start-b.start);
},
  
/**
 * @id LOP-ACT-0015
 * @description Teilt ausschließlich gewählten Bereich, sichert Undo und erhöht Revision; während Job gesperrt. Lange Altbereiche dürfen schrittweise geteilt werden.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:{id:string,position:number}}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
split(s,a){if(s.transcription==='working')return;const result=splitSegment(s.segments,a.payload.id,a.payload.position);snapshot(s);s.segments=result;s.selectedId=s.segments.find(x=>x.start===seconds(a.payload.position))?.id||s.selectedId;},
  
/**
 * @id LOP-ACT-0016
 * @description Verbindet explizit nur zwei unmittelbare Nachbarn bis 29 s, sichert Undo/Revision und aktualisiert Auswahl; während Job gesperrt.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:{firstId:string,secondId:string,start:number,end:number}}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
merge(s,a){if(s.transcription==='working')return;const result=mergeSegments(s.segments,a.payload.firstId,a.payload.secondId);snapshot(s);s.segments=result;s.selectedId=s.segments.find(x=>x.start<=a.payload.start&&x.end>=a.payload.end)?.id||s.segments[0]?.id||null;},
  
/**
 * @id LOP-ACT-0017
 * @description Entfernt nur ausgewählte Definition mit Undo/Revision, auch leere ready-Liste bleibt bewusst leer. Während Job gesperrt; Original bleibt unberührt.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
remove(s,a){if(s.transcription==='working'||!s.segments.some(x=>x.id===a.payload))return;snapshot(s);s.segments=s.segments.filter(x=>x.id!==a.payload);if(s.selectedId===a.payload)s.selectedId=s.segments[0]?.id||null;},
  
/**
 * @id LOP-ACT-0018
 * @description Validiert freien Bereich bis 29 s, sichert Undo/Revision und legt Segment an. Während Job oder vor erstmaliger Segmentierung gesperrt.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:{start:number,end:number,title?:string}}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
add(s,a){if(s.transcription==='working'||s.segmentation.state==='pending')return;const error=validateBounds(a.payload.start,a.payload.end,s.duration,s.segments);if(error)throw new Error(error);snapshot(s);const item={...makeSegment(a.payload.start,a.payload.end,s.segments.length+1),title:a.payload.title||`Segment ${s.segments.length+1}`};s.segments.push(item);s.segments.sort((a,b)=>a.start-b.start);s.selectedId=item.id;},
  
/**
 * @id LOP-ACT-0019
 * @description Stellt letzte Segmentliste samt Texten wieder her und erhöht Revision monoton. Während gesamtem Audiojob gesperrt; lange wiederhergestellte Bereiche bleiben legacy.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Immer-Draft des Slices.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
undoEdit(s){if(s.transcription==='working'||!s.undoSegments.length)return;s.segments=s.undoSegments.pop();s.revision++;s.segmentation=normalizeSegmentation({...SEGMENTATION_SETTINGS,state:'ready'},s.segments,s.duration);s.selectedId=s.segments.some(x=>x.id===s.selectedId)?s.selectedId:s.segments[0]?.id||null;},
  
/**
 * @id LOP-ACT-0020
 * @description Nimmt Ergebnis nur für aktiven Job, Audio-ID, unveränderte Revision und identische Grenzen an. Schreibt ausschließlich dessen Transkript und done; Jobresultate ändern die Geometrierevision nicht.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:{id:string,text:string,audioId:string,jobId:string,revision:number,start:number,end:number}}} a - Ergebnis samt Besitzer und Bereichssnapshot.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
setSegmentTranscript(s,a){const p=a.payload;if(s.transcription!=='working'||p.audioId!==s.id||p.jobId!==s.jobId||p.revision!==s.revision)return;const seg=s.segments.find(x=>x.id===p.id&&x.start===p.start&&x.end===p.end);if(seg){seg.transcript=p.text;seg.transcriptStatus='done';}},
  
/**
 * @id LOP-ACT-0021
 * @description Setzt Jobphase/Status nur für passenden Token; beendet Jobbesitz bei Abschluss. Unbesitzte Hinweise dürfen keinen aktiven Job überschreiben.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:{status:string,message?:string,progress?:number,jobId?:string,phase?:string}}} a - Status und optionaler Jobbesitz.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
setTranscription(s,a){const p=a.payload;if(p.jobId?p.jobId!==s.jobId:s.jobId!==null)return;s.transcription=p.status;s.transcriptionMessage=p.message||'';s.transcriptionProgress=p.progress??s.transcriptionProgress;s.jobPhase=p.phase??s.jobPhase;if(p.status!=='working'){s.jobId=null;s.jobPhase=null;}},
  
/**
 * @id LOP-ACT-0022
 * @description Setzt Audio und Jobbesitz zurück, erhöht Revision zur Invalidierung alter Ergebnisse. Normale Benutzeraufrufe sperrt der Provider während Jobs; Notfallreset bleibt möglich.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {AudioState} s - Bisheriger Audiozustand.
 * @returns {AudioState|void} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0007
 */
reset(s){return {...initialAudio,revision:s.revision+1};},
/**
 * @id LOP-ACT-0038
 * @description Startet einen exklusiven Job nur für passende Audio-ID/Revision. Bleibt bei Doppelstart unverändert.
 * @precondition Aufruf durch Audiojob-Orchestrierung.
 * @sideEffects Ändert Redux-Jobstatus.
 * @invariant LOP-RULE-0006
 * @param {AudioState} s - Audio-Draft.
 * @param {{payload:{audioId:string,revision:number,jobId:string}}} a - Besitzer-Snapshot.
 * @returns {void} Kein Rückgabewert.
 */
startJob(s,a){const p=a.payload;if(s.transcription==='working'||s.id!==p.audioId||s.revision!==p.revision)return;s.jobId=p.jobId;s.jobPhase='segmenting';s.transcription='working';s.transcriptionMessage='Aufnahme wird vorbereitet …';s.transcriptionProgress=0;},
/**
 * @id LOP-ACT-0039
 * @description Übernimmt vollständig geprüfte Liste für aktuellen Job/Revision atomar. Pending verlangt lückenlose Gesamtabdeckung. Konvertierung darf ungewählte lange Altbereiche erhalten; setzt Undo-Ausgangsstand und erhöht Revision.
 * @precondition Vollständige Analyse; erforderliche Altbestandssicherung bereits gespeichert.
 * @sideEffects Ändert Segmentliste, Auswahl, Status und Revision.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {AudioState} s - Audio-Draft.
 * @param {{payload:{audioId:string,revision:number,jobId:string,segments:Segment[]}}} a - Geprüftes Gesamtergebnis.
 * @returns {void} Kein Rückgabewert.
 */
prepareSegments(s,a){
  const p=a.payload;if(p.audioId!==s.id||p.jobId!==s.jobId||p.revision!==s.revision||s.transcription!=='working')return;
  validateSegmentList(p.segments,s.duration,s.segmentation.state!=='pending');
  const list=[...p.segments].sort((a,b)=>a.start-b.start);
  if(s.segmentation.state==='pending'&&(!list.length||list[0].start!==0||Math.abs(list.at(-1).end-s.duration)>1e-9||list.some((x,i)=>i>0&&Math.abs(list[i-1].end-x.start)>1e-9)))throw new Error('Die Segmentierung deckt die Aufnahme nicht vollständig ab.');
  s.segments=list;s.selectedId=list[0]?.id||null;s.undoSegments=[];s.revision++;s.segmentation=normalizeSegmentation({...SEGMENTATION_SETTINGS,state:'ready'},list,s.duration);
},
/**
 * @id LOP-ACT-0040
 * @description Verankert bereits dauerhaft geschriebene Sicherung im aktuellen Job, ohne die aktive Liste zu ändern.
 * @precondition Persistenz war erfolgreich; Audio-ID und Revision stimmen überein.
 * @sideEffects Ändert ausschließlich Sicherungsmetadaten.
 * @invariant LOP-RULE-0005
 * @invariant LOP-RULE-0006
 * @param {AudioState} s - Audio-Draft.
 * @param {{payload:{jobId:string,revision:number,backup:SegmentBackup}}} a - Gespeicherte Sicherung.
 * @returns {void} Kein Rückgabewert.
 */
setSegmentBackup(s,a){if(a.payload.jobId!==s.jobId||a.payload.revision!==s.revision)return;const backup=normalizeSegmentBackup(a.payload.backup,s.id,s.duration);if(!backup)throw new Error('Ungültige Segmentsicherung.');s.segmentBackup=backup;},
/**
 * @id LOP-ACT-0041
 * @description Stellt ausdrücklich bestätigte Sicherung bei unveränderter Audio-ID/Revision wieder her. Die Sicherung bleibt erhalten; Undo enthält den vorherigen aktiven Stand.
 * @precondition Wiederhergestellter Zustand wurde vorab persistiert; kein aktiver Job.
 * @sideEffects Ändert Liste, Auswahl, Revision und Vorbereitung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0005
 * @param {AudioState} s - Audio-Draft.
 * @param {{payload:{audioId:string,revision:number}}} a - Bestätigter Zustand.
 * @returns {void} Kein Rückgabewert.
 */
restoreSegmentBackup(s,a){if(s.transcription==='working'||s.id!==a.payload.audioId||s.revision!==a.payload.revision)return;const b=normalizeSegmentBackup(s.segmentBackup,s.id,s.duration);if(!b)return;snapshot(s);s.segments=b.segments;s.selectedId=b.segments.some(x=>x.id===b.selectedId)?b.selectedId:b.segments[0]?.id||null;s.segmentation=b.segmentation;s.transcription='idle';s.transcriptionMessage='Gesicherte Segmentliste wiederhergestellt.';},
/**
 * @id LOP-ACT-0042
 * @description Übernimmt echte Bufferdauer nur für die zugehörige Audio-ID; bestehende Zeitdefinitionen werden nicht umgeschrieben.
 * @precondition Buffer erfolgreich dekodiert und Ressourcenbesitz geprüft.
 * @sideEffects Ändert Dauer und Revision nur bei abweichender Dauer.
 * @invariant LOP-RULE-0006
 * @param {AudioState} s - Audio-Draft.
 * @param {{payload:{audioId:string,duration:number}}} a - Dekodierte Dauer.
 * @returns {void} Kein Rückgabewert.
 */
setDecodedDuration(s,a){if(s.id!==a.payload.audioId||s.transcription==='working')return;if(s.duration!==a.payload.duration){s.duration=a.payload.duration;s.revision++;}}
}});
const proofSlice=createSlice({name:'proof',initialState:{revision:null,items:[],selected:[],filter:'Alle',notice:''},reducers:{
  
/**
 * @id LOP-ACT-0023
 * @description Ersetzt Ergebnisse/Revision, wählt alle IDs und leert Hinweis. Bereits abgewählte verbleibende Vorschläge werden erneut ausgewählt.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {ProofState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:{revision:number,items:Correction[]}}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
results(s,a){s.revision=a.payload.revision;s.items=a.payload.items;s.selected=a.payload.items.map(x=>x.id);s.notice='';},
  
/**
 * @id LOP-ACT-0024
 * @description Schaltet eine Vorschlags-ID in selected um.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {ProofState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
toggle(s,a){s.selected=s.selected.includes(a.payload)?s.selected.filter(x=>x!==a.payload):[...s.selected,a.payload];},
  
/**
 * @id LOP-ACT-0025
 * @description Wählt alle Ergebnis-IDs unabhängig vom Ansichtsfilter.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {ProofState} s - Veränderbarer Immer-Draft des Slices.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
selectAll(s){s.selected=s.items.map(x=>x.id);},
  
/**
 * @id LOP-ACT-0026
 * @description Leert ausschließlich Auswahl.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {ProofState} s - Veränderbarer Immer-Draft des Slices.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
selectNone(s){s.selected=[];},
  
/**
 * @id LOP-ACT-0027
 * @description Setzt Ansichtsfilter; verändert Auswahl nicht.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {ProofState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
setFilter(s,a){s.filter=a.payload;},
  
/**
 * @id LOP-ACT-0028
 * @description Setzt Fortschritts-/Ergebnishinweis.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {ProofState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
setNotice(s,a){s.notice=a.payload;},
  
/**
 * @id LOP-ACT-0029
 * @description Entfernt Prüfergebnisse, Auswahl, Filter und Hinweis.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @returns {ProofState|void} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0007
 */
reset(){return {revision:null,items:[],selected:[],filter:'Alle',notice:''};}
}});
const logSlice=createSlice({name:'logs',initialState:[],reducers:{
/**
 * @id LOP-ACT-0030
 * @description Ergänzt ID, ISO-Zeit und Standardstufe info, fügt vorne ein und begrenzt auf 140. Payload kann Standardfelder überschreiben.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {Object[]} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:{message:string,source:string,level?:string}}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
push(s,a){s.unshift({id:crypto.randomUUID?.()||String(Date.now()),time:new Date().toISOString(),level:'info',...a.payload});if(s.length>140)s.pop();},
/**
 * @id LOP-ACT-0031
 * @description Entfernt alle Diagnoseeinträge.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @returns {Object[]|void} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0007
 */
clear(){return [];}}});
const sessionSlice=createSlice({name:'session',initialState:{status:'idle',elapsed:0,level:0,error:'',inputDevice:''},reducers:{
/**
 * @id LOP-ACT-0032
 * @description Setzt Aufnahmelebenszyklus; keine Übergangsvalidierung im Reducer.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {SessionState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
setStatus(s,a){s.status=a.payload;},
/**
 * @id LOP-ACT-0033
 * @description Setzt vergangene Sekunden.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {SessionState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:number}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
setElapsed(s,a){s.elapsed=a.payload;},
/**
 * @id LOP-ACT-0034
 * @description Setzt visualisierten Pegel; Aufrufer begrenzt auf 0..100.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {SessionState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:number}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
setLevel(s,a){s.level=a.payload;},
/**
 * @id LOP-ACT-0035
 * @description Setzt oder leert sichtbare Aufnahmefehlermeldung.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {SessionState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
setError(s,a){s.error=a.payload;},
/**
 * @id LOP-ACT-0036
 * @description Setzt Gerätekennung; leer wählt Systemstandard.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {SessionState} s - Veränderbarer Immer-Draft des Slices.
 * @param {{payload:string}} a - Redux-Aktion mit beschriebenem Payload.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-DATA-0007
 */
setDevice(s,a){s.inputDevice=a.payload;},
/**
 * @id LOP-ACT-0037
 * @description Setzt Aufnahmezustand samt Gerätewahl auf Initialwerte.
 * @precondition Aufruf über zugehörige Redux-Action; fachliche Validierung durch benannte Aufrufer/Bibliotheken.
 * @sideEffects Verändert ausschließlich den übergebenen Redux-Immer-Draft bzw. liefert Ersatzstate.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @returns {SessionState|void} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0007
 */
reset(){return {status:'idle',elapsed:0,level:0,error:'',inputDevice:''};}}});
export const documentActions=documentSlice.actions;
export const audioActions=audioSlice.actions;
export const proofActions=proofSlice.actions;
export const logActions=logSlice.actions;
export const sessionActions=sessionSlice.actions;
const combinedReducer=combineReducers({document:documentSlice.reducer,audio:audioSlice.reducer,proof:proofSlice.reducer,logs:logSlice.reducer,session:sessionSlice.reducer});

/**
 * @id LOP-FN-0120
 * @description Synchronisiert geänderte Segmenttexte nach Editor-Update oder Segment-Undo atomar ins abgeleitete Dokument. Nutzt bestehenden manuellen Textschutz und Dokument-Undo; reine Titeländerungen und gesperrte Aktionen erzeugen keinen Dokument-Commit.
 * @precondition Redux-Aktion; vorheriger RootState kann bei Initialisierung fehlen.
 * @sideEffects Keine externen Effekte; liefert neuen Redux-Zustand.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {RootState|undefined} state - Vorheriger Zustand.
 * @param {{type:string,payload?:Object}} action - Redux-Aktion.
 * @returns {RootState} Gemeinsam aktualisierter Audio-/Dokumentzustand.
 */
export function rootReducer(state,action){
  const next=combinedReducer(state,action);
  if(state&&(audioActions.updateSegment.match(action)||audioActions.undoEdit.match(action))&&next.audio.segments!==state.audio.segments){
    const text=joinedTranscript(next.audio.segments);
    if(text!==joinedTranscript(state.audio.segments))return {...next,document:documentSlice.reducer(next.document,documentActions.setFromSegments(text))};
  }
  return next;
}
export const store=configureStore({reducer:rootReducer});

/**
 * @id LOP-FN-0106
 * @description Leitet Gesamttext aus Segmenten im RootState ab; verändert keinen Zustand.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Keine; reine Ableitung.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0003
 * @param {RootState} s - Aktueller Redux-Zustand.
 * @returns {string} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0007
 */
export const selectJoinedTranscript=s=>joinedTranscript(s.audio.segments);
