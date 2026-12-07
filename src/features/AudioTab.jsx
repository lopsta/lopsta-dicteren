/**
 * @id LOP-MOD-0008
 * @description Nichtdestruktive Segmentverwaltung mit bestehenden Zeilen/Editoren, pending-Hinweis und Sicherungswiederherstellung. Audiojobs sperren alle Segmentmutationen inklusive Undo.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
  * @related LOP-FLOW-0005 LOP-DATA-0001
 */
import {useEffect,useMemo,useState} from 'react';
import {useDispatch,useSelector} from 'react-redux';
import {Alert,Box,Button,Chip,Dialog,DialogActions,DialogContent,DialogTitle,Divider,IconButton,List,ListItem,Paper,Stack,TextField,Tooltip,Typography} from '@mui/material';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import PauseRounded from '@mui/icons-material/PauseRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import ContentCutRounded from '@mui/icons-material/ContentCutRounded';
import MergeOutlined from '@mui/icons-material/MergeOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import AddRounded from '@mui/icons-material/AddRounded';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import GraphicEqOutlined from '@mui/icons-material/GraphicEqOutlined';
import {audioActions,documentActions,logActions,selectJoinedTranscript} from '../state/store.js';
import {formatTime,validateBounds,MAX_SEGMENT_SECONDS} from '../lib/segments.js';
import {useAudio} from '../app/AudioContext.jsx';
import {saveSegmentPair} from '../services/storage.js';
import {buildSegmentExport} from '../lib/segmentExport.js';
import {createLopstaGuid} from '@lopsta/lopsta-guid';
import Waveform from './Waveform.jsx';

/**
 * @id LOP-FN-0051
 * @description Rundet Editor-Zahlen auf Hundertstelsekunden; leere Zeichenfolge wird 0, ungültige Eingabe NaN.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {string|number} v - Numerische Eingabe.
 * @returns {number} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-FLOW-0005 LOP-DATA-0001
 */
const num=(v)=>Math.round(Number(v)*100)/100;

/**
 * @id LOP-CMP-0003
 * @description Zeigt Original und sortierte Einträge, aktiviert Transkription auch vor Segmentbildung und bietet gesicherte Altbestandswiederherstellung. Jede fertig transkribierte Segmentzeile exportiert ein WAV/JSONL-Dateipaar. Bestehende Aktionen validieren lokale Grenzen bis 29 s und sind während Jobs gesperrt.
 * @precondition Innerhalb der in main.jsx eingerichteten Provider rendern; Props entsprechen dem dokumentierten Vertrag.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {import("react").ReactElement} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-FLOW-0005 LOP-DATA-0001
 */
export default function AudioTab(){
 const dispatch=useDispatch(),engine=useAudio();
 const {id,name,duration,segments,selectedId,undoSegments,transcription,transcriptionMessage,segmentation,segmentBackup}=useSelector(s=>s.audio);
 const {source,text}=useSelector(s=>s.document);
 const joined=useSelector(selectJoinedTranscript);
 const [editor,setEditor]=useState(null),[deleteId,setDeleteId]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[confirmSync,setConfirmSync]=useState(false),[exporting,setExporting]=useState(false);
 const selected=segments.find(s=>s.id===selectedId);const sorted=useMemo(()=>[...segments].sort((a,b)=>a.start-b.start),[segments]);
 const nextSelected=selected?sorted.find((s,i)=>i>0&&sorted[i-1].id===selected.id&&Math.abs(sorted[i-1].end-s.start)<0.03):null;
 const gaps=useMemo(()=>{const result=[];let cursor=0;for(const seg of sorted){if(seg.start-cursor>=0.2)result.push({start:cursor,end:seg.start});cursor=seg.end;}if(duration-cursor>=0.2)result.push({start:cursor,end:duration});return result;},[sorted,duration]);
 const recordingStatus=useSelector(s=>s.session.status);
 const isBusy=transcription==='working'||['requesting','recording','paused','processing'].includes(recordingStatus);
 const pending=segmentation.state==='pending';
 
/**
 * @id LOP-FN-0052
 * @description Öffnet Segmentkopie mit gerundeten Eingabewerten oder neuen Bereich bis 29 s in erster Lücke. Unverändert angezeigte Grenzen werden beim Speichern präzise erhalten.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {Segment|null} [seg=null] - Zu bearbeitendes Segment.
 * @param {boolean} [creating=false] - Neuanlage statt Bearbeitung.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-FLOW-0005 LOP-DATA-0001
 */
const openEditor=(seg=null,creating=false)=>{const start=gaps[0]?.start||0;const item=seg||{id:null,title:`Segment ${segments.length+1}`,start,end:Math.min(gaps[0]?.end||duration,start+MAX_SEGMENT_SECONDS),transcript:''};setEditor({...item,start:num(item.start),end:num(item.end),creating});setError('');};
 
/**
 * @id LOP-FN-0053
 * @description Erhält unberührte Samplegrenzen trotz gerundeter Anzeige, validiert neue Grenzen bis 29 s und bearbeitet nur das gewählte Segment. Redux übernimmt Textkorrekturen ins abgeleitete Dokument; bei manuellem Dokument erscheint ein Übernahmehinweis. Jede tatsächliche Grenzänderung leert dessen Transkript; während Job gesperrt.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-FLOW-0005 LOP-DATA-0001
 */
const saveEditor=()=>{if(!editor||isBusy)return;const previous=segments.find(x=>x.id===editor.id);const start=previous&&num(editor.start)===num(previous.start)?previous.start:num(editor.start),end=previous&&num(editor.end)===num(previous.end)?previous.end:num(editor.end);const problem=validateBounds(start,end,duration,segments,editor.creating?null:editor.id);
 if(problem){setError(problem);return;}
 try{
  if(editor.creating)dispatch(audioActions.add({start,end,title:editor.title.trim()}));
  else {const old=segments.find(x=>x.id===editor.id);const boundaryChanged=old.start!==start||old.end!==end;
    dispatch(audioActions.updateSegment({id:editor.id,updates:{start,end,title:editor.title.trim()||old.title,transcript:boundaryChanged?'':editor.transcript,transcriptStatus:boundaryChanged?'idle':editor.transcript.trim()?'done':'idle'}}));
    if(boundaryChanged)setNotice('Segmentgrenzen gespeichert. Die vorherige Segmenttranskription wurde zurückgesetzt.');
    else if(old.transcript!==editor.transcript)setNotice(source==='manual'&&text.trim()?'Segmenttext gespeichert. Der manuell bearbeitete Dokumenttext bleibt geschützt. Zum Übernehmen „Segmenttext → Dokument“ wählen.':'Segmenttext gespeichert und Gesamttext aktualisiert.');
  }
  setEditor(null);
 }catch(e){setError(e.message);}};
 
/**
 * @id LOP-FN-0054
 * @description Teilt gewähltes Segment am Cursor, pausiert Wiedergabe und zeigt Hinweis; Bibliotheksfehler werden als UI-Fehler abgefangen.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-FLOW-0005 LOP-DATA-0001
 */
const split=()=>{if(!selected)return;const pos=engine.playhead;try{dispatch(audioActions.split({id:selected.id,position:pos}));engine.pause();setNotice(`Segment bei ${formatTime(pos,true)} geteilt. Eventuelle frühere Transkription wird nicht übernommen.`);}catch(e){setError(e.message);}};
 
/**
 * @id LOP-FN-0055
 * @description Verbindet ausdrücklich gewähltes Segment mit unmittelbarem Nachbarn bis insgesamt 29 s; Bibliotheksfehler werden sichtbar.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-FLOW-0005 LOP-DATA-0001
 */
const merge=()=>{if(!selected||!nextSelected)return;try{dispatch(audioActions.merge({firstId:selected.id,secondId:nextSelected.id,start:selected.start,end:nextSelected.end}));setNotice('Segmente verbunden.');}catch(e){setError(e.message);}};
 
/**
 * @id LOP-FN-0056
 * @description Entfernt nach Bestätigung Segmentdefinition, schließt Dialog und weist auf erhaltenes Original sowie Undo hin.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-FLOW-0005 LOP-DATA-0001
 */
const remove=()=>{if(!deleteId)return;dispatch(audioActions.remove(deleteId));setDeleteId(null);setNotice('Segment aus der Liste entfernt. Originalaufnahme bleibt erhalten; „Rückgängig“ stellt es wieder her.');};
 
/**
 * @id LOP-FN-0057
 * @description Übernimmt verbundene Segmenttexte oder öffnet bei manuellem nichtleerem Dokument die ausdrückliche Ersetzungsbestätigung.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-FLOW-0005 LOP-DATA-0001
 */
const syncText=()=>{if(!joined)return;if(source==='manual'&&text.trim()){setConfirmSync(true);return;}dispatch(documentActions.setFromSegments(joined));setNotice('Segmenttexte in den Text-Tab übernommen.');};
 
/**
 * @id LOP-FN-0058
 * @description Ersetzt nach ausdrücklicher Bestätigung Dokument durch Segmenttexte und schließt Dialog. Vorheriger Dokumenttext bleibt im Undo.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-FLOW-0005 LOP-DATA-0001
 */
const forceSync=()=>{dispatch(documentActions.forceFromSegments(joined));setConfirmSync(false);setNotice('Dokumenttext durch Segmenttranskriptionen ersetzt. Undo ist möglich.');};

/**
 * @id LOP-FN-0122
 * @description Exportiert den aktuellen Segmentbereich und dessen zuletzt gespeicherten, gegebenenfalls berichtigten Text gemeinsam in einen gewählten Ordner oder bei fehlender Ordner-API als einzelnes ZIP. Fehler werden ohne Diktatinhalt angezeigt; laufende Audiojobs, Aufnahme und doppelte Exportklicks sind gesperrt.
 * @precondition Segment gehört zur aktuell sichtbaren Aufnahme und der dekodierte Buffer ist verfügbar.
 * @sideEffects Schreibt das Dateipaar in einen gewählten Browserordner oder startet einen ZIP-Download; aktualisiert den lokalen Hinweis- oder Fehlerzustand.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {Segment} segment - Segment aus der aktuellen Liste.
 * @returns {Promise<void>} Asynchroner Exportabschluss oder sichtbarer Fehler.
 * @lifecycle Der Ordner-Schreibvorgang gehört saveSegmentPair; der Exportknopf wird bis zu dessen Abschluss gesperrt. Ein abgebrochener Dialog verändert keine Dateien.
 * @related LOP-FLOW-0005 LOP-DATA-0001
 */
const exportSegment=async(segment)=>{if(isBusy||exporting||!id||!engine.audioBuffer)return;setExporting(true);try{
  const stem=createLopstaGuid();
  const files=buildSegmentExport(engine.audioBuffer,segment,stem);
  const mode=await saveSegmentPair(files);
  setError('');setNotice(mode==='folder'?'WAV und JSONL wurden gemeinsam im gewählten Ordner gespeichert.':'ZIP-Download mit WAV und JSONL wurde gestartet. ZIP vor dem Posttraining entpacken.');
}catch(e){if(e.name!=='AbortError')setError(e.message);}finally{setExporting(false);}};
 return <Box sx={{display:'flex',flexDirection:'column',height:'100%',minHeight:0}}>
  <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{px:2,py:1,flexShrink:0,gap:1,flexWrap:'wrap'}}>
    <Stack direction="row" gap={1} alignItems="center"><Typography variant="subtitle2">Tonspur</Typography><Chip size="small" label={`${segments.length} Segmente`} variant="outlined"/></Stack>
    <Stack direction="row" alignItems="center" spacing={0.5}>
      <Button size="small" color="inherit" startIcon={<UndoOutlined/>} disabled={!undoSegments.length||isBusy} onClick={()=>dispatch(audioActions.undoEdit())}>Rückgängig</Button>
      <Button size="small" color="inherit" disabled={!segmentBackup||isBusy} onClick={engine.restoreSegmentBackup}>Segmentsicherung</Button>
      <Button size="small" color="inherit" startIcon={<DownloadOutlined/>} disabled={!id} onClick={engine.downloadAudio}>Audio</Button>
    </Stack>
  </Stack><Divider/>
  <Box sx={{px:2,pt:1.5,pb:1,flexShrink:0}}>
    {id?<>
      <Waveform buffer={engine.audioBuffer} segments={segments} selectedId={selectedId} playhead={engine.playhead} duration={duration} onSeek={engine.seek} onSelect={id=>dispatch(audioActions.select(id))}/>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{mt:0.7,gap:1}}>
        <Stack direction="row" alignItems="center" spacing={0.8}>
          <Tooltip title={engine.playing?'Wiedergabe pausieren':'Tonspur ab Cursor wiedergeben'}><IconButton color="primary" onClick={()=>engine.playing?engine.pause():engine.play(engine.playhead)} aria-label={engine.playing?'Pause':'Wiedergabe'}>{engine.playing?<PauseRounded/>:<PlayArrowRounded/>}</IconButton></Tooltip>
          <Typography variant="caption" color="text.secondary" sx={{fontVariantNumeric:'tabular-nums'}}>{formatTime(engine.playhead,true)} / {formatTime(duration,true)}</Typography>
        </Stack>
        <Stack direction="row" spacing={0.5}>
          <Button size="small" variant="outlined" startIcon={<ContentCutRounded/>} disabled={!selected||isBusy} onClick={split}>Am Cursor teilen</Button>
          <Button size="small" color="inherit" startIcon={<MergeOutlined/>} title="Nur unmittelbare Nachbarn bis insgesamt 29 Sekunden verbinden" disabled={!nextSelected||isBusy||nextSelected.end-selected.start>MAX_SEGMENT_SECONDS+1e-9} onClick={merge}>Verbinden</Button>
        </Stack>
      </Stack>
    </>:<Box sx={{height:135,bgcolor:'#f8f9fa',borderRadius:1.4,display:'flex',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:0.8}}><GraphicEqOutlined sx={{fontSize:34,color:'text.disabled'}}/><Typography variant="body2" color="text.secondary">Noch keine Aufnahme vorhanden.</Typography><Typography variant="caption" color="text.secondary">Links aufnehmen oder eine Audiodatei importieren.</Typography></Box>}
  </Box>
  <Divider/>
  <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{px:2,py:1,flexShrink:0,gap:1,flexWrap:'wrap'}}>
    <Typography variant="subtitle2">Segmentliste</Typography>
    <Stack direction="row" spacing={0.7}>
      <Button size="small" variant="outlined" startIcon={<AddRounded/>} disabled={!id||pending||isBusy||gaps.length===0} onClick={()=>openEditor(null,true)}>Hinzufügen</Button>
      <Button size="small" variant="contained" startIcon={<AutoAwesomeRounded/>} disabled={!engine.audioBuffer||(!pending&&!segments.length)||isBusy} onClick={()=>engine.transcribe('all')}>{isBusy?'Wird verarbeitet':'Alle transkribieren'}</Button>
    </Stack>
  </Stack>
  <Box sx={{flex:1,overflowY:'auto',minHeight:0,bgcolor:'#f9fafb',p:1.2}}>
    {sorted.length===0&&<Alert severity="info">{pending?'Die Aufnahme wird beim Transkribieren in Segmente aufgeteilt.':'Keine Segmente. Originalaufnahme ist weiterhin vorhanden; einen Zeitbereich hinzufügen oder die Segmentänderung rückgängig machen.'}</Alert>}
    <Stack spacing={0.8}>
      {sorted.map((s,i)=><Paper key={s.id} variant="outlined" sx={{borderColor:selectedId===s.id?'primary.main':'divider',bgcolor:'#fff',overflow:'hidden'}}>
        <Stack direction="row" alignItems="center" gap={1} sx={{py:0.9,px:1.2}}>
          <Box onClick={()=>{dispatch(audioActions.select(s.id));engine.seek(s.start);}} onKeyDown={e=>{if(e.key==='Enter'){dispatch(audioActions.select(s.id));engine.seek(s.start);}}} role="button" tabIndex={0} aria-label={`${s.title} wählen`} sx={{minWidth:0,flex:1,cursor:'pointer'}}>
            <Stack direction="row" gap={1} alignItems="center"><Typography variant="body2" fontWeight={750} noWrap>{s.title||`Segment ${i+1}`}</Typography><Chip size="small" variant="outlined" color={s.transcriptStatus==='done'?'success':'default'} label={s.transcriptStatus==='done'?'Transkribiert':'Offen'} sx={{height:19,fontSize:10}}/></Stack>
            <Typography variant="caption" color="text.secondary" sx={{fontVariantNumeric:'tabular-nums'}}>{formatTime(s.start,true)} – {formatTime(s.end,true)} · {formatTime(s.end-s.start)}{s.transcript?` · ${s.transcript.slice(0,70)}`:''}</Typography>
          </Box>
          <Tooltip title="Nur dieses Segment anhören"><IconButton aria-label={`${s.title} anhören`} color="primary" onClick={()=>{dispatch(audioActions.select(s.id));engine.play(s.start,s.end);}}><PlayArrowRounded fontSize="small"/></IconButton></Tooltip>
          <Tooltip title="Segment transkribieren"><span><IconButton aria-label={`${s.title} transkribieren`} disabled={isBusy} onClick={()=>engine.transcribe([s.id])}><AutoAwesomeRounded fontSize="small"/></IconButton></span></Tooltip>
          <Tooltip title={s.end-s.start>30?'Altsegment über 30 Sekunden zuerst teilen':s.transcript?.trim()?'WAV und JSONL für Cactus gemeinsam speichern':'Erst Segmenttext eintragen oder transkribieren'}><span><IconButton aria-label={`${s.title} als WAV und JSONL exportieren`} disabled={isBusy||exporting||!engine.audioBuffer||!s.transcript?.trim()||s.end-s.start>30} onClick={()=>exportSegment(s)}><DownloadOutlined fontSize="small"/></IconButton></span></Tooltip>
          <Tooltip title="Segment bearbeiten"><span><IconButton aria-label={`${s.title} bearbeiten`} disabled={isBusy} onClick={()=>openEditor(s)}><EditOutlined fontSize="small"/></IconButton></span></Tooltip>
          <Tooltip title="Segment löschen"><span><IconButton aria-label={`${s.title} löschen`} disabled={isBusy} onClick={()=>setDeleteId(s.id)}><DeleteOutlineRounded fontSize="small"/></IconButton></span></Tooltip>
        </Stack>
      </Paper>)}
    </Stack>
  </Box>
  <Divider/>
  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{px:2,py:1,gap:1,flexShrink:0}}>
    <Typography variant="caption" color="text.secondary" noWrap title={transcriptionMessage||notice}>{transcriptionMessage||notice||'Segment auswählen und über die Symbolknöpfe bearbeiten.'}</Typography>
    <Button size="small" color="inherit" onClick={syncText} disabled={!joined||isBusy} sx={{whiteSpace:'nowrap'}}>Segmenttext → Dokument</Button>
  </Stack>
  {error&&<Alert severity="error" onClose={()=>setError('')} sx={{mx:1,mb:0.8,py:0}}>{error}</Alert>}
  <Dialog open={Boolean(editor)} onClose={()=>setEditor(null)} fullWidth maxWidth="xs"><DialogTitle>{editor?.creating?'Segment hinzufügen':'Segment bearbeiten'}</DialogTitle><DialogContent sx={{display:'flex',flexDirection:'column',gap:2,pt:'12px !important'}}>
    {editor&&<><TextField label="Segmenttitel" fullWidth size="small" value={editor.title} onChange={e=>setEditor(v=>({...v,title:e.target.value}))}/>
      <Stack direction="row" spacing={2}><TextField label="Start (Sekunden)" size="small" type="number" fullWidth inputProps={{min:0,step:0.1}} value={editor.start} onChange={e=>setEditor(v=>({...v,start:e.target.value}))}/><TextField label="Ende (Sekunden)" size="small" type="number" fullWidth inputProps={{min:0,max:duration,step:0.1}} value={editor.end} onChange={e=>setEditor(v=>({...v,end:e.target.value}))}/></Stack>
      <Typography variant="caption" color="text.secondary">Zeitbereich der Originalaufnahme: 0 bis {duration.toFixed(2)} Sekunden. Neue Segmentbereiche dürfen höchstens 29 Sekunden lang sein und sich nicht überlappen.</Typography>
      {!editor.creating&&<TextField label="Segmenttranskription" multiline minRows={3} size="small" value={editor.transcript||''} onChange={e=>setEditor(v=>({...v,transcript:e.target.value}))} helperText="Textkorrekturen aktualisieren den segmentbasierten Gesamttext. Separat bearbeiteter Dokumenttext bleibt geschützt. Bei Grenzänderungen wird das Transkript zurückgesetzt."/>}
      {error&&<Alert severity="error">{error}</Alert>}
    </>}
  </DialogContent><DialogActions><Button onClick={()=>setEditor(null)}>Abbrechen</Button><Button variant="contained" disabled={isBusy} onClick={saveEditor}>Speichern</Button></DialogActions></Dialog>
  <Dialog open={Boolean(deleteId)} onClose={()=>setDeleteId(null)}><DialogTitle>Segment aus der Liste löschen?</DialogTitle><DialogContent><Typography variant="body2">Die Originalaufnahme bleibt erhalten. Die Segmentlöschung kann über „Rückgängig“ widerrufen werden.</Typography></DialogContent><DialogActions><Button onClick={()=>setDeleteId(null)}>Abbrechen</Button><Button color="error" variant="contained" disabled={isBusy} onClick={remove}>Segment löschen</Button></DialogActions></Dialog>
  <Dialog open={confirmSync} onClose={()=>setConfirmSync(false)}><DialogTitle>Dokumenttext ersetzen?</DialogTitle><DialogContent><Typography variant="body2">Der Dokumenttext wurde manuell geändert. Eine automatische Übernahme ist deshalb gesperrt. Möchten Sie den Text ausdrücklich durch die Segmenttranskriptionen ersetzen? „Rückgängig“ im Text-Tab stellt den vorherigen Text wieder her.</Typography></DialogContent><DialogActions><Button onClick={()=>setConfirmSync(false)}>Abbrechen</Button><Button variant="contained" onClick={forceSync}>Bewusst ersetzen</Button></DialogActions></Dialog>
 </Box>;
}
