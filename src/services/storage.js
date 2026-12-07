/**
 * @id LOP-MOD-0019
 * @description Browserpersistenz und Downloads, einschließlich gemeinsamer Ablage eines Segment-Dateipaars. localStorage-Metadaten und IndexedDB-Audio sind getrennt, nicht atomar. DB-Verbindungen werden pro Operation geschlossen.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
import {buildSegmentArchive} from '../lib/segmentExport.js';
const DATABASE='lopsta-dicteren-v002';
const VERSION=1;
const KEY='lopsta-v002-session';

/**
 * @id LOP-FN-0082
 * @description Öffnet IndexedDB Version 1 und legt im Upgrade den Store audio an. Aufrufer besitzt die Verbindung und muss sie schließen; Fehler werden als Promise-Ablehnung weitergegeben.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @returns {Promise<IDBDatabase>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Verbindungsbesitz geht an Aufrufer; dieser muss db.close() ausführen.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DATABASE,VERSION);
    
/**
 * @id LOP-FN-0083
 * @description Erzeugt audio-ObjectStore bei Datenbankupgrade, sofern noch nicht vorhanden.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Synchroner Metadatenaufruf bzw. an äußere IndexedDB-Operation gebundener Ereignishandler.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('audio'))db.createObjectStore('audio');};
    
/**
 * @id LOP-FN-0084
 * @description Löst äußere Promise mit DB-Verbindung bzw. Blob/null auf.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Synchroner Metadatenaufruf bzw. an äußere IndexedDB-Operation gebundener Ereignishandler.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
req.onsuccess=()=>resolve(req.result);
    
/**
 * @id LOP-FN-0085
 * @description Lehnt äußere Promise mit Browser-Request-/Transaktionsfehler ab.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Synchroner Metadatenaufruf bzw. an äußere IndexedDB-Operation gebundener Ereignishandler.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
req.onerror=()=>reject(req.error);
  });
}

/**
 * @id LOP-FN-0086
 * @description Schreibt Blob unter ID und wartet auf Transaktionsabschluss; schließt DB im finally. Öffnungs-/Transaktionsfehler werden weitergereicht.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @param {string} id - Blob-Schlüssel.
 * @param {Blob} blob - Originalaudio.
 * @returns {Promise<void>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Äußere async-Operation schließt DB im finally nach Request/Transaktion.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
export async function saveBlob(id,blob){const db=await openDB();try {await new Promise((resolve,reject)=>{const t=db.transaction('audio','readwrite');t.objectStore('audio').put(blob,id);t.oncomplete=resolve;
/**
 * @id LOP-FN-0087
 * @description Lehnt äußere Promise mit Browser-Request-/Transaktionsfehler ab.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Synchroner Metadatenaufruf bzw. an äußere IndexedDB-Operation gebundener Ereignishandler.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
t.onerror=()=>reject(t.error);});}finally{db.close();}}

/**
 * @id LOP-FN-0088
 * @description Liest Blob nach ID; leere ID oder fehlender Eintrag ergibt null. DB wird nach dem Request geschlossen, Fehler werden weitergereicht.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @param {string|null} id - Blob-Schlüssel.
 * @returns {Promise<Blob|null>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Äußere async-Operation schließt DB im finally nach Request/Transaktion.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
export async function getBlob(id){if(!id)return null;const db=await openDB();try{return await new Promise((resolve,reject)=>{const r=db.transaction('audio').objectStore('audio').get(id);
/**
 * @id LOP-FN-0089
 * @description Löst äußere Promise mit DB-Verbindung bzw. Blob/null auf.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Synchroner Metadatenaufruf bzw. an äußere IndexedDB-Operation gebundener Ereignishandler.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
r.onsuccess=()=>resolve(r.result||null);
/**
 * @id LOP-FN-0090
 * @description Meldet Aufzeichnungsfehler im Aufnahmezustand; beendet Stream/Recorder hier nicht ausdrücklich.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Synchroner Metadatenaufruf bzw. an äußere IndexedDB-Operation gebundener Ereignishandler.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
r.onerror=()=>reject(r.error);});}finally{db.close();}}

/**
 * @id LOP-FN-0091
 * @description Entfernt den Blob nach ID und wartet auf Transaktion; leere ID ist wirkungslos. Metadaten werden hier nicht geändert.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @param {string|null} id - Zu entfernender Blob-Schlüssel.
 * @returns {Promise<void>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Äußere async-Operation schließt DB im finally nach Request/Transaktion.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
export async function deleteBlob(id){if(!id)return;const db=await openDB();try{await new Promise((resolve,reject)=>{const t=db.transaction('audio','readwrite');t.objectStore('audio').delete(id);t.oncomplete=resolve;
/**
 * @id LOP-FN-0092
 * @description Lehnt äußere Promise mit Browser-Request-/Transaktionsfehler ab.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Synchroner Metadatenaufruf bzw. an äußere IndexedDB-Operation gebundener Ereignishandler.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
t.onerror=()=>reject(t.error);});}finally{db.close();}}

/**
 * @id LOP-FN-0093
 * @description Schreibt Audio-/Dokumentteilmenge einschließlich optionalem Vorbereitungsstand und Segmentsicherung synchron als Schema 2. Jobtoken/Revision bleiben flüchtig. Speicherfehler gehen an Aufrufer.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @param {RootState} state - Aktueller Redux-Zustand.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Synchroner Metadatenaufruf bzw. an äußere IndexedDB-Operation gebundener Ereignishandler.
  * @related LOP-FLOW-0006 LOP-DATA-0008
  * @throws {Error} localStorage-Zugriff, Quote oder JSON-Serialisierung scheitert.
 */
export function persistSession(state){
  localStorage.setItem(KEY,JSON.stringify({version:2,audio:{id:state.audio.id,name:state.audio.name,duration:state.audio.duration,size:state.audio.size,mime:state.audio.mime,segments:state.audio.segments,selectedId:state.audio.selectedId,segmentation:state.audio.segmentation,segmentBackup:state.audio.segmentBackup},document:{text:state.document.text,revision:state.document.revision,source:state.document.source},savedAt:new Date().toISOString()}));
}

/**
 * @id LOP-FN-0094
 * @description Liest JSON mit version=2; fehlende Daten, Zugriffsfehler oder ungültiges JSON ergeben null. Validiert nicht die vollständige Struktur gespeicherter Felder.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @returns {StoredSession|null} Ergebnis gemäß beschriebenem Vertrag.
 * @lifecycle Synchroner Metadatenaufruf bzw. an äußere IndexedDB-Operation gebundener Ereignishandler.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
export function restoreSession(){try{const s=JSON.parse(localStorage.getItem(KEY)||'null');return s?.version===2?s:null;}catch{return null;}}

/**
 * @id LOP-FN-0095
 * @description Entfernt ausschließlich localStorage-Metadaten. IndexedDB-Aufräumen liegt beim AudioProvider; Zugriffsfehler werden nicht abgefangen.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Synchroner Metadatenaufruf bzw. an äußere IndexedDB-Operation gebundener Ereignishandler.
  * @related LOP-FLOW-0006 LOP-DATA-0008
  * @throws {Error} localStorage-Zugriff scheitert.
 */
export function clearSession(){localStorage.removeItem(KEY);}

/**
 * @id LOP-FN-0096
 * @description Erzeugt temporären Download-Link, löst Klick aus und entfernt Link. Object URL wird nach 1200 ms widerrufen; tatsächlicher Downloadabschluss ist nicht beobachtbar.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Browser-Speicher, DB-Verbindungen bzw. Downloadressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0005
 * @param {Blob} blob - Zu exportierende Daten.
 * @param {string} filename - Vorgeschlagener Dateiname.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Link sofort entfernt, Object URL nach 1200 ms widerrufen; kein Downloadabschluss-Ereignis.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
export function downloadBlob(blob,filename){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);}

/**
 * @id LOP-FN-0124
 * @description Speichert WAV und JSONL mit einer Ordnerauswahl in denselben Zielordner. Ohne verfügbare oder erlaubte Ordnerauswahl wird ein einziges ZIP mit beiden Dateien heruntergeladen, damit Browser keinen zweiten automatischen Download blockieren. Benutzerabbruch bleibt ein Abbruch; bei Schreibfehlern werden bereits geschriebene Dateien best effort entfernt.
 * @precondition files ist ein gültiges Dateipaar aus buildSegmentExport; Aufruf erfolgt unmittelbar aus einer Benutzeraktion.
 * @sideEffects Browser-Ordnerauswahl und Dateischreiben oder ein einzelner ZIP-Download; keine Änderung der Sitzung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {{wav:Blob,jsonl:Blob,wavName:string,jsonlName:string}} files - Das zusammengehörige Dateipaar.
 * @param {{picker?:Function|null,download?:Function}} [options={}] - Optional injizierte Browseradapter für Tests.
 * @returns {Promise<'folder'|'zip'>} Gewählter Ausgabepfad nach Abschluss des Schreibens bzw. Start des ZIP-Downloads.
 * @lifecycle Schreibstreams werden geschlossen oder bei Fehler abgebrochen. Ein ZIP-Download besitzt die Object-URL-Lebensdauer von downloadBlob; dessen tatsächlicher Abschluss ist nicht beobachtbar.
 * @related LOP-FLOW-0005 LOP-DATA-0001
 */
export async function saveSegmentPair(files,{picker=globalThis.showDirectoryPicker,download=downloadBlob}={}){
  let directory;
  if(picker)try{directory=await picker.call(globalThis,{mode:'readwrite'});}
  catch(error){if(error.name==='AbortError')throw error;}
  if(!directory){
    const archive=await buildSegmentArchive(files);
    download(archive,`${files.wavName.slice(0,-4)}.zip`);
    return 'zip';
  }
  const completed=[];
  try{
    for(const [name,blob] of [[files.jsonlName,files.jsonl],[files.wavName,files.wav]]){
      const handle=await directory.getFileHandle(name,{create:true});
      let writer;
      try{writer=await handle.createWritable();await writer.write(blob);await writer.close();completed.push(name);}
      catch(error){await writer?.abort?.().catch(()=>{});try{await directory.removeEntry(name);}catch{}throw error;}
    }
  }catch(error){
    for(const name of completed)try{await directory.removeEntry(name);}catch{}
    throw error;
  }
  return 'folder';
}
