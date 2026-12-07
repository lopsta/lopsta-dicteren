/**
 * @id LOP-MOD-0021
 * @description Lazy geladene nspell- und KI-Interpunktionsengines. Manuell gewählte Einzelprüfung; Fehler werden zu Warnungen, Interpunktion ergänzt Formatregeln.
 * @sideEffects Lädt bei Bedarf Modell-/Wörterbuchressourcen, hält Promise-Cache und meldet Fortschritt; kein Dokument-Commit.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
  * @related LOP-FLOW-0004 LOP-DATA-0011
 */
/**
 * Engines aus whistle-diktierstudio:
 * - deutsches Hunspell-Wörterbuch + nspell
 * - Transformers.js token-classification, Horizon-Labs/punctuation-restoration-small
 * Modelle und Wörterbuch werden nach Bedarf geladen; kein externer Text-API-Aufruf.
 * Punctuation-Modelldownload erfolgt über Hugging Face, Inferenz im Browser.
 */
import {
  spellingSuggestions,punctuationChunks,punctuationSuggestionsFromPredictions,
  formattingSuggestions,consolidateSuggestions
} from '../lib/whistleProofreading.js';

let dictionaryPromise=null;
let punctuationPromise=null;


/**
 * @id LOP-FN-0101
 * @description Lädt nspell und AFF/DIC-Dateien parallel, prüft HTTP-Status und nichtleeren Inhalt. Teilt Promise; setzt sie nach Fehler zurück.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Lädt bei Bedarf Modell-/Wörterbuchressourcen, hält Promise-Cache und meldet Fortschritt; kein Dokument-Commit.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @returns {Promise<Dictionary>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0004 LOP-DATA-0011
  * @throws {Error} Dateien fehlen/leer, HTTP-Fehler oder nspell-Initialisierung scheitert.
 */
async function loadDictionary(){
  if(!dictionaryPromise) dictionaryPromise=(async()=>{
    const [{default:nspell},affResponse,dicResponse]=await Promise.all([
      import('nspell'),
      fetch(`${import.meta.env.BASE_URL}dictionaries/de/index.aff`),
      fetch(`${import.meta.env.BASE_URL}dictionaries/de/index.dic`)
    ]);
    if(!affResponse.ok||!dicResponse.ok){
      throw new Error('Hunspell-Wörterbuch fehlt. Nach npm install bitte npm run prepare:dictionary ausführen.');
    }
    const [aff,dic]=await Promise.all([affResponse.text(),dicResponse.text()]);
    if(!aff.trim()||!dic.trim())throw new Error('Hunspell-Wörterbuch enthält leere Dateien.');
    return nspell(aff,dic);
  })().catch(e=>{dictionaryPromise=null;throw e;});
  return dictionaryPromise;
}


/**
 * @id LOP-FN-0102
 * @description Lädt Horizon-Labs/punctuation-restoration-small als token-classification, WASM q8. Teilt Promise, setzt Fehlercache zurück; Fortschritt gehört erstem Aufrufer.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Lädt bei Bedarf Modell-/Wörterbuchressourcen, hält Promise-Cache und meldet Fortschritt; kein Dokument-Commit.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {function(string):void} onProgress - Optional verwendeter Statuscallback.
 * @returns {Promise<Function>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0004 LOP-DATA-0011
  * @throws {Error} Modellinitialisierung scheitert; Cache wird zurückgesetzt.
 */
async function loadPunctuationModel(onProgress){
  if(!punctuationPromise) punctuationPromise=(async()=>{
    const {pipeline}=await import('@huggingface/transformers');
    // Gleiche Engine, Modell-ID und Quantisierung wie whistle-diktierstudio.
    return pipeline('token-classification','Horizon-Labs/punctuation-restoration-small',{
      device:'wasm',dtype:'q8',
      progress_callback:p=>{
        if(p?.status==='done')onProgress?.('Interpunktionsmodell: Modelldatei geladen.');
      }
    });
  })().catch(e=>{punctuationPromise=null;throw e;});
  return punctuationPromise;
}

/**
 * @returns {Promise<{items:Array, warnings:string[], spellingCount:number, punctuationCount:number}>}
 * Das Dokument wird hier niemals verändert. Fehler in einem Modell verhindern
 * nicht das Ergebnis des anderen; die Teilprüfung wird sichtbar gemeldet.
 */

/**
 * @id LOP-FN-0103
 * @description Führt ausschließlich die gewählte Wörterbuch- oder Interpunktionsprüfung aus. Nur Interpunktion ergänzt Formatregeln; Wörterbuch behält unbekannte Wörter ohne Vorschlag. Revisionsgültigkeit prüft der Aufrufer.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Lädt bei Bedarf Modell-/Wörterbuchressourcen, hält Promise-Cache und meldet Fortschritt; kein Dokument-Commit.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {string} text - Snapshot des zu prüfenden Dokuments.
 * @param {number} revision - Revision des Snapshots.
 * @param {{mode?:'spelling'|'punctuation',onProgress?:function(string):void}} [options={}] - Standard ist Rechtschreibung; optionale Fortschrittsmeldungen, kein AbortSignal.
 * @returns {Promise<InspectionReport>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0004 LOP-DATA-0011
 */
export async function inspectText(text,revision,{mode='spelling',onProgress}={}){
  const warnings=[];
  const groups=[];
  let spellingCount=0,punctuationCount=0;
  if(!text?.trim())return {items:[],warnings,spellingCount,punctuationCount};
  if(!['spelling','punctuation'].includes(mode))throw new Error('Unbekannter Prüfschritt.');
  if(mode==='spelling'){
  onProgress?.('Lade deutsches Wörterbuch …');
  try{
    const dictionary=await loadDictionary();
    const spelling=spellingSuggestions(text,revision,dictionary);
    spellingCount=spelling.length;
    groups.push(spelling);
  }catch(e){warnings.push(`Rechtschreibprüfung nicht verfügbar: ${e.message}`);}
  return {items:groups.flat(),warnings,spellingCount,punctuationCount};
  }
  onProgress?.('Lade KI-Interpunktionsmodell (einmalig ca. 270 MB) …');
  try{
    const model=await loadPunctuationModel(onProgress);
    const chunks=punctuationChunks(text,65);
    const proposed=[];
    for(let i=0;i<chunks.length;i++){
      onProgress?.(`Interpunktion: Abschnitt ${i+1} von ${chunks.length} …`);
      const output=await model(chunks[i].input,{ignore_labels:[]});
      proposed.push(...punctuationSuggestionsFromPredictions(chunks[i],output,revision));
    }
    punctuationCount=proposed.length;
    groups.push(proposed);
  }catch(e){warnings.push(`KI-Interpunktion nicht verfügbar: ${e.message}`);}
  // Formatregeln der v002 ergänzen eindeutige Zeichenabstandsfehler.
  groups.push(formattingSuggestions(text,revision));
  return {items:consolidateSuggestions(groups),warnings,spellingCount,punctuationCount};
}
