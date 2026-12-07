/**
 * @id LOP-MOD-0009
 * @description Ansicht der flüchtigen Diagnosemeldungen mit Uhrzeit, Stufe, Quelle und Nachricht. Leeren betrifft ausschließlich Redux-Logs.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 */
import {useSelector,useDispatch} from 'react-redux';
import {Box,Button,Chip,Divider,Stack,Typography} from '@mui/material';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import {logActions} from '../state/store.js';

/**
 * @id LOP-CMP-0004
 * @description Rendert flüchtige Redux-Logs und Leeren-Aktion. Zeitformat ist deutsch; Inhalte werden als React-Text und nicht HTML ausgegeben.
 * @precondition Innerhalb der in main.jsx eingerichteten Provider rendern; Props entsprechen dem dokumentierten Vertrag.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 * @returns {import("react").ReactElement} Ergebnis gemäß beschriebenem Vertrag.
 */
export default function ConsoleTab(){const logs=useSelector(s=>s.logs),dispatch=useDispatch();return <Box sx={{height:'100%',display:'flex',flexDirection:'column',minHeight:0}}>
 <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{px:2,py:1,flexShrink:0}}><Typography variant="subtitle2">Konsole <Typography component="span" variant="caption" color="text.secondary">· {logs.length} Einträge</Typography></Typography><Button size="small" color="inherit" startIcon={<DeleteOutlineRounded/>} onClick={()=>dispatch(logActions.clear())}>Leeren</Button></Stack><Divider/>
 <Box sx={{minHeight:0,overflowY:'auto',flex:1,px:1.5,py:1,bgcolor:'#fafbfc'}}>
 {logs.length===0&&<Typography variant="body2" color="text.secondary" sx={{p:2}}>Noch keine Verarbeitungsereignisse.</Typography>}
 {logs.map(x=><Stack key={x.id} direction="row" gap={1.5} alignItems="baseline" sx={{borderBottom:'1px solid',borderColor:'divider',py:1.05,px:1}}><Typography sx={{fontSize:11,color:'text.secondary',fontFamily:'monospace',whiteSpace:'nowrap'}}>{new Date(x.time).toLocaleTimeString('de-DE')}</Typography><Chip variant="outlined" size="small" color={x.level==='error'?'error':x.level==='warning'?'warning':'default'} label={x.level} sx={{fontSize:10,height:19}}/><Typography variant="caption" color="text.secondary" sx={{minWidth:78}}>{x.source}</Typography><Typography variant="body2" sx={{flex:1,overflowWrap:'anywhere'}}>{x.message}</Typography></Stack>)}
 </Box><Divider/><Typography variant="caption" color="text.secondary" sx={{px:2,py:1,fontSize:11}}>Keine vollständigen Diktatinhalte in Diagnoseeinträgen speichern.</Typography>
 </Box>}
