/**
 * @id LOP-MOD-0005
 * @description Anwendungsshell, einmalige Metadatenwiederherstellung, um 650 ms verzögerte automatische Speicherung und bestätigter Sitzungswechsel. Effekte speichern nur dokument-/audioabhängige Änderungen; kein Flush beim Schließen.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
import {useEffect,useRef,useState} from 'react';
import {useDispatch,useSelector,useStore} from 'react-redux';
import {Box,Button,Chip,Dialog,DialogActions,DialogContent,DialogTitle,Divider,IconButton,Stack,Tooltip,Typography} from '@mui/material';
import GraphicEqRounded from '@mui/icons-material/GraphicEqRounded';
import DeleteSweepOutlined from '@mui/icons-material/DeleteSweepOutlined';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import {audioActions,documentActions,logActions,proofActions} from '../state/store.js';
import {persistSession,restoreSession,clearSession} from '../services/storage.js';
import {useAudio} from './AudioContext.jsx';
import RecordingPanel from '../features/RecordingPanel.jsx';
import Workspace from '../features/Workspace.jsx';

/**
 * @id LOP-CMP-0001
 * @description Rendert bestehende Shell und bestätigten Sitzungswechsel. Hydratisiert validierte Metadaten; ungültige Audioeinträge stoppen Autosave statt sie zu überschreiben. Autosave erfasst auch Vorbereitung/Sicherung/präzise Dauer, keine Jobzustände.
 * @precondition Innerhalb der in main.jsx eingerichteten Provider rendern; Props entsprechen dem dokumentierten Vertrag.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 * @returns {import("react").ReactElement} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
export default function App(){
  const dispatch=useDispatch(),store=useStore();const controller=useAudio();
  const audioId=useSelector(s=>s.audio.id),documentText=useSelector(s=>s.document.text),status=useSelector(s=>s.session.status);
  const audioSegments=useSelector(s=>s.audio.segments),documentRevision=useSelector(s=>s.document.revision);
  const transcribing=useSelector(s=>s.audio.transcription==='working');
  const segmentation=useSelector(s=>s.audio.segmentation),segmentBackup=useSelector(s=>s.audio.segmentBackup),audioDuration=useSelector(s=>s.audio.duration);
  const [confirm,setConfirm]=useState(false);const [saved,setSaved]=useState(false);const hydrated=useRef(false);
  useEffect(()=>{const s=restoreSession();if(s){dispatch(documentActions.hydrate(s.document));if(s.audio?.id){try{dispatch(audioActions.restore(s.audio));}catch{dispatch(logActions.push({source:'storage',level:'error',message:'Gespeicherte Audiometadaten sind ungültig. Die gespeicherten Daten wurden nicht automatisch ersetzt.'}));hydrated.current=false;return;}}dispatch(logActions.push({source:'session',message:'Letzte lokale Sitzung wiederhergestellt.'}));}hydrated.current=true;},[dispatch]);
  useEffect(()=>{if(!hydrated.current)return;setSaved(false);const timer=setTimeout(()=>{try{persistSession(store.getState());setSaved(true);}catch(e){dispatch(logActions.push({source:'storage',level:'warning',message:`Metadaten nicht gespeichert: ${e.message}`}));}},650);return()=>clearTimeout(timer);},[store,dispatch,audioId,documentText,audioSegments,documentRevision,segmentation,segmentBackup,audioDuration]);
  
/**
 * @id LOP-FN-0023
 * @description Setzt nach Bestätigung Audio/Dokument/Prüfung zurück und entfernt Metadaten. Aktiviert Autosave nach zuvor ungültigen Metadaten wieder. Während Audiojob durch Provider gesperrt; localStorage-Löschfehler werden weiterhin nicht abgefangen.
 * @precondition Eingaben und umgebender Zustand entsprechen der Funktionsbeschreibung; Browserfunktionen benötigen geeigneten Browserkontext.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 * @returns {Promise<void>} Asynchrones Ergebnis; Fehlerbehandlung siehe Beschreibung.
 * @lifecycle Kein allgemeines AbortSignal. Ressourcenbesitz und bestehende Grenzen sind in Beschreibung und Ablaufdokumentation festgehalten.
  * @related LOP-FLOW-0006 LOP-DATA-0008
 */
const newSession=async()=>{if(!await controller.resetAudio())return;dispatch(documentActions.reset());dispatch(proofActions.reset());clearSession();hydrated.current=true;dispatch(logActions.push({source:'session',message:'Neue Sitzung begonnen.'}));setConfirm(false);};
  return <Box sx={{height:'100dvh',width:'100%',display:'flex',flexDirection:'column',overflow:'hidden',bgcolor:'background.default',minWidth:700}}>
    <Stack direction="row" alignItems="center" sx={{height:55,minHeight:55,px:{xs:1.5,lg:2.5},bgcolor:'#fff',borderBottom:'1px solid',borderColor:'divider',gap:1.3}}>
      <Box sx={{width:30,height:30,borderRadius:1.3,bgcolor:'primary.main',display:'grid',placeItems:'center',color:'white'}}><GraphicEqRounded fontSize="small"/></Box>
      <Typography variant="subtitle1" sx={{fontSize:15,letterSpacing:'-.02em',flex:1}}>LOPSTA <Box component="span" sx={{fontWeight:450,color:'text.secondary'}}>Diktierstudio</Box></Typography>
      <Chip size="small" label={status==='recording'?'● Aufnahme':status==='paused'?'Pausiert':status==='processing'?'Verarbeite …':audioId?'Audio bereit':'Bereit'} color={status==='recording'?'error':'default'} variant="outlined" sx={{height:26}}/>
      <Tooltip title="Die Anwendung speichert Sitzungsdaten lokal im Browser. Sprachmodelle werden bei Bedarf heruntergeladen."><ShieldOutlined sx={{color:'text.disabled',fontSize:18}}/></Tooltip>
      <Typography variant="caption" color="text.secondary" sx={{display:{xs:'none',md:'block'}}}>{saved?'Lokal gespeichert':'Änderungen …'}</Typography>
      {saved&&<CheckCircleOutlineRounded sx={{color:'success.main',fontSize:17}}/>}
      <Divider orientation="vertical" flexItem sx={{my:1}}/>
      <Tooltip title="Neue Sitzung"><span><IconButton aria-label="Neue Sitzung" disabled={transcribing||status==='recording'||status==='paused'||status==='requesting'||status==='processing'} onClick={()=>setConfirm(true)}><DeleteSweepOutlined/></IconButton></span></Tooltip>
    </Stack>
    <Box component="main" sx={{flex:1,minHeight:0,display:'grid',gridTemplateColumns:{xs:'minmax(235px, 32%) minmax(0,1fr)',md:'minmax(258px, 28%) minmax(0,1fr)'},gap:1.5,p:1.5,overflow:'hidden'}}>
      <RecordingPanel onNewDictation={()=>setConfirm(true)} newDictationDisabled={transcribing||status==='recording'||status==='paused'||status==='requesting'||status==='processing'}/><Workspace/>
    </Box>
    <Dialog open={confirm} onClose={()=>setConfirm(false)}><DialogTitle>Neue Sitzung beginnen?</DialogTitle><DialogContent><Typography variant="body2">Der aktuelle Text und die auf diesem Gerät gespeicherte Tonspur dieser Sitzung werden gelöscht. Dies lässt sich nicht rückgängig machen. Exportieren Sie gegebenenfalls zuerst Ihre Daten.</Typography></DialogContent><DialogActions><Button onClick={()=>setConfirm(false)}>Abbrechen</Button><Button color="error" variant="contained" disabled={transcribing} onClick={newSession}>Sitzung löschen</Button></DialogActions></Dialog>
  </Box>;
}
