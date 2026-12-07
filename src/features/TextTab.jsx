/**
 * @id LOP-MOD-0012
 * @description Editor des gemeinsamen Dokuments, Undo/Redo, Clipboard und TXT-Download mit Links zu lokalen Hilfe-/Kontaktseiten in separatem Tab. Jede Eingabe wird als manuelle Änderung committed; Beispieltext ersetzt ohne Dialog.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
  * @related LOP-FLOW-0003 LOP-DATA-0003
 */
import {useState} from 'react';
import {useDispatch,useSelector} from 'react-redux';
import {Alert,Box,Button,Divider,Stack,Typography} from '@mui/material';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import RedoOutlined from '@mui/icons-material/RedoOutlined';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';
import {documentActions,logActions} from '../state/store.js';
import {downloadBlob} from '../services/storage.js';

/**
 * @id LOP-CMP-0008
 * @description Rendert gemeinsamen Texteditor und Aktionen sowie eine einzeilige Fußleiste mit Hilfe und Kontakt unmittelbar vor Beispieltext. Hilfe und Kontakt öffnen separate Tabs ohne Sitzungszugriff. onChange committed manual; Undo/Redo stammen aus Redux. Lokale Clipboard-/Exporthinweise gehen bei Tabwechsel verloren.
 * @precondition Innerhalb der in main.jsx eingerichteten Provider rendern; Props entsprechen dem dokumentierten Vertrag.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 * @returns {import("react").ReactElement} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-FLOW-0003 LOP-DATA-0003
 */
export default function TextTab(){
 const dispatch=useDispatch();const {text,revision,undo,redo,source}=useSelector(s=>s.document);
 const [notice,setNotice]=useState('');
 
/**
 * @id LOP-FN-0062
 * @description Kopiert aktuellen Dokumenttext über Clipboard API. Erfolg/Fehler erscheint als lokaler Hinweis; keine Änderung des Dokuments.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 * @returns {Promise<void>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0003 LOP-DATA-0003
 */
const copy=async()=>{try{await navigator.clipboard.writeText(text);setNotice('Text in die Zwischenablage kopiert.');}catch{setNotice('Kopieren fehlgeschlagen. Browserberechtigung prüfen.');}};
 
/**
 * @id LOP-FN-0063
 * @description Erzeugt UTF-8-text/plain-Blob und startet lopsta-diktat.txt-Download; Hinweis bestätigt Erzeugung, nicht Speichern durch Benutzer.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @related LOP-FLOW-0003 LOP-DATA-0003
 */
const exportText=()=>{downloadBlob(new Blob([text],{type:'text/plain;charset=utf-8'}),'lopsta-diktat.txt');setNotice('Textdatei wurde erzeugt.');};
 return <Box sx={{height:'100%',minHeight:0,display:'flex',flexDirection:'column'}}>
   <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{px:2,py:1,flexShrink:0,flexWrap:'wrap'}}>
     <Stack direction="row" alignItems="center" spacing={1}><Typography variant="subtitle2">Dokument</Typography><Typography variant="caption" color="text.secondary">{text.length.toLocaleString('de-DE')} Zeichen · Revision {revision}</Typography></Stack>
     <Stack direction="row" alignItems="center" spacing={0.25}>
       <Button size="small" color="inherit" startIcon={<UndoOutlined/>} disabled={!undo.length} onClick={()=>dispatch(documentActions.undo())}>Rückgängig</Button>
       <Button size="small" color="inherit" startIcon={<RedoOutlined/>} disabled={!redo.length} onClick={()=>dispatch(documentActions.redo())}>Wiederholen</Button>
       <Button size="small" variant="outlined" startIcon={<ContentCopyOutlined/>} disabled={!text} onClick={copy}>Kopieren</Button>
       <Button size="small" color="inherit" startIcon={<DownloadOutlined/>} disabled={!text} onClick={exportText}>TXT</Button>
     </Stack>
   </Stack><Divider/>
   <Box sx={{p:2,flex:1,minHeight:0,overflow:'hidden',display:'flex',flexDirection:'column'}}>
     {!text&&<Alert severity="info" sx={{mb:1,flexShrink:0}}>Diktat aufnehmen und „Transkribieren“ wählen oder direkt Text eingeben. Zum Kennenlernen können Sie einen Beispieltext laden.</Alert>}
     <Box component="textarea" aria-label="Diktattext bearbeiten" spellCheck lang="de" placeholder="Ihr diktierter Text erscheint hier. Sie können ihn jederzeit manuell bearbeiten." value={text} onChange={e=>dispatch(documentActions.setText(e.target.value))} sx={{width:'100%',height:'100%',flex:1,minHeight:0,display:'block',border:'1px solid',borderColor:'divider',borderRadius:1.2,p:2.2,outline:'none',resize:'none',overflowY:'auto',bgcolor:'white',color:'text.primary',fontSize:15,lineHeight:1.9,fontFamily:'Georgia, Cambria, serif','&:focus':{borderColor:'primary.main',boxShadow:'0 0 0 2px rgba(186,2,14,.08)'}}}/>
   </Box>
   <Divider/>
   <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{px:2,py:1,gap:1,flexShrink:0,flexWrap:'nowrap'}}>
     <Typography variant="caption" color="text.secondary" noWrap sx={{minWidth:0,flex:1}}>{notice|| (source==='manual'?'Manuelle Bearbeitung – automatische Überschreibung gesperrt.':'Ein gemeinsamer Text für alle Arbeitsbereiche.')}</Typography>
     <Stack direction="row" alignItems="center" spacing={1} sx={{flexShrink:0,whiteSpace:'nowrap'}}>
       <Stack component="nav" aria-label="Hilfe und Kontakt" direction="row" spacing={1}>
         <Button component="a" href={`${import.meta.env.BASE_URL}help/hilfe.html`} target="_blank" rel="noopener noreferrer" size="small" aria-label="Hilfe (öffnet neuen Tab)">Hilfe ↗</Button>
         <Button component="a" href={`${import.meta.env.BASE_URL}help/kontakt.html`} target="_blank" rel="noopener noreferrer" size="small" color="inherit" aria-label="Kontakt (öffnet neuen Tab)">Kontakt ↗</Button>
       </Stack>
       <Button size="small" color="inherit" startIcon={<ArticleOutlined/>} onClick={()=>{dispatch(documentActions.loadExample());dispatch(logActions.push({source:'document',message:'Beispieltext geladen.'}));setNotice('Beispieltext geladen. Im Tab „Rechtschreibung“ prüfen.');}}>Beispieltext</Button>
     </Stack>
   </Stack>
 </Box>;
}
