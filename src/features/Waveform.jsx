/**
 * @id LOP-MOD-0013
 * @description Canvas-Darstellung der Originalwellenform, Segmentbereiche und Abspielposition. Maus und Pfeiltasten steuern den Cursor; ResizeObserver zeichnet bei Größenänderungen neu.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 */
import {useCallback,useEffect,useRef} from 'react';
import {Box} from '@mui/material';

/**
 * @id LOP-CMP-0009
 * @description Zeigt Audio und Segmente auf Canvas. Klick wählt Cursor/Segment; Pfeiltasten bewegen um eine Sekunde. Effekt zeichnet und verwaltet ResizeObserver; Buffer bleibt Eigentum des Providers.
 * @precondition Innerhalb der in main.jsx eingerichteten Provider rendern; Props entsprechen dem dokumentierten Vertrag.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 * @param {{buffer:?AudioBuffer,segments:Segment[],selectedId:?string,playhead:number,duration:number,onSeek:function(number):void,onSelect:function(string):void}} props - Originalbuffer, Zeit-/Auswahldaten und Cursor-/Segmentcallbacks.
 * @returns {import("react").ReactElement} Ergebnis gemäß beschriebenem Vertrag.
 */
export default function Waveform({buffer,segments,selectedId,playhead,duration,onSeek,onSelect}){
 const canvas=useRef(null),container=useRef(null);
 
/**
 * @id LOP-FN-0064
 * @description Zeichnet Samples des ersten Kanals als Peakbalken, Segmentflächen und roten Cursor. Berücksichtigt devicePixelRatio bis 2; keine Audioveränderung.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 */
const draw=useCallback(()=>{
   const c=canvas.current,el=container.current;if(!c||!el)return;
   const w=el.clientWidth,h=el.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);if(w<1||h<1)return;
   c.width=Math.floor(w*dpr);c.height=Math.floor(h*dpr);const ctx=c.getContext('2d');ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
   const center=h/2;ctx.strokeStyle='#e5e7eb';ctx.beginPath();ctx.moveTo(0,center);ctx.lineTo(w,center);ctx.stroke();
   if(buffer){const data=buffer.getChannelData(0);const stride=Math.max(1,Math.floor(data.length/Math.max(w,1)));const bars=Math.max(1,Math.floor(w/3));const step=Math.max(1,Math.floor(data.length/bars));for(let i=0;i<bars;i++){
     let peak=0;const begin=i*step;for(let j=begin;j<Math.min(data.length,begin+step);j+=Math.max(1,Math.floor(step/100))){peak=Math.max(peak,Math.abs(data[j]));}
     const bh=Math.max(2,Math.sqrt(peak)*h*0.42);ctx.fillStyle='#aeb7c3';ctx.fillRect(i*3,center-bh,2,bh*2);
   }}
   if(duration>0)for(const segment of segments){const x=segment.start/duration*w;const end=segment.end/duration*w;ctx.fillStyle=segment.id===selectedId?'rgba(186,2,14,.13)':'rgba(45,92,130,.065)';ctx.fillRect(x,0,Math.max(0,end-x),h);ctx.strokeStyle=segment.id===selectedId?'#ba020e':'#b6bdc7';ctx.strokeRect(x+0.5,0.5,Math.max(0,end-x)-1,h-1);}
   const cursor=duration>0?playhead/duration*w:0;ctx.fillStyle='#ba020e';ctx.fillRect(cursor-1,0,2,h);
 },[buffer,segments,selectedId,playhead,duration]);
 useEffect(()=>{draw();const observer=new ResizeObserver(draw);if(container.current)observer.observe(container.current);return()=>observer.disconnect();},[draw]);
 return <Box ref={container} sx={{position:'relative',height:110,width:'100%',cursor:buffer?'crosshair':'default',borderRadius:1.5,overflow:'hidden',bgcolor:'#f7f8fa'}} onClick={e=>{
   if(!buffer||!duration)return;const rect=e.currentTarget.getBoundingClientRect();const point=Math.max(0,Math.min(duration,(e.clientX-rect.left)/rect.width*duration));onSeek(point);const s=segments.find(x=>point>=x.start&&point<=x.end);if(s)onSelect(s.id);
 }} role="slider" tabIndex={buffer?0:-1} aria-label="Audio-Zeitleiste" aria-valuemin={0} aria-valuemax={Math.ceil(duration)} aria-valuenow={Math.round(playhead)} onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();onSeek(Math.max(0,Math.min(duration,playhead+(e.key==='ArrowRight'?1:-1))));}}}><canvas ref={canvas} style={{width:'100%',height:'100%',display:'block'}}/></Box>;
}
