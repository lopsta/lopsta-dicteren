/**
 * @id LOP-MOD-0024
 * @description Lokale, kooperative Energieanalyse mit 20–29-s-Pausensuche, Ziel 25 s und samplegenauen Zeitreferenzen. Keine Modelle oder Audiodateikopien.
 * @sideEffects Gibt zwischen Arbeitsschritten den Eventloop frei und meldet Fortschritt; verändert Originaldaten nicht.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @related LOP-DOC-0018 LOP-DATA-0001
 */
import {makeSegment,validateSegmentList,SEGMENTATION_SETTINGS} from './segments.js';

export const PAUSE_ANALYSIS=Object.freeze({frameSeconds:0.02,pauseSeconds:0.3,minTailSeconds:0.2,noiseRatio:3,voiceRatio:0.25,maxThreshold:0.02,silentThreshold:0.00001});

/**
 * @id LOP-FN-0110
 * @description Berechnet RMS je 20-ms-Fenster, verwendet den höchsten Kanalpegel und prüft endliche Samples. Gibt spätestens nach 256 Fenstern den Eventloop frei.
 * @precondition Gültiger dekodierter AudioBuffer, der während Analyse nicht verändert wird.
 * @sideEffects Fortschrittscallback und kurzlebige Timer; nur kompakte Energiehüllkurve zusätzlich im Speicher.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {AudioBuffer} buffer - Originalbuffer.
 * @param {function(number):void} onProgress - Anteil 0 bis 1.
 * @param {function():boolean} isCurrent - Prüft Jobbesitz.
 * @returns {Promise<{energy:Float32Array,frameSize:number}>} Hüllkurve und Fensterbreite in Samples.
 * @throws {Error} Ungültiges Audio oder invalidierter Job.
 * @lifecycle Lokale Arrays enden mit dem Job; keine persistierten Audiosamples.
 */
export async function analyzeEnergy(buffer,onProgress,isCurrent){
  if(!buffer||!Number.isInteger(buffer.length)||buffer.length<1||!Number.isFinite(buffer.sampleRate)||buffer.sampleRate<=0||!Number.isInteger(buffer.numberOfChannels)||buffer.numberOfChannels<1)throw new Error('Keine auswertbare Tonspur vorhanden.');
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  if(channels.some(c=>c.length!==buffer.length))throw new Error('Ungültige Audiokanäle.');
  const frameSize=Math.max(1,Math.round(buffer.sampleRate*PAUSE_ANALYSIS.frameSeconds));
  const energy=new Float32Array(Math.ceil(buffer.length/frameSize));
  for(let f=0;f<energy.length;f++){
    if(f%256===0){
      if(!isCurrent())throw new Error('Audioauftrag wurde verworfen.');
      onProgress(f/energy.length);
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    const from=f*frameSize,to=Math.min(buffer.length,from+frameSize);
    let peak=0;
    for(const channel of channels){
      let sum=0;
      for(let i=from;i<to;i++){const v=channel[i];if(!Number.isFinite(v))throw new Error('Die Tonspur enthält ungültige Audiodaten.');sum+=v*v;}
      peak=Math.max(peak,Math.sqrt(sum/(to-from)));
    }
    energy[f]=peak;
  }
  if(!isCurrent())throw new Error('Audioauftrag wurde verworfen.');
  onProgress(1);return {energy,frameSize};
}

/**
 * @id LOP-FN-0111
 * @description Wählt einen echten Pausenmittelpunkt relativ zum aktuellen Start: Nähe zu 25 s, dann längere Pause, dann früherer Schnitt. Lokale adaptive Schwelle verlangt mindestens Faktor vier Pegelkontrast; fehlende Kandidaten ergeben 25 s.
 * @precondition Energiehüllkurve des gesamten Originals; betrachteter Rest länger als 29 s.
 * @sideEffects Keine.
 * @invariant LOP-RULE-0002
 * @param {{energy:Float32Array,frameSize:number}} analysis - Gesamte Hüllkurve.
 * @param {number} start - Aktueller Start in Samples.
 * @param {number} end - Ende des aufzuteilenden Bereichs in Samples.
 * @param {number} sampleRate - Samples pro Sekunde.
 * @param {number} length - Gesamte Samplezahl des Originals.
 * @returns {number} Schnittpunkt ohne Kleinstrest; Pausenmitte samplegenau, Rückfall relativ zum gegebenen Start.
 */
export function chooseSegmentEnd(analysis,start,end,sampleRate,length){
  const {energy,frameSize}=analysis;
  const earliest=start+Math.ceil(20*sampleRate),latest=start+Math.floor(29*sampleRate),target=start+Math.round(25*sampleRate);
  const local=Array.from(energy.subarray(Math.floor(start/frameSize),Math.min(energy.length,Math.ceil(latest/frameSize)))).sort((a,b)=>a-b);
  const noise=local[Math.min(10,Math.floor(local.length*0.01))]||0,voice=local[Math.floor(local.length*0.8)]||0;
  const threshold=voice<PAUSE_ANALYSIS.silentThreshold?PAUSE_ANALYSIS.silentThreshold:voice>=noise*4?Math.min(PAUSE_ANALYSIS.maxThreshold,voice*PAUSE_ANALYSIS.voiceRatio,Math.max(noise*PAUSE_ANALYSIS.noiseRatio,0.000001)):-1;
  let best=null;
  for(let f=Math.max(0,Math.floor(earliest/frameSize)-1);f<energy.length&&f*frameSize<=latest;f++){
    if(energy[f]>threshold)continue;
    let left=f,right=f+1;
    while(left>0&&energy[left-1]<=threshold)left--;
    while(right<energy.length&&energy[right]<=threshold)right++;
    const from=left*frameSize,to=Math.min(length,right*frameSize),mid=Math.round((from+to)/2);
    const span=to-from;
    if(span>=Math.ceil(PAUSE_ANALYSIS.pauseSeconds*sampleRate)&&mid>=earliest&&mid<=latest&&end-mid>=Math.ceil(PAUSE_ANALYSIS.minTailSeconds*sampleRate)){
      const distance=Math.abs(mid-target);
      if(!best||distance<best.distance||(distance===best.distance&&(span>best.span||(span===best.span&&mid<best.mid))))best={mid,span,distance};
    }
    f=right-1;
  }
  return best?.mid??target;
}

/**
 * @id LOP-FN-0112
 * @description Analysiert das Original einmal und zerlegt vollständige Aufnahme oder angegebene Altbereiche. Erhält äußere Altgrenzen ohne Rundung, auch zwischen Samples. Berechnet erst alle Grenzen und liefert geprüfte Definitionen; Original und Redux bleiben unberührt.
 * @precondition Gültiger Originalbuffer; Bereiche sind endlich, disjunkt und innerhalb der Aufnahme.
 * @sideEffects Kooperative Timer und Fortschrittscallback, neue Laufzeit-UUIDs.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {AudioBuffer} buffer - Originalaudio.
 * @param {{ranges?:Array<{start:number,end:number}>,onProgress?:function(number):void,isCurrent?:function():boolean}} [options={}] - Optionale Ausschnitte, Fortschritt und Jobprüfung.
 * @returns {Promise<Segment[]>} Vollständig geprüfte neue Segmente.
 * @throws {Error} Bereich/Buffer ungültig oder Job verworfen.
 * @lifecycle Hüllkurve wird nur während dieses Aufrufs gehalten; kein Modelldownload.
 */
export async function segmentAudio(buffer,options={}){
  const {onProgress=()=>{},isCurrent=()=>true}=options;
  const analysis=await analyzeEnergy(buffer,p=>onProgress(p*0.85),isCurrent);
  const rate=buffer.sampleRate,duration=buffer.length/rate;
  const ranges=[...(options.ranges||[{start:0,end:duration}])].sort((a,b)=>a.start-b.start);
  const definitions=ranges.map((r,i)=>({...makeSegment(r.start,r.end,i+1)}));
  validateSegmentList(definitions,duration,true);
  const result=[];
  for(let i=0;i<ranges.length;i++){
    const range=ranges[i],first=range.start*rate,end=range.end*rate;
    if(first<0||end>buffer.length||end<=first)throw new Error('Ungültiger Audiobereich.');
    let cursor=first;
    while(cursor<end){
      if(!isCurrent())throw new Error('Audioauftrag wurde verworfen.');
      const next=end-cursor<=Math.floor(SEGMENTATION_SETTINGS.max*rate)?end:chooseSegmentEnd(analysis,cursor,end,rate,buffer.length);
      result.push(makeSegment(cursor===first?range.start:cursor/rate,next===end?range.end:next/rate,result.length+1));cursor=next;
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    onProgress(0.85+0.15*(i+1)/ranges.length);
  }
  validateSegmentList(result,duration);
  if(!isCurrent())throw new Error('Audioauftrag wurde verworfen.');
  return result;
}
