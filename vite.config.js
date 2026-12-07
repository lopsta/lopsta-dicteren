/**
 * @id LOP-MOD-0023
 * @description Vite-Konfiguration mit React-Plugin, Loopback-Adresse 127.0.0.1:5173 und ES2022-Buildziel. Warnschwelle für Chunkgröße ist 1900 kB.
 * @sideEffects React-Zustand, Redux, Browserereignisse oder Audioressourcen gemäß Funktionsbeschreibung.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], server: { host: '127.0.0.1', port: 5173 }, build: { target: 'es2022', chunkSizeWarningLimit: 1900 } });
