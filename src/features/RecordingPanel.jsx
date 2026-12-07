/**
 * @id LOP-MOD-0011
 * @description Aufnahmesteuerung, Mikrofonauswahl, Modellstatus und Audioimport/-export. Sperren werden aus Aufnahme- und Erkennungsstatus abgeleitet; Importersetzung fragt vorab nach.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
  * @related LOP-FLOW-0001 LOP-DATA-0006
 */
import {useRef,useState} from 'react';
import {useDispatch,useSelector} from 'react-redux';
import {Alert,Box,Button,Chip,Collapse,Divider,FormControl,IconButton,InputLabel,LinearProgress,MenuItem,Paper,Select,Stack,Tooltip,Typography} from '@mui/material';
import FiberManualRecordRounded from '@mui/icons-material/FiberManualRecordRounded';
import PauseRounded from '@mui/icons-material/PauseRounded';
import StopRounded from '@mui/icons-material/StopRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import UploadFileRounded from '@mui/icons-material/UploadFileRounded';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import NoteAddOutlined from '@mui/icons-material/NoteAddOutlined';
import {sessionActions,logActions} from '../state/store.js';
import {useAudio} from '../app/AudioContext.jsx';
import {formatTime} from '../lib/segments.js';

/**
 * @id LOP-CMP-0007
 * @description Zeigt Aufnahme, Geräte, Fortschritt und Dateiaktionen. Transkribieren startet bei pending auch ohne Segmente; gemeinsamer Audiojob zeigt Segmentierungs-/Erkennungsphase und sperrt Import.
 * @precondition Innerhalb der in main.jsx eingerichteten Provider rendern; Props entsprechen dem dokumentierten Vertrag.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 * @param {{onNewDictation:function():void,newDictationDisabled?:boolean}} props - Dialogöffner und Sperre; disabled standardmäßig false.
 * @returns {import("react").ReactElement} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-FLOW-0001 LOP-DATA-0006
 */
export default function RecordingPanel({onNewDictation,newDictationDisabled=false}){
  const dispatch=useDispatch(),a=useAudio();const file=useRef(null);
  const {status,elapsed,level,error,inputDevice}=useSelector(s=>s.session);const {id,segments,transcription,transcriptionMessage,transcriptionProgress,duration,segmentation,jobPhase}=useSelector(s=>s.audio);
  const [showOptions,setShowOptions]=useState(false);
  const busy=['requesting','recording','paused','processing'].includes(status);
  return <Paper variant="outlined" sx={{height:'100%',minHeight:0,display:'flex',flexDirection:'column',overflow:'hidden',borderColor:'divider'}}>
    <Box sx={{p:2,pb:1.5,flex:'0 0 auto'}}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography variant="subtitle2">Aufnahme</Typography>
        <Tooltip title="Mikrofoneinstellungen"><IconButton aria-label="Mikrofoneinstellungen" onClick={()=>setShowOptions(v=>!v)}><SettingsOutlined fontSize="small"/></IconButton></Tooltip>
      </Stack>
      <Collapse in={showOptions} sx={{mt:showOptions?1:0}}><Stack spacing={1} sx={{pb:1}}>
        <FormControl size="small" fullWidth><InputLabel id="mic-device">Mikrofon</InputLabel><Select value={inputDevice} labelId="mic-device" label="Mikrofon" onChange={e=>dispatch(sessionActions.setDevice(e.target.value))} disabled={busy}><MenuItem value="">Systemstandard</MenuItem>{a.micDevices.map(x=><MenuItem value={x.id} key={x.id}>{x.label}</MenuItem>)}</Select></FormControl>
        <Button size="small" startIcon={<RefreshRounded/>} onClick={a.scanMics} sx={{alignSelf:'start'}}>Geräte aktualisieren</Button>
      </Stack></Collapse>
      <Stack alignItems="center" spacing={0.6} sx={{pt:1.6,pb:1.2}}>
        <Chip label={status==='recording'?'● Aufnahme läuft':status==='paused'?'Ⅱ Pausiert':status==='requesting'?'Mikrofonanfrage':status==='processing'?'Speichere Audio …':id?'Aufnahme vorhanden':'Bereit zur Aufnahme'} size="small" color={status==='recording'?'error':'default'} variant="outlined"/>
        <Typography sx={{fontSize:{xs:31,lg:38},fontWeight:700,letterSpacing:'-.05em',fontVariantNumeric:'tabular-nums'}}>{formatTime(busy?elapsed:duration||elapsed)}</Typography>
        <Typography variant="caption" color="text.secondary">{id?'Aufnahmelänge':'Aufnahmezeit'}</Typography>
      </Stack>
      <Stack direction="row" spacing={1} justifyContent="center" sx={{my:1}}>
        {(status==='idle'||status==='stopped'||status==='error')&&<Button variant="contained" startIcon={<FiberManualRecordRounded/>} onClick={a.startRecording} disabled={Boolean(id)}>Aufnehmen</Button>}
        {status==='recording'&&<Button size="small" variant="outlined" color="inherit" startIcon={<PauseRounded/>} onClick={a.pauseRecording}>Pause</Button>}
        {status==='paused'&&<Button size="small" variant="contained" startIcon={<PlayArrowRounded/>} onClick={a.resumeRecording}>Weiter</Button>}
        {(status==='recording'||status==='paused')&&<Button size="small" variant="outlined" startIcon={<StopRounded/>} onClick={a.stopRecording}>Stopp</Button>}
        {status==='requesting'&&<Button disabled>Mikrofon …</Button>}
        {status==='processing'&&<Button disabled>Speichern …</Button>}
      </Stack>
      <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Mikrofonpegel</Typography><Typography variant="caption" color="text.secondary">{status==='recording'?`${level} %`:'—'}</Typography></Stack>
      <LinearProgress variant="determinate" value={status==='recording'?level:0} sx={{mt:0.6,height:6,borderRadius:6,bgcolor:'#e9ecef'}}/>
      <Button sx={{mt:2.1,py:1.05,fontWeight:700}} fullWidth variant="outlined" color="primary" size="large" startIcon={<NoteAddOutlined/>} disabled={newDictationDisabled} onClick={onNewDictation}>Neues Diktat</Button>
    </Box>
    <Divider/>
    <Box sx={{p:2,overflowY:'auto',minHeight:0,flex:1,display:'flex',flexDirection:'column',gap:1.5}}>
      <Stack spacing={0.9}>
        <Typography variant="subtitle2">Transkription</Typography>
        <Typography variant="caption" color="text.secondary">Aufgenommene oder importierte Tonspur nachträglich transkribieren.</Typography>
        <Button variant="contained" fullWidth startIcon={<AutoAwesomeRounded/>} disabled={!id||!a.audioBuffer||(!segments.length&&segmentation.state!=='pending')||transcription==='working'||busy} onClick={()=>a.transcribe('all')}> {transcription==='working'?(jobPhase==='segmenting'?'Segmentiere …':'Transkribiere …'):'Transkribieren'}</Button>
        {transcription==='working'&&<LinearProgress variant={transcriptionProgress>0?'determinate':'indeterminate'} value={transcriptionProgress*100}/>}
        {transcriptionMessage&&<Alert sx={{fontSize:12,py:0.3}} severity={transcription==='error'?'error':transcription==='done'?'success':'info'}>{transcriptionMessage}</Alert>}
        <Typography variant="caption" color="text.secondary">Whisper läuft im Browser. Der erste Start benötigt einen Modelldownload und kann abhängig vom Gerät länger dauern.</Typography>
      </Stack>
      <Divider sx={{my:0.3}}/>
      <Stack spacing={1}>
        <Typography variant="subtitle2">Audiodatei</Typography>
        <input hidden ref={file} type="file" accept="audio/*,.webm,.wav,.ogg,.mp3,.m4a" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;try{if(id&&!window.confirm('Vorhandene Tonspur durch die importierte Datei ersetzen?'))return;await a.importAudio(f);}catch(err){dispatch(sessionActions.setError(err.message));dispatch(logActions.push({source:'audio',level:'error',message:err.message}));}}}/>
        <Stack direction="row" spacing={1}>
          <Button fullWidth variant="outlined" size="small" startIcon={<UploadFileRounded/>} disabled={busy||transcription==='working'} onClick={()=>file.current?.click()}>Importieren</Button>
          <Button fullWidth variant="outlined" color="inherit" size="small" startIcon={<DownloadRounded/>} disabled={!id} onClick={a.downloadAudio}>Exportieren</Button>
        </Stack>
        <Typography variant="caption" color="text.secondary">{id?`${segments.length} Segment${segments.length===1?'':'e'} vorhanden`:'Noch keine Tonspur'}</Typography>
      </Stack>
      {error&&<Alert severity="error" onClose={()=>dispatch(sessionActions.setError(''))} sx={{fontSize:12}}>{error}</Alert>}
      <Box sx={{flex:1}}/>
      <Typography variant="caption" color="text.secondary" sx={{fontSize:11}}>Aufnahme nur über HTTPS oder localhost. Sitzungsdaten bleiben lokal im Browser.</Typography>
    </Box>
  </Paper>;
}
