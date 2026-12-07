/**
 * @id LOP-MOD-0014
 * @description Vier Tabs in fester Reihenfolge. Der Prüftab bleibt für Entwurf und Jobs montiert; übrige inaktive Tabs werden entfernt.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 */
import {useState} from 'react';
import {Box,Paper,Tab,Tabs} from '@mui/material';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';
import SpellcheckOutlined from '@mui/icons-material/SpellcheckOutlined';
import GraphicEqOutlined from '@mui/icons-material/GraphicEqOutlined';
import TerminalOutlined from '@mui/icons-material/TerminalOutlined';
import TextTab from './TextTab.jsx';
import ProofreadingTab from './ProofreadingTab.jsx';
import AudioTab from './AudioTab.jsx';
import ConsoleTab from './ConsoleTab.jsx';
const tabs=[['Text',<ArticleOutlined fontSize="small"/>],['Rechtschreibung',<SpellcheckOutlined fontSize="small"/>],['Tonspur',<GraphicEqOutlined fontSize="small"/>],['Konsole',<TerminalOutlined fontSize="small"/>]];

/**
 * @id LOP-CMP-0010
 * @description Rendert Text, Rechtschreibung, Tonspur oder Konsole; aktive Tabnummer ist lokaler Zustand. Der Prüftab bleibt unsichtbar montiert, damit Entwurf und Jobs Tabwechsel überleben.
 * @precondition Innerhalb der in main.jsx eingerichteten Provider rendern; Props entsprechen dem dokumentierten Vertrag.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 * @returns {import("react").ReactElement} Ergebnis gemäß beschriebenem Vertrag.
 */
export default function Workspace(){const [tab,setTab]=useState(0);return <Paper variant="outlined" sx={{display:'flex',flexDirection:'column',minWidth:0,height:'100%',minHeight:0,overflow:'hidden',borderColor:'divider'}}>
  <Box sx={{borderBottom:'1px solid',borderColor:'divider',flexShrink:0}}><Tabs value={tab} onChange={(_,v)=>setTab(v)} variant="scrollable" scrollButtons="auto" aria-label="Arbeitsbereiche">{tabs.map(([label,icon])=><Tab key={label} icon={icon} iconPosition="start" label={label} sx={{minWidth:'auto',px:{xs:1.5,md:2.5},gap:0.8}}/>)}</Tabs></Box>
  <Box role="tabpanel" aria-label={tabs[tab][0]} sx={{flex:1,minHeight:0,overflow:'hidden',display:'flex',flexDirection:'column'}}>
    {tab===0&&<TextTab/>}<Box hidden={tab!==1} sx={{display:tab===1?'flex':'none',flexDirection:'column',flex:1,minHeight:0}}><ProofreadingTab/></Box>{tab===2&&<AudioTab/>}{tab===3&&<ConsoleTab/>}
  </Box>
</Paper>}
