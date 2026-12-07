/**
 * @id LOP-MOD-0004
 * @description Installationsschritt: kopiert index.aff/index.dic aus dictionary-de nach public/dictionaries/de. Erstellt Zielordner, überschreibt vorhandene Wörterbuchkopien und meldet fehlende Quelldateien.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 */
/** Exportiert die AFF-/DIC-Dateien des installierten Pakets ins lokale Vite-public/.
 * dictionary-de v3 liegt in node_modules/dictionary-de/; keine Netzwerkanfrage im Script.
 */
import {copyFile,mkdir,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve,join} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const src=join(root,'node_modules','dictionary-de');
const target=join(root,'public','dictionaries','de');
await mkdir(target,{recursive:true});
for(const name of ['index.aff','index.dic']){
  const from=join(src,name);
  try{await access(from);}catch{throw new Error(`Wörterbuchdatei fehlt: ${from} – prüfen Sie npm install und dictionary-de@3.0.0.`);}
  await copyFile(from,join(target,name));
}
console.log('Deutsches Hunspell-Wörterbuch für den Browser vorbereitet.');
