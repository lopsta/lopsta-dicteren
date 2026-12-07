/**
 * @id LOP-MOD-0025
 * @description Gemeinsamer Audiojob: vollständige Segmentierung, bestätigte Altbestandskonvertierung mit Sicherung und serielle Erkennung. Modell-, Analyse- und Speicheradapter sind für synthetische Tests austauschbar.
 * @sideEffects Redux-Status/-Segmente/-Dokument sowie injizierte Persistenz und Audioverarbeitung.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0005
 * @invariant LOP-RULE-0006
 * @related LOP-FLOW-0002 LOP-DATA-0015
 */
import {audioActions,documentActions} from '../state/store.js';
import {MAX_SEGMENT_SECONDS,validateSegmentList,joinedTranscript} from '../lib/segments.js';
import {segmentAudio} from '../lib/segmentation.js';
import {transcribeRange} from './transcriber.js';
import {persistSession} from './storage.js';

/**
 * @id LOP-FN-0116
 * @description Führt exklusiv Vorbereitung vor Inferenz aus; lange Altbereiche verlangen explizite Zustimmung mit Zustandssnapshot. Sichert Originaldefinitionen vor Konvertierung dauerhaft. Wiederholungen verwenden bestehende IDs/Grenzen.
 * @precondition Buffer gehört zur aktuellen Audio-ID; Adapter erfüllen AudioJobOptions, insbesondere synchrone Persistenz.
 * @sideEffects Redux-Commits und Adapteraufrufe; manueller Dokumenttext bleibt geschützt.
 * @invariant LOP-RULE-0001
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0005
 * @invariant LOP-RULE-0006
 * @param {{getState:function():RootState,dispatch:Function}} store - Aktueller Redux-Store.
 * @param {AudioBuffer} buffer - Unveränderter Originalbuffer.
 * @param {string|string[]} segmentIds - all oder ausgewählte IDs.
 * @param {AudioJobOptions} [options={}] - Adapter und bestätigte Konvertierungsanforderung.
 * @returns {Promise<?{audioId:string,revision:number,segmentIds:string|string[]}>} Nur bei benötigter Zustimmung ein Snapshot, sonst null.
 * @lifecycle Token, Audio-ID, Bufferbesitz und Revision werden nach jedem await geprüft; Inferenz ist nicht physisch abbrechbar. Nur passender Token darf Jobstatus freigeben.
 */
export async function runAudioJob(store,buffer,segmentIds,options={}){
  const initial=store.getState();
  if(initial.audio.transcription==='working'||['requesting','recording','paused','processing'].includes(initial.session.status))return null;
  const {isCurrent=()=>true,analyze=segmentAudio,recognize=transcribeRange,persist=persistSession}=options;
  if(!buffer||!initial.audio.id||!isCurrent()){
    store.dispatch(audioActions.setTranscription({status:'error',message:'Die Tonspur ist noch nicht verfügbar.'}));return null;
  }
  const audioId=initial.audio.id;
  let revision=initial.audio.revision;
  if(options.confirmed&&(options.confirmed.audioId!==audioId||options.confirmed.revision!==revision)){
    store.dispatch(audioActions.setTranscription({status:'error',message:'Die Segmentliste wurde inzwischen geändert. Bitte erneut transkribieren.'}));return null;
  }
  let wanted=initial.audio.segments.filter(s=>segmentIds==='all'||segmentIds.includes(s.id));
  const long=wanted.filter(s=>s.end-s.start>MAX_SEGMENT_SECONDS+1e-9);
  if(long.length&&!options.confirmed)return {audioId,revision,segmentIds};
  if(initial.audio.segmentation.state!=='pending'&&!wanted.length)return null;
  const jobId=crypto.randomUUID();
  store.dispatch(audioActions.startJob({audioId,revision,jobId}));
  if(store.getState().audio.jobId!==jobId)return null;
  /**
   * @id LOP-FN-0117
   * @description Prüft Token, Audio-ID, Mutationsrevision und vom Provider kontrollierte Bufferidentität.
   * @precondition Lokaler Job besitzt den gespeicherten Snapshot.
   * @sideEffects Keine.
   * @invariant LOP-RULE-0006
   * @returns {boolean} Ob dieser Job noch Ergebnisse veröffentlichen darf.
   */
  const current=()=>{const a=store.getState().audio;return isCurrent()&&a.id===audioId&&a.jobId===jobId&&a.revision===revision;};
  /**
   * @id LOP-FN-0118
   * @description Veröffentlicht Fortschritt nur bei unverändertem Jobbesitz; keine fremden Statuswerte überschreiben.
   * @precondition Phase und Fortschritt gehören zum laufenden Job.
   * @sideEffects Redux-Statusupdate.
   * @invariant LOP-RULE-0006
   * @param {string} message - Inhaltsfreie Statusmeldung.
   * @param {number} progress - Anteil 0 bis 1.
   * @param {string} phase - segmenting oder transcribing.
   * @returns {void} Kein Rückgabewert.
   */
  const status=(message,progress,phase)=>{if(current())store.dispatch(audioActions.setTranscription({jobId,status:'working',message,progress,phase}));};
  try{
    const duration=buffer.length/buffer.sampleRate;
    validateSegmentList(initial.audio.segments,duration,true);
    if(initial.audio.segmentation.state==='pending'){
      status('Aufnahme wird segmentiert …',0,'segmenting');
      const segments=await analyze(buffer,{isCurrent:current,onProgress:p=>status('Aufnahme wird segmentiert …',p,'segmenting')});
      if(!current())return null;
      store.dispatch(audioActions.prepareSegments({audioId,jobId,revision,segments}));
      revision=store.getState().audio.revision;
      wanted=[...store.getState().audio.segments];
      persist(store.getState());
    }else if(long.length){
      status('Lange Segmente werden aufgeteilt …',0,'segmenting');
      const pieces=await analyze(buffer,{ranges:long.map(s=>({start:s.start,end:s.end})),isCurrent:current,onProgress:p=>status('Lange Segmente werden aufgeteilt …',p,'segmenting')});
      if(!current())return null;
      const longIds=new Set(long.map(s=>s.id)),wantedIds=new Set(wanted.map(s=>s.id));
      const replacement=initial.audio.segments.flatMap(s=>{
        if(!longIds.has(s.id))return [s];
        const children=pieces.filter(p=>p.start>=s.start-1e-9&&p.end<=s.end+1e-9);
        if(!children.length||Math.abs(children[0].start-s.start)>1e-9||Math.abs(children.at(-1).end-s.end)>1e-9)throw new Error('Der Altbereich wurde nicht vollständig aufgeteilt.');
        return children.map((p,i)=>{wantedIds.add(p.id);return {...p,title:`${s.title} (${i+1})`};});
      });
      validateSegmentList(replacement,duration,true);
      const backup={audioId,savedAt:new Date().toISOString(),segments:initial.audio.segments.map(s=>({...s})),selectedId:initial.audio.selectedId,segmentation:{...initial.audio.segmentation}};
      // The synchronous write must succeed before Redux can replace any old definition.
      const state=store.getState();persist({...state,audio:{...state.audio,segmentBackup:backup}});
      if(!current())return null;
      store.dispatch(audioActions.setSegmentBackup({jobId,revision,backup}));
      store.dispatch(audioActions.prepareSegments({audioId,jobId,revision,segments:replacement}));
      revision=store.getState().audio.revision;
      wanted=store.getState().audio.segments.filter(s=>wantedIds.has(s.id));
      persist(store.getState());
    }
    wanted=[...wanted].sort((a,b)=>a.start-b.start);
    validateSegmentList(wanted,duration);
    for(let i=0;i<wanted.length;i++){
      if(!current())return null;
      const s=wanted[i];status(`Segment ${i+1} von ${wanted.length} wird transkribiert …`,i/wanted.length,'transcribing');
      const text=await recognize(buffer,s.start,s.end,(message,progress)=>status(`Segment ${i+1} von ${wanted.length}: ${message}`,(i+progress)/wanted.length,'transcribing'));
      if(!current())return null;
      store.dispatch(audioActions.setSegmentTranscript({audioId,jobId,revision,id:s.id,start:s.start,end:s.end,text}));
    }
    if(!current())return null;
    const fresh=store.getState(),manual=fresh.document.source==='manual'&&Boolean(fresh.document.text.trim());
    store.dispatch(documentActions.setFromSegments(joinedTranscript(fresh.audio.segments)));
    persist(store.getState());
    store.dispatch(audioActions.setTranscription({jobId,status:'done',message:manual?'Transkribiert. Der manuell bearbeitete Dokumenttext wurde geschützt; Segmenttexte können bewusst übernommen werden.':'Transkription im Text-Tab verfügbar.',progress:1}));
  }catch(error){
    if(current())store.dispatch(audioActions.setTranscription({jobId,status:'error',message:`Audioverarbeitung fehlgeschlagen: ${error.message}`}));
  }finally{
    if(store.getState().audio.jobId===jobId)store.dispatch(audioActions.setTranscription({jobId,status:'idle',message:'Audioauftrag wurde verworfen.'}));
  }
  return null;
}
