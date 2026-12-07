/**
 * @id LOP-MOD-0018
 * @description React-Einstieg: StrictMode, Redux-Provider, MUI-Theme/CssBaseline, AudioProvider und App. Benötigt DOM-Element root; StrictMode kann Entwicklungseffekte erneut ausführen.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 */
import React from 'react';
import {createRoot} from 'react-dom/client';
import {Provider} from 'react-redux';
import {ThemeProvider,CssBaseline} from '@mui/material';
import {store} from './state/store.js';
import {theme} from './app/theme.js';
import {AudioProvider} from './app/AudioContext.jsx';
import App from './app/App.jsx';
createRoot(document.getElementById('root')).render(<React.StrictMode><Provider store={store}><ThemeProvider theme={theme}><CssBaseline/><AudioProvider><App/></AudioProvider></ThemeProvider></Provider></React.StrictMode>);
