/**
 * @id LOP-MOD-0020
 * @description Lazy geladenes Whisper Tiny (multilingual, deutsch, WASM q8). Pro vorbereitetem Segment bis 29 s ein Modellaufruf, keine versteckte Blockteilung. Kein eigener Worker oder physischer Modellabbruch.
 * @sideEffects Lädt bei Bedarf Modell-/Wörterbuchressourcen, hält Promise-Cache und meldet Fortschritt; kein Dokument-Commit.
  * @related LOP-FLOW-0002 LOP-DATA-0001
 */
/** In-browser Whisper transcription. Model weights are downloaded on first use from Hugging Face. */
let modelPromise=null;
import {MAX_SEGMENT_SECONDS} from '../lib/segments.js';

/**
 * @id LOP-FN-0097
 * @description Setzt nur die gespeicherte Promise-Referenz zurück. Entlädt keine Modellinstanz und löscht keinen Browsercache.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Lädt bei Bedarf Modell-/Wörterbuchressourcen, hält Promise-Cache und meldet Fortschritt; kein Dokument-Commit.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0002 LOP-DATA-0001
 */
export function resetModelCache(){modelPromise=null;}

/**
 * @id LOP-FN-0098
 * @description Teilt eine lazy erzeugte Whisper-Promise. Initialisierungsfehler setzen Cache zurück; Fortschrittscallback gehört dem ersten Aufrufer.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Lädt bei Bedarf Modell-/Wörterbuchressourcen, hält Promise-Cache und meldet Fortschritt; kein Dokument-Commit.
 * @param {function(string,number):void} onStatus - Statusnachricht und Fortschritt 0..1.
 * @returns {Promise<Function>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0002 LOP-DATA-0001
  * @throws {Error} Modellinitialisierung scheitert; Cache wird zurückgesetzt.
 */
async function getModel(onStatus){
  if(!modelPromise){
    modelPromise=(async()=>{
      onStatus('Sprachmodell laden – beim ersten Mal größerer Download',0);
      const {pipeline}=await import('@huggingface/transformers');
      return pipeline('automatic-speech-recognition','Xenova/whisper-tiny',{
        device:'wasm',dtype:'q8',
        progress_callback:event=>{
          if(event.status==='progress'&&Number.isFinite(event.progress))onStatus(`Sprachmodell laden: ${Math.round(event.progress)} %`,0);
        }
      });
    })().catch(e=>{modelPromise=null;throw e;});
  }
  return modelPromise;
}

/**
 * @id LOP-FN-0099
 * @description Rendert einen Ausschnitt über OfflineAudioContext auf Mono/16 kHz und gibt eine Kopie der Samples zurück. Keine Änderung des Originalbuffers.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Lädt bei Bedarf Modell-/Wörterbuchressourcen, hält Promise-Cache und meldet Fortschritt; kein Dokument-Commit.
 * @param {AudioBuffer} audioBuffer - Dekodierte Originalaufnahme.
 * @param {number} start - Gültiger Beginn in Sekunden.
 * @param {number} end - Gültiges Ende nach start.
 * @returns {Promise<Float32Array>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0002 LOP-DATA-0001
 */
async function resampleRange(audioBuffer,start,end){
  const length=Math.max(1,Math.ceil((end-start)*16000));
  const ctx=new OfflineAudioContext(1,length,16000);
  const src=ctx.createBufferSource();src.buffer=audioBuffer;src.connect(ctx.destination);src.start(0,start,end-start);
  const output=await ctx.startRendering();
  return output.getChannelData(0).slice();
}

/**
 * @id LOP-FN-0100
 * @description Prüft vollständigen Bereich bis 29 s vor Modellinitialisierung, resampelt inklusive kurzer Reste und erkennt ihn in genau einem Aufruf mit language=german. Kein erneuter 25-s-Schnitt.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects Lädt bei Bedarf Modell-/Wörterbuchressourcen, hält Promise-Cache und meldet Fortschritt; kein Dokument-Commit.
 * @param {AudioBuffer} audioBuffer - Vollständig dekodierte Aufnahme.
 * @param {number} start - Beginn innerhalb Aufnahme.
 * @param {number} end - Ende größer start.
 * @param {function(string,number):void} [onStatus] - Statuscallback; standardmäßig wirkungslos.
 * @returns {Promise<string>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0002 LOP-DATA-0001
  * @throws {Error} Fehlender Buffer, ungültiger Bereich, Modell-/Resampling-/Inferenzfehler; Promise wird abgelehnt.
 */
export async function transcribeRange(audioBuffer,start,end,onStatus=()=>{}) {
  if (!audioBuffer||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>audioBuffer.length/audioBuffer.sampleRate+1e-9) throw new Error('Kein gültiger Audiobereich vorhanden.');
  if(end-start>MAX_SEGMENT_SECONDS+1e-9)throw new Error('Vor der Transkription in Segmente bis 29 Sekunden aufteilen.');
  const model=await getModel(onStatus);
  const array=await resampleRange(audioBuffer,start,end);
  onStatus('Segment wird erkannt …',0);
  const result=await model(array,{language:'german',task:'transcribe'});
  const text=Array.isArray(result)?result.map(x=>x.text||'').join(' '):result?.text||'';
  onStatus('Transkription abgeschlossen',1);
  return text.trim();
}
