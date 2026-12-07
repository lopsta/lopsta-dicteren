/**
 * @id LOP-MOD-0006
 * @description Besitzer sämtlicher Audioressourcen: MediaRecorder, Stream, Pegelmesser, Audioelement, Object URL und dekodierter Buffer. Redux enthält nur Metadaten. Effekte stellen Audio wieder her, verbinden Wiedergabeereignisse und räumen beim Unmount auf.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { audioActions, logActions, sessionActions } from '../state/store.js';
import { deleteBlob, getBlob, saveBlob, downloadBlob, persistSession } from '../services/storage.js';
import { runAudioJob } from '../services/audioJob.js';
import {Button,Dialog,DialogActions,DialogContent,DialogTitle,Typography} from '@mui/material';
import { formatTime, normalizeSegmentBackup } from '../lib/segments.js';
const AudioCtx=createContext(null);

/**
 * @id LOP-FN-0024
 * @description Wählt den ersten unterstützten Aufnahme-MIME-Typ in WebM/Opus-, WebM-, Ogg/Opus-, MP4-Reihenfolge; sonst leer für Browserstandard.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {string} Ergebnis gemäß beschriebenem Vertrag.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const supportedMime=()=> ['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/mp4'].find(t=>window.MediaRecorder?.isTypeSupported?.(t))||'';

/**
 * @id LOP-FN-0025
 * @description Liest den Audio-Controller aus React-Kontext und wirft außerhalb eines AudioProvider.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {AudioController} Ergebnis gemäß beschriebenem Vertrag.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
  * @throws {Error} Aufruf außerhalb AudioProvider.
 */
export function useAudio(){const ctx=useContext(AudioCtx);if(!ctx)throw new Error('AudioProvider fehlt.');return ctx;}

/**
 * @id LOP-CMP-0002
 * @description Besitzt Aufnahme, Wiedergabe, dekodiertes Audio und asynchrone Transkription. Redux speichert nur Metadaten. Unmount räumt Stream, Pegelmesser, Timer, URL und Audioereignisse auf; laufende Modelle/Restore-Promises sind nicht abbrechbar.
 * @precondition Innerhalb der in main.jsx eingerichteten Provider rendern; Props entsprechen dem dokumentierten Vertrag.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {{children:import("react").ReactNode}} props - Untergeordnete Oberfläche.
 * @returns {import("react").ReactElement} Ergebnis gemäß beschriebenem Vertrag.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
export function AudioProvider({children}){
  const dispatch=useDispatch();const store=useStore();
  const audioId=useSelector(s=>s.audio.id);
  const [url,setUrl]=useState('');const [blob,setBlob]=useState(null);const [audioBuffer,setBuffer]=useState(null);const [playing,setPlaying]=useState(false);const [playhead,setPlayhead]=useState(0);const [micDevices,setMicDevices]=useState([]);
  const media=useRef(null),stream=useRef(null),recorder=useRef(null),meterCtx=useRef(null),meterFrame=useRef(null),chunks=useRef([]),timer=useRef(null),recordStart=useRef(0),pausedSeconds=useRef(0),pausedAt=useRef(0),playEnd=useRef(null),objectUrl=useRef(''),bufferRef=useRef(null),resourceEpoch=useRef(0),bufferOwner=useRef(null),live=useRef(true);
  const [legacyRequest,setLegacyRequest]=useState(null);
  
/**
 * @id LOP-FN-0026
 * @description Fügt strukturierte Diagnosemeldung ein; keine vollständigen Diktatinhalte übergeben.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {string} message - Sachliche Meldung ohne Diktatpassagen.
 * @param {string} [level=info] - info, warning oder error.
 * @param {string} [source=audio] - Ursprungsbereich.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const log=useCallback((message,level='info',source='audio')=>dispatch(logActions.push({message,level,source})),[dispatch]);
  
/**
 * @id LOP-FN-0027
 * @description Stoppt Animationsframe, schließt Pegel-AudioContext ohne Fehlerweitergabe und setzt Redux-Pegel auf null Prozent.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const cleanupMeter=useCallback(()=>{if(meterFrame.current)cancelAnimationFrame(meterFrame.current);meterFrame.current=null;if(meterCtx.current)meterCtx.current.close().catch(()=>{});meterCtx.current=null;dispatch(sessionActions.setLevel(0));},[dispatch]);
  
/**
 * @id LOP-FN-0028
 * @description Stoppt sämtliche Mikrofontracks, verwirft Streamreferenz und räumt Pegelmesser auf.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const endStream=useCallback(()=>{stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;cleanupMeter();},[cleanupMeter]);
  
/**
 * @id LOP-FN-0029
 * @description Dekodiert/speichert Original vor Ressourcenwechsel; Epoch und Audio-ID verwerfen überholte Ergebnisse. Neue Metadaten starten pending. Altes Audio bleibt bei Fehler sichtbar; überholter neuer Blob wird entfernt.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {Blob} file - Nichtleere dekodierbare Audiodatei.
 * @param {string} id - Neuer IndexedDB-Schlüssel.
 * @param {string} [name=Aufnahme] - Anzeigename.
 * @returns {Promise<boolean>} true bei Erfolg, false bei ungültig gewordenem oder gesperrtem Auftrag.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
  * @throws {Error} Fehlende/ungültige Audiodaten oder Speicherfehler; Promise wird abgelehnt.
 */
const loadBlob=useCallback(async(file,id,name='Aufnahme')=>{
    if(!file)throw new Error('Keine Audiodatei gefunden.');
    const ticket=++resourceEpoch.current,previousId=store.getState().audio.id;
    // Decode and inspect before replacing the visible previous recording.
    const bytes=await file.arrayBuffer();const ctx=new (window.AudioContext||window.webkitAudioContext)();
    let decoded;try{decoded=await ctx.decodeAudioData(bytes.slice(0));}finally{await ctx.close();}
    if(!decoded.duration||!Number.isFinite(decoded.duration))throw new Error('Datei enthält keine auswertbare Audiospur.');
    if(!live.current||ticket!==resourceEpoch.current||store.getState().audio.id!==previousId)return false;
    await saveBlob(id,file);
    if(!live.current||ticket!==resourceEpoch.current||store.getState().audio.id!==previousId){await deleteBlob(id).catch(()=>{});return false;}
    media.current?.pause();const nextUrl=URL.createObjectURL(file);
    if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);
    objectUrl.current=nextUrl;setUrl(nextUrl);setBlob(file);setBuffer(decoded);bufferRef.current=decoded;bufferOwner.current=id;
    setPlayhead(0);setPlaying(false);
    dispatch(audioActions.load({id,name,duration:decoded.duration,size:file.size,mime:file.type}));
    log(`Tonspur geladen (${formatTime(decoded.duration)}).`);return true;
  },[dispatch,log,store]);
  
/**
 * @id LOP-FN-0030
 * @description Restauriert Blob ohne Neusegmentierung; prüft Epoch, Lebensdauer und Audio-ID nach asynchronem Laden/Dekodieren. URLs werden erst für gültige Ergebnisse erzeugt. Fehlender Blob bleibt als Diagnose sichtbar.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {string|null} id - Zu restaurierender Blob-Schlüssel.
 * @returns {Promise<void>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const restoreAudio=useCallback(async(id)=>{
    if(!id)return;const ticket=++resourceEpoch.current;
    try{const file=await getBlob(id);
      if(!live.current||ticket!==resourceEpoch.current||store.getState().audio.id!==id)return;
      if(!file){log('Gespeicherte Tonspur fehlt.','warning');return;}
      const ctx=new (window.AudioContext||window.webkitAudioContext)();let decoded;
      try{decoded=await ctx.decodeAudioData(await file.arrayBuffer());}finally{await ctx.close();}
      if(!live.current||ticket!==resourceEpoch.current||store.getState().audio.id!==id)return;
      const nextUrl=URL.createObjectURL(file);
      if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current=nextUrl;
      setUrl(nextUrl);setBlob(file);setBuffer(decoded);bufferRef.current=decoded;bufferOwner.current=id;
      dispatch(audioActions.setDecodedDuration({audioId:id,duration:decoded.duration}));log('Lokale Audioaufnahme wiederhergestellt.');
    }catch(e){if(live.current&&ticket===resourceEpoch.current&&store.getState().audio.id===id)log(`Wiederherstellung fehlgeschlagen: ${e.message}`,'error');}
  },[log,dispatch,store]);
  useEffect(()=>{if(audioId&&bufferOwner.current!==audioId)restoreAudio(audioId);},[audioId,restoreAudio]);
  useEffect(()=>{const element=new Audio();media.current=element;
/**
 * @id LOP-FN-0031
 * @description Übernimmt Audioelement-Zeit in Cursor und pausiert bei erreichtem Segmentende mit 0,04 s Toleranz. timeupdate ist browsergetaktet, daher keine samplegenaue Segmentgrenze.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const update=()=>{
    const time=element.currentTime;setPlayhead(time);
    if(playEnd.current!==null&&time>=playEnd.current-0.04){element.pause();playEnd.current=null;setPlaying(false);}
  };
/**
 * @id LOP-FN-0032
 * @description Setzt Wiedergabestatus und Segment-Endmarke nach natürlichem Wiedergabeende zurück.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const ended=()=>{setPlaying(false);playEnd.current=null;};
  element.addEventListener('timeupdate',update);element.addEventListener('ended',ended);
  return()=>{element.pause();element.removeEventListener('timeupdate',update);element.removeEventListener('ended',ended);};
  },[]);
  useEffect(()=>{if(media.current&&url){media.current.pause();media.current.src=url;media.current.load();setPlaying(false);}},[url]);
  useEffect(()=>{live.current=true;return()=>{live.current=false;resourceEpoch.current++;if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);if(timer.current)clearInterval(timer.current);endStream();};},[endStream]);
  
/**
 * @id LOP-FN-0033
 * @description Enumeriert Audioeingänge, ersetzt lokale Geräteliste und verwendet Ersatznamen ohne Gerätefreigabe. Fehler ergeben leere Liste.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {Promise<void>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const scanMics=useCallback(async()=>{try{const d=await navigator.mediaDevices?.enumerateDevices?.();setMicDevices((d||[]).filter(x=>x.kind==='audioinput').map((x,i)=>({id:x.deviceId,label:x.label||`Mikrofon ${i+1}`})));}catch{setMicDevices([]);}},[]);
  useEffect(()=>{scanMics();},[scanMics]);
  
/**
 * @id LOP-FN-0034
 * @description Erzeugt AudioContext und Analyser mit 256 Samples; berechnet etwa alle 100 ms einen begrenzten relativen Pegel. Fehler sind optional und unterbrechen Aufnahme nicht.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {MediaStream} mic - Aktiver Mikrofonstream, bleibt beim Provider.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const startMeter=useCallback((mic)=>{try{const ac=new AudioContext();meterCtx.current=ac;const analyser=ac.createAnalyser();analyser.fftSize=256;ac.createMediaStreamSource(mic).connect(analyser);const data=new Uint8Array(256);let last=0;
/**
 * @id LOP-FN-0035
 * @description Berechnet RMS aus Byte-Zeitdaten, skaliert auf 0..100 und plant nächsten Animationsframe. cleanupMeter beendet die Schleife.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {number} t - requestAnimationFrame-Zeitstempel in Millisekunden.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const update=(t)=>{analyser.getByteTimeDomainData(data);if(t-last>100){let sum=0;for(const x of data)sum+=((x-128)/128)**2;dispatch(sessionActions.setLevel(Math.min(100,Math.round(Math.sqrt(sum/256)*320))));last=t;}meterFrame.current=requestAnimationFrame(update);};meterFrame.current=requestAnimationFrame(update);}catch{ /* optional */}},[dispatch]);
  
/**
 * @id LOP-FN-0036
 * @description Löscht Aufnahmeintervall und Referenz; wiederholter Aufruf ist wirkungslos.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const stopTimer=()=>{if(timer.current){clearInterval(timer.current);timer.current=null;}};
  
/**
 * @id LOP-FN-0037
 * @description Prüft Browserfähigkeiten und vorhandenes Audio, fordert Mikrofon an und startet MediaRecorder mit 1-s-Teildaten. Erfasst Pausen separat. Fehler setzen Meldung/Status; fertige Aufnahme wird erst im onstop-Handler gespeichert.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {Promise<void>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const startRecording=async()=>{
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){dispatch(sessionActions.setError('Dieser Browser unterstützt keine Audioaufnahme.'));return;}
    if(store.getState().audio.id){dispatch(sessionActions.setError('Für eine neue Aufnahme zuerst „Neue Sitzung“ wählen. Alternativ eine Audiodatei importieren.'));return;}
    dispatch(sessionActions.setError(''));dispatch(sessionActions.setStatus('requesting'));
    try{
      const device=store.getState().session.inputDevice;
      const mic=await navigator.mediaDevices.getUserMedia({audio:device?{deviceId:{exact:device},echoCancellation:true,noiseSuppression:true}: {echoCancellation:true,noiseSuppression:true}});
      stream.current=mic;await scanMics();startMeter(mic);chunks.current=[];
      const mime=supportedMime();const r=new MediaRecorder(mic,mime?{mimeType:mime}:undefined);recorder.current=r;
      
/**
 * @id LOP-FN-0038
 * @description Sammelt ausschließlich nichtleere Recorder-Blobs für die spätere vollständige Aufnahme.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {BlobEvent} e - MediaRecorder-Datenereignis.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
r.ondataavailable=(e)=>{if(e.data?.size)chunks.current.push(e.data);};
      
/**
 * @id LOP-FN-0039
 * @description Meldet Aufzeichnungsfehler im Aufnahmezustand; beendet Stream/Recorder hier nicht ausdrücklich.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
r.onerror=()=>dispatch(sessionActions.setError('Aufzeichnungsfehler.'));
      
/**
 * @id LOP-FN-0040
 * @description Stoppt Timer/Stream, baut Original-Blob, dekodiert und speichert ihn. Erfolg setzt stopped; Fehler setzt error und Diagnose.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {Promise<void>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
r.onstop=async()=>{
        stopTimer();endStream();dispatch(sessionActions.setStatus('processing'));
        try{const file=new Blob(chunks.current,{type:r.mimeType||mime||'audio/webm'});if(!file.size)throw new Error('Die Aufnahme enthält keine Audiodaten.');
          const id=crypto.randomUUID();if(!await loadBlob(file,id,`Diktat ${new Date().toLocaleString('de-DE')}`))return;
          dispatch(sessionActions.setStatus('stopped'));log('Aufnahme abgeschlossen. Jetzt „Transkribieren“ auswählen.');
        }catch(e){dispatch(sessionActions.setError(e.message));dispatch(sessionActions.setStatus('error'));log(e.message,'error');}
      };
      r.start(1000);recordStart.current=Date.now();pausedSeconds.current=0;dispatch(sessionActions.setElapsed(0));dispatch(sessionActions.setStatus('recording'));
      timer.current=setInterval(()=>{const t=pausedAt.current||Date.now();dispatch(sessionActions.setElapsed(Math.max(0,Math.floor((t-recordStart.current-pausedSeconds.current)/1000))));},200);
      log('Aufnahme gestartet.');
    }catch(e){endStream();dispatch(sessionActions.setStatus('idle'));dispatch(sessionActions.setError(e.name==='NotAllowedError'?'Mikrofonzugriff verweigert. Browserberechtigung prüfen.':e.message));log(`Aufnahme nicht gestartet: ${e.message}`,'error');}
  };
  
/**
 * @id LOP-FN-0041
 * @description Pausiert nur laufenden Recorder und merkt Pausenbeginn; Mikrofonstream bleibt geöffnet.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const pauseRecording=()=>{if(recorder.current?.state==='recording'){recorder.current.pause();pausedAt.current=Date.now();dispatch(sessionActions.setStatus('paused'));}};
  
/**
 * @id LOP-FN-0042
 * @description Setzt nur pausierten Recorder fort und zieht Pausendauer von Aufnahmezeit ab.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const resumeRecording=()=>{if(recorder.current?.state==='paused'){pausedSeconds.current+=Date.now()-pausedAt.current;pausedAt.current=0;recorder.current.resume();dispatch(sessionActions.setStatus('recording'));}};
  
/**
 * @id LOP-FN-0043
 * @description Beendet laufenden/pausierten Recorder, korrigiert Pausenzeit und setzt processing. Audioverarbeitung erfolgt asynchron im onstop-Ereignis.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const stopRecording=()=>{if(['recording','paused'].includes(recorder.current?.state)){if(pausedAt.current){pausedSeconds.current+=Date.now()-pausedAt.current;pausedAt.current=0;}recorder.current.stop();stopTimer();dispatch(sessionActions.setStatus('processing'));}};
  
/**
 * @id LOP-FN-0044
 * @description Importiert über loadBlob mit processing-Sperre; löscht alten Blob erst nach Erfolg. UI bestätigt zuvor; Fehler stellt bisherigen Aufnahmestatus wieder her.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {File} file - Browserdatei; fehlender Wert ist wirkungslos.
 * @returns {Promise<void>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
  * @throws {Error} Laufender Vorgang oder Ladefehler; Promise wird abgelehnt.
 */
const importAudio=async(file)=>{if(!file)return;const state=store.getState();const status=state.session.status;if(['recording','paused','requesting','processing'].includes(status)||state.audio.transcription==='working')throw new Error('Laufenden Vorgang zunächst beenden.');const previous=state.audio.id;dispatch(sessionActions.setStatus('processing'));try{if(!await loadBlob(file,crypto.randomUUID(),file.name))return;if(previous)await deleteBlob(previous).catch(()=>{});dispatch(sessionActions.setStatus('stopped'));}catch(e){dispatch(sessionActions.setStatus(status));throw e;}};
  
/**
 * @id LOP-FN-0045
 * @description Pausiert bisherige Wiedergabe, setzt Bereich und startet Audioelement. Fehlende URL ist wirkungslos, Abspielfehler werden geloggt.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {number} [start=0] - Start in Sekunden, nach unten auf 0 begrenzt.
 * @param {number|null} [end=null] - Optionales Segmentende.
 * @returns {Promise<void>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const play=async(start=0,end=null)=>{if(!media.current||!url)return;const el=media.current;el.pause();playEnd.current=end;el.currentTime=Math.max(0,start);try{await el.play();setPlaying(true);}catch(e){log(`Wiedergabe fehlgeschlagen: ${e.message}`,'error');}};
  
/**
 * @id LOP-FN-0046
 * @description Pausiert Wiedergabe und entfernt Bereichsende; Cursor bleibt erhalten.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const pause=()=>{media.current?.pause();playEnd.current=null;setPlaying(false);};
  
/**
 * @id LOP-FN-0047
 * @description Setzt currentTime und UI-Cursor bei vorhandener URL. Aufrufer begrenzen die Position auf die Aufnahmedauer.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {number} value - Gültige Abspielposition in Sekunden.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const seek=(value)=>{if(media.current&&url){media.current.currentTime=value;setPlayhead(value);}};
  
/**
 * @id LOP-FN-0048
 * @description Delegiert exklusiven Vorbereitungs-/Transkriptionsjob mit Buffer-/Epochprüfung. Lange Altbereiche öffnen vor Verarbeitung einen Bestätigungsdialog; dessen Snapshot verhindert veraltete Zustimmung.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {string|string[]} segmentIds - Literal all oder Liste von Segment-IDs.
 * @param {{confirmed?:{audioId:string,revision:number,segmentIds:string|string[]}}} [options={}] - Bestätigte Altbestandsaufteilung.
 * @returns {Promise<void>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const transcribe=async(segmentIds,options={})=>{
    const buffer=bufferRef.current,ticket=resourceEpoch.current,id=store.getState().audio.id;
    const request=await runAudioJob(store,buffer,segmentIds,{...options,isCurrent:()=>live.current&&resourceEpoch.current===ticket&&bufferRef.current===buffer&&bufferOwner.current===id});
    if(request&&live.current&&ticket===resourceEpoch.current)setLegacyRequest(request);
  };

/**
 * @id LOP-FN-0119
 * @description Bestätigt Sicherungswiederherstellung, persistiert vor Redux-Übernahme und erhält die Sicherung. Dokumenttext bleibt unberührt.
 * @precondition Kein Audiojob; gültige Sicherung gehört zur aktuellen Aufnahme.
 * @sideEffects Bestätigungsdialog, synchrone Persistenz, Redux und Fehlermeldung.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0005
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert.
 */
const restoreSegmentBackup=()=>{
  const state=store.getState();if(state.audio.transcription==='working')return;
  const backup=normalizeSegmentBackup(state.audio.segmentBackup,state.audio.id,state.audio.duration);
  if(!backup||!window.confirm('Gesicherte Segmentliste einschließlich ihrer Texte wiederherstellen? Die aktuelle Segmentbearbeitung wird ersetzt und bleibt über Rückgängig erreichbar. Der Dokumenttext bleibt erhalten.'))return;
  if(store.getState().audio.id!==state.audio.id||store.getState().audio.revision!==state.audio.revision)return;
  try{persistSession({...state,audio:{...state.audio,segments:backup.segments,selectedId:backup.selectedId,segmentation:backup.segmentation}});dispatch(audioActions.restoreSegmentBackup({audioId:state.audio.id,revision:state.audio.revision}));}
  catch(e){dispatch(audioActions.setTranscription({status:'error',message:`Sicherung konnte nicht wiederhergestellt werden: ${e.message}`}));}
};
  
/**
 * @id LOP-FN-0049
 * @description Exportiert Original-Blob mit MIME-abgeleiteter Dateiendung; ohne Blob wirkungslos.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const downloadAudio=()=>{if(blob){const ext=blob.type.includes('webm')?'webm':blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':blob.type.includes('mpeg')?'mp3':blob.type.includes('wav')?'wav':'bin';downloadBlob(blob,`lopsta-aufnahme.${ext}`);}};
  
/**
 * @id LOP-FN-0050
 * @description Sperrt normalen Reset während Audiojobs; invalidiert Ressourcen-Epoch und räumt Original/URLs/Buffer auf. Entfernt alten Blob best effort. Liefert false bei gesperrtem Reset.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {Promise<boolean>} true bei Erfolg, false bei ungültig gewordenem oder gesperrtem Auftrag.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0001 LOP-FLOW-0002 LOP-DATA-0012
 */
const resetAudio=async()=>{if(store.getState().audio.transcription==='working')return false;resourceEpoch.current++;setLegacyRequest(null);pause();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current='';setUrl('');setBlob(null);setBuffer(null);bufferRef.current=null;bufferOwner.current=null;setPlayhead(0);const previous=store.getState().audio.id;dispatch(audioActions.reset());dispatch(sessionActions.reset());if(previous)await deleteBlob(previous).catch(()=>{});return true;};
  const ctxValue=useMemo(()=>({url,blob,audioBuffer,playing,playhead,micDevices,scanMics,startRecording,pauseRecording,resumeRecording,stopRecording,importAudio,play,pause,seek,transcribe,restoreSegmentBackup,downloadAudio,resetAudio}),[url,blob,audioBuffer,playing,playhead,micDevices,scanMics]);
  return <AudioCtx.Provider value={ctxValue}>{children}
    <Dialog open={Boolean(legacyRequest)} onClose={()=>setLegacyRequest(null)}><DialogTitle>Lange Segmente automatisch aufteilen?</DialogTitle><DialogContent><Typography variant="body2">Die gewählten Bereiche enthalten Segmente über 29 Sekunden. Nur diese langen Bereiche werden an geeigneten Pausen aufgeteilt. Ihre bisherigen Titel und Texte werden zuvor in einer wiederherstellbaren Segmentsicherung gespeichert. Ein vorhandener Sicherungsstand wird dabei ersetzt. Die neuen Teilsegmente werden anschließend einzeln transkribiert. Andere Segmente und der manuell bearbeitete Dokumenttext bleiben erhalten.</Typography><Typography variant="body2" sx={{mt:1}}>Alternativ können Sie abbrechen und die Bereiche über „Am Cursor teilen“ selbst verkleinern.</Typography></DialogContent><DialogActions><Button onClick={()=>setLegacyRequest(null)}>Abbrechen</Button><Button variant="contained" onClick={()=>{const request=legacyRequest;setLegacyRequest(null);transcribe(request.segmentIds,{confirmed:request});}}>Sichern, aufteilen und transkribieren</Button></DialogActions></Dialog>
  </AudioCtx.Provider>;
}
