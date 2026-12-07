/**
 * @id LOP-MOD-0007
 * @description Zentrale Material-UI-Gestaltung: rot #ba020e, heller Hintergrund, neun Pixel Grundradius und intern scrollende Vollbildoberfläche. Änderungen wirken auf alle Komponenten.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 * @invariant LOP-RULE-0004
 */
import {createTheme} from '@mui/material/styles';
export const theme=createTheme({
  palette:{mode:'light',primary:{main:'#ba020e',dark:'#93000a',contrastText:'#fff'},background:{default:'#f4f5f6',paper:'#fff'},text:{primary:'#222832',secondary:'#69717d'},divider:'#e1e4e8',success:{main:'#257554'}},
  shape:{borderRadius:9},
  typography:{fontFamily:'Inter, system-ui, -apple-system, "Segoe UI", Arial, sans-serif',fontSize:13,button:{textTransform:'none',fontWeight:650,letterSpacing:0},subtitle1:{fontWeight:750},subtitle2:{fontWeight:700}},
  components:{MuiCssBaseline:{styleOverrides:{'html,body,#root':{height:'100%',width:'100%',overflow:'hidden',margin:0},'*':{boxSizing:'border-box'}}},MuiButton:{defaultProps:{disableElevation:true},styleOverrides:{root:{borderRadius:8}}},MuiPaper:{styleOverrides:{root:{backgroundImage:'none'}}},MuiTab:{styleOverrides:{root:{minHeight:45,textTransform:'none',fontWeight:650}}},MuiTabs:{styleOverrides:{root:{minHeight:45}}},MuiIconButton:{defaultProps:{size:'small'}},MuiTooltip:{defaultProps:{arrow:true}}}
});
