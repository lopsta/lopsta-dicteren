/**
 * @id LOP-MOD-0010
 * @description Editierbare Arbeitsfassung mit getrennten manuellen Prüfungen und expliziter Dokumentübernahme. Workspace erhält den Tab bei Ansichtswechseln.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
  * @related LOP-FLOW-0004 LOP-DATA-0002
 */
import {useEffect,useRef,useState} from 'react';
import {useDispatch,useSelector,useStore} from 'react-redux';
import {Alert,Box,Button,Divider,Paper,Stack,Typography} from '@mui/material';
import {applyCorrections} from '../lib/proofreading.js';
import {rebasePendingCorrections} from '../lib/whistleProofreading.js';
import {inspectText} from '../services/whistleProofreader.js';
import {documentActions} from '../state/store.js';

/**
 * @id LOP-CMP-0005
 * @description Rendert die nicht interaktive Markierungsebene hinter dem Textfeld; Löschstellen erhalten einen sichtbaren Rand.
 * @precondition Aktueller Arbeitsentwurf innerhalb des Redux-Providers.
 * @sideEffects Lokaler Entwurfszustand und Fokus; nur commit schreibt in Redux.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {{text:string,items:Correction[]}} props - Arbeitsfassung und sortierte Markierungen.
 * @returns {import("react").ReactElement} Ergebnis gemäß Beschreibung.
 */
function Highlight({text,items}){
 const parts=[];let offset=0;
 for(const item of items){
   if(item.start<offset||item.end>text.length)continue;
   parts.push(text.slice(offset,item.start));
   parts.push(<mark key={item.id} data-start={item.start} style={{color:'transparent',background:item.type==='Interpunktion'?'#c8ecd8':'#ffe3dc',borderLeft:item.start===item.end?'2px solid #19724e':undefined}}>{text.slice(item.start,item.end)}</mark>);
   offset=item.end;
 }
 parts.push(text.slice(offset)+'\n');return <>{parts}</>;
}

/**
 * @id LOP-CMP-0006
 * @description Besitzt flüchtigen Entwurf, Fundstellen und Prüfjob. Dokumentänderung lädt neue Basis; Tabwechsel erhält Entwurf. Manuelle Eingabe verwirft Fundstellen.
 * @precondition Aktueller Arbeitsentwurf innerhalb des Redux-Providers.
 * @sideEffects Lokaler Entwurfszustand und Fokus; nur commit schreibt in Redux.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @returns {import("react").ReactElement} Ergebnis gemäß Beschreibung.
 */
export default function ProofreadingTab(){
 const dispatch=useDispatch(),store=useStore();const documentState=useSelector(s=>s.document);const {text,revision}=documentState;
 const [draft,setDraft]=useState(text),[items,setItems]=useState([]),[marks,setMarks]=useState([]);
 const [notice,setNotice]=useState(''),[error,setError]=useState(''),[checking,setChecking]=useState(false);
 const base=useRef({text,revision,document:documentState}),draftRef=useRef(text),version=useRef(0),busy=useRef(false),alive=useRef(true);
 const editor=useRef(null),overlay=useRef(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;version.current++;};},[]);
 useEffect(()=>{
   if(base.current.document===documentState)return;
   base.current={text,revision,document:documentState};draftRef.current=text;version.current++;
   setDraft(text);setItems([]);setMarks([]);setError('');setNotice('Dokument geändert: Die Arbeitsfassung wurde auf den aktuellen Text gesetzt.');
 },[documentState,text,revision]);
/**
 * @id LOP-FN-0107
 * @description Aktualisiert freien Text synchron im Snapshot; entfernt veraltete Fundstellen und invalidiert laufende Prüfung.
 * @precondition Aktueller Arbeitsentwurf innerhalb des Redux-Providers.
 * @sideEffects Lokaler Entwurfszustand und Fokus; nur commit schreibt in Redux.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {string} value - Neuer Textfeldinhalt.
 * @returns {void} Ergebnis gemäß Beschreibung.
 */
 const edit=(value)=>{draftRef.current=value;version.current++;setDraft(value);setItems([]);setMarks([]);setNotice('Text bearbeitet. Bei Bedarf erneut prüfen.');};
/**
 * @id LOP-FN-0108
 * @description Verwirft alle lokalen Änderungen und lädt den aktuellen Ursprungstext; laufende Ergebnisse werden ungültig.
 * @precondition Aktueller Arbeitsentwurf innerhalb des Redux-Providers.
 * @sideEffects Lokaler Entwurfszustand und Fokus; nur commit schreibt in Redux.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @returns {void} Ergebnis gemäß Beschreibung.
 */
 const reset=()=>{edit(base.current.text);setError('');setNotice('Ursprungstext wiederhergestellt.');};
/**
 * @id LOP-FN-0061
 * @description Fokussiert die genaue Wortfundstelle im Textfeld und scrollt zur entsprechenden Markierung.
 * @precondition Aktueller Arbeitsentwurf innerhalb des Redux-Providers.
 * @sideEffects Lokaler Entwurfszustand und Fokus; nur commit schreibt in Redux.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {Correction} item - Aktuelle Wortfundstelle.
 * @returns {void} Ergebnis gemäß Beschreibung.
 */
 const onToggle=(item)=>{
   const field=editor.current;if(!field)return;
   field.focus();field.setSelectionRange(item.start,item.end);
   const mark=overlay.current?.querySelector('[data-start="'+item.start+'"]');
   if(mark){field.scrollTop=Math.max(0,mark.offsetTop-field.clientHeight/2);overlay.current.scrollTop=field.scrollTop;}
 };
/**
 * @id LOP-FN-0060
 * @description Validiert Wortersetzung im Entwurf; verschiebt übrige Fundstellen, entfernt alte Interpunktionsmarkierungen.
 * @precondition Aktueller Arbeitsentwurf innerhalb des Redux-Providers.
 * @sideEffects Lokaler Entwurfszustand und Fokus; nur commit schreibt in Redux.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {Correction[]} subset - Explizit angeklickte Wortkorrektur.
 * @returns {void} Ergebnis gemäß Beschreibung.
 */
 const apply=(subset)=>{try{
   const updated=applyCorrections(draftRef.current,version.current,subset);
   version.current++;draftRef.current=updated;setDraft(updated);
   setItems(rebasePendingCorrections(items,subset,version.current));setMarks([]);setError('');
 }catch(e){setError(e.message);}};
/**
 * @id LOP-FN-0059
 * @description Startet ausschließlich die gewählte Engine manuell. Rechtschreibung liefert Fundstellen; Interpunktion ersetzt validierte Stellen im Entwurf und markiert Änderungen.
 * @precondition Aktueller Arbeitsentwurf innerhalb des Redux-Providers.
 * @sideEffects Lokaler Entwurfszustand und Fokus; nur commit schreibt in Redux.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {"spelling"|"punctuation"} mode - Gewählter Prüfschritt.
 * @returns {Promise<void>} Ergebnis gemäß Beschreibung.
 * @lifecycle Ein Job pro montiertem Tab; Token und Dokumentrevision verwerfen veraltete Ergebnisse. Modelllauf nicht abbrechbar.
 */
 const run=async(mode)=>{
   if(busy.current||!draftRef.current.trim())return;
   busy.current=true;setChecking(true);setError('');
   const checkedText=draftRef.current,checkedVersion=version.current,origin={...base.current};
   try{
     const report=await inspectText(checkedText,checkedVersion,{mode,onProgress:message=>{if(alive.current&&version.current===checkedVersion)setNotice(message);}});
     const current=store.getState().document;
     if(!alive.current)return;
     if(version.current!==checkedVersion||current!==origin.document||current.revision!==origin.revision||current.text!==origin.text){setNotice('Text inzwischen geändert. Bitte erneut prüfen.');return;}
     if(mode==='spelling')setItems(report.items);
     else{
       const updated=applyCorrections(checkedText,checkedVersion,report.items);
       let shift=0;
       const changed=report.items.map(item=>{const start=item.start+shift;shift+=item.replacement.length-item.original.length;return {...item,start,end:start+item.replacement.length};});
       version.current++;draftRef.current=updated;setDraft(updated);setMarks([...rebasePendingCorrections(marks,report.items,version.current),...changed].sort((a,b)=>a.start-b.start));
       setItems(rebasePendingCorrections(items,report.items,version.current));
     }
     setNotice((mode==='spelling'?report.items.length+' unbekannte oder fehlerhafte Wörter.':report.items.length+' Interpunktionsänderungen in der Arbeitsfassung.')+' '+report.warnings.join(' '));
   }catch(e){if(alive.current)setError('Prüfung fehlgeschlagen: '+e.message);}
   finally{busy.current=false;if(alive.current)setChecking(false);}
 };
/**
 * @id LOP-FN-0109
 * @description Übernimmt die komplette Arbeitsfassung nach Revisions-/Originalprüfung als manuellen Commit mit bestehendem Dokument-Undo.
 * @precondition Aktueller Arbeitsentwurf innerhalb des Redux-Providers.
 * @sideEffects Lokaler Entwurfszustand und Fokus; nur commit schreibt in Redux.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @returns {void} Ergebnis gemäß Beschreibung.
 */
 const commit=()=>{
   const current=store.getState().document;
   if(current!==base.current.document||current.revision!==base.current.revision||current.text!==base.current.text){setError('Ursprungstext geändert. Übernahme verworfen.');return;}
   const updated=applyCorrections(current.text,current.revision,[{revision:current.revision,start:0,end:current.text.length,original:current.text,replacement:draftRef.current}]);
   dispatch(documentActions.applyCorrections(updated));setNotice('Änderungen in den Text übernommen.');
 };
 const highlights=[...marks,...items].sort((a,b)=>a.start-b.start||a.end-b.end);
 const textStyle={margin:0,padding:'16px',boxSizing:'border-box',whiteSpace:'pre-wrap',overflowWrap:'anywhere',font:'16px/2 Georgia, Cambria, serif',letterSpacing:'normal',border:0,width:'100%',height:'100%'};
 return <Box sx={{height:'100%',minHeight:0,display:'flex',flexDirection:'column'}}>
   <Stack direction="row" gap={1} sx={{p:1.5,flexWrap:'wrap'}}>
     <Button variant="outlined" disabled={checking||!draft.trim()} onClick={()=>run('spelling')}>Rechtschreibung prüfen</Button>
     <Button variant="outlined" disabled={checking||!draft.trim()} onClick={()=>run('punctuation')}>Interpunktion prüfen</Button>
     <Button disabled={draft===text&&!items.length&&!marks.length} onClick={reset}>Ursprungstext wiederherstellen</Button>
   </Stack><Divider/>
   <Box sx={{flex:1,minHeight:0,display:'grid',gridTemplateColumns:'minmax(0,1.55fr) minmax(250px,1fr)'}}>
     <Box sx={{minHeight:0,minWidth:0,display:'flex',flexDirection:'column',borderRight:'1px solid',borderColor:'divider'}}>
       <Typography sx={{px:2,py:1}} variant="caption">Arbeitsfassung – direkt bearbeiten. Rot: Wortfundstellen. Grün: Interpunktionsänderungen.</Typography>
       <Box sx={{position:'relative',flex:1,minHeight:0,bgcolor:'white'}}>
         <div ref={overlay} aria-hidden="true" style={{...textStyle,position:'absolute',inset:0,overflowY:'scroll',scrollbarColor:'transparent transparent',color:'transparent',pointerEvents:'none'}}><Highlight text={draft} items={highlights}/></div>
         <textarea ref={editor} aria-label="Arbeitsfassung bearbeiten" spellCheck={false} value={draft} onChange={e=>edit(e.target.value)} onScroll={e=>{if(overlay.current){overlay.current.scrollTop=e.target.scrollTop;overlay.current.scrollLeft=e.target.scrollLeft;}}} style={{...textStyle,position:'relative',display:'block',resize:'none',background:'transparent',color:'#222',overflowY:'scroll'}}/>
       </Box>
     </Box>
     <Box sx={{minHeight:0,overflowY:'auto',p:1.5,bgcolor:'#fbfbfc'}}>
       <Typography variant="subtitle2" sx={{mb:1}}>Fehler & Vorschläge ({items.length})</Typography>
       {!items.length&&<Typography variant="body2" color="text.secondary">Keine Wortfundstellen. Starten Sie die Rechtschreibprüfung bei Bedarf erneut.</Typography>}
       <Stack spacing={1}>{items.map(item=><Paper key={item.id} variant="outlined" sx={{p:1}}>
         <Button onClick={()=>onToggle(item)} sx={{textTransform:'none',overflowWrap:'anywhere'}}>{item.original}</Button>
         <Stack direction="row" sx={{flexWrap:'wrap'}}>{(item.suggestions||[]).map(replacement=><Button key={replacement} color="success" disabled={checking} onClick={()=>apply([{...item,replacement}])} sx={{textTransform:'none'}}>→ {replacement}</Button>)}</Stack>
       </Paper>)}</Stack>
     </Box>
   </Box><Divider/>
   <Stack direction="row" sx={{p:1.5}}><Button variant="contained" disabled={checking||draft===text} onClick={commit}>Änderungen in Text übernehmen</Button></Stack>
   {(notice||error)&&<Alert severity={error?'error':'info'} sx={{mx:1.5,mb:1}}>{error||notice}</Alert>}
   <Typography variant="caption" sx={{px:2,pb:1}}>Prüfungen starten ausschließlich manuell. Änderungen vor der Übernahme prüfen; die Arbeitsfassung wird nicht dauerhaft gespeichert.</Typography>
 </Box>;
}
