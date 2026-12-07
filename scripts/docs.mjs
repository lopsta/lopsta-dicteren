/**
 * @id LOP-MOD-0003
 * @description CLI für ID-Reservierung, Index, Validierung, Änderungsbewertung und historische Baselineprüfung. Schreibbefehle sind generate/id/ack; check/impact/baseline lesen nur.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 */
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,openSync,closeSync,unlinkSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildIndex,hash,ID_PATTERN} from './doc-model.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const command=process.argv[2]||'check';
const registryPath=join(root,'docs/registry.json');
const generatedPath=join(root,'docs/generated/code-index.json');
const reviewPath=join(root,'docs/review-state.json');

/**
 * @id LOP-FN-0013
 * @description Liest UTF-8-JSON mit optionalem BOM; Parse-/Dateifehler werden weitergereicht.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 * @param {string} path - Dateipfad relativ zur Projektwurzel oder absolut gemäß Aufrufer.
 * @returns {Object} Ergebnis gemäß beschriebenem Vertrag.
 */
const json=path=>JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));

/**
 * @id LOP-FN-0014
 * @description Schreibt formatiertes JSON samt abschließendem Zeilenumbruch und erstellt Zielverzeichnis.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 * @param {string} path - Dateipfad relativ zur Projektwurzel oder absolut gemäß Aufrufer.
 * @param {unknown} value - Zu analysierender bzw. zu schreibender Wert.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 */
const save=(path,value)=>{mkdirSync(dirname(path),{recursive:true});writeFileSync(path,JSON.stringify(value,null,2)+'\n');};

/**
 * @id LOP-FN-0015
 * @description Ermittelt Einstieg und oberste Markdown-Dokumente; Unterordner sind für strukturierte JSON-Nachweise vorgesehen.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 * @returns {string[]} Ergebnis gemäß beschriebenem Vertrag.
 */
function markdownFiles(){return ['AGENTS.md','README.md',...readdirSync(join(root,'docs')).filter(p=>p.endsWith('.md')).map(p=>'docs/'+p)];}

/**
 * @id LOP-FN-0016
 * @description Prüft Registerstatus, doppelte Definitionen, Markdown-Metadaten und alle expliziten ID-Verweise; sammelt Fehler.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 * @param {Object} index - Generierter Index mit entries/files.
 * @param {string[]} errors - Veränderbare Fehlersammlung.
 * @returns {string[]} Ergebnis gemäß beschriebenem Vertrag.
 */
function validate(index,errors){
  const registry=json(registryPath),ids=new Map(),definitions=new Set();
  if(registry.schemaVersion!==1||!Array.isArray(registry.entries))throw new Error('Invalid registry schema');
  for(const record of registry.entries){if(!/^LOP-(MOD|CMP|FN|ACT|DATA|FLOW|RULE|DOC|TEST)-\d{4}$/.test(record.id)||!record.label)errors.push(`Invalid registry entry ${record.id}`);if(ids.has(record.id))errors.push(`Duplicate registry ID ${record.id}`);ids.set(record.id,record);if(!['active','reserved','retired'].includes(record.status))errors.push(`Invalid status ${record.id}`);if(record.status==='retired'&&!record.reason)errors.push(`Retired ID needs reason: ${record.id}`);}
  
/**
 * @id LOP-FN-0017
 * @description Registriert eine Definition in lokaler Prüfmenge und meldet Duplikate/inaktive IDs.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 * @param {string} id - Stabile Dokumentations-ID.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 */
const add=id=>{if(definitions.has(id))errors.push(`Duplicate definition ${id}`);definitions.add(id);if(ids.get(id)?.status!=='active')errors.push(`Definition not active in registry: ${id}`);};
  for(const e of index.entries)add(e.id);
  for(const path of markdownFiles()){
    const text=readFileSync(join(root,path),'utf8');
    const doc=text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if(!doc){errors.push(`Missing metadata ${path}`);continue;}
    const id=doc[1].match(/^id: (LOP-DOC-\d{4})$/m)?.[1];if(!id)errors.push(`Missing document ID ${path}`);else add(id);
    if(!/^schemaVersion: 1$/m.test(doc[1]))errors.push(`Invalid document schema ${path}`);
    for(const match of text.matchAll(/^## (LOP-(?:RULE|FLOW|TEST)-\d{4})\b/gm))add(match[1]);
    for(const ref of text.match(ID_PATTERN)||[])if(!ids.has(ref)||ids.get(ref).status==='retired')errors.push(`Unknown/retired reference ${ref} in ${path}`);
  }
  for(const e of index.entries)for(const ref of e.references)if(ids.get(ref)?.status!=='active')errors.push(`Unknown/inactive reference ${ref} in ${e.id}`);
  for(const record of registry.entries){if(record.status==='active'&&!definitions.has(record.id))errors.push(`Active ID missing definition ${record.id}`);if(record.replacedBy&&!ids.has(record.replacedBy))errors.push(`Unknown successor ${record.id}`);}
  if(existsSync(reviewPath))for(const id of json(reviewPath).registryIds||[])if(!ids.has(id))errors.push(`Previously registered ID removed: ${id}; retain it as retired`);
  return errors;
}

/**
 * @id LOP-FN-0018
 * @description Bildet aktuelle Fingerabdrücke der Codebausteine und Markdown-Dokumente für Auswirkungsprüfung.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 * @param {Object} index - Generierter Index mit entries/files.
 * @returns {Object} Ergebnis gemäß beschriebenem Vertrag.
 */
function reviewSnapshot(index){
  const result=Object.fromEntries(index.entries.map(e=>[e.id,e.fingerprint]));
  for(const path of markdownFiles()){
    const text=readFileSync(join(root,path),'utf8');const id=text.match(/^id: (LOP-DOC-\d{4})$/m)?.[1];if(id)result[id]=hash(text);
  }
  const tracked={'LOP-TEST-0001':['tests/proofreading.test.js','tests/segments.test.js','tests/whistleProofreading.test.js'],'LOP-TEST-0002':['tests/documentation.test.js'],'LOP-TEST-0003':['tests/protection.test.js'],'LOP-TEST-0005':['package.json','package-lock.json']};
  const registered=new Set(json(registryPath).entries.map(e=>e.id));
  for(const [id,paths] of Object.entries(tracked))if(registered.has(id))result[id]=hash(paths.map(path=>({path,content:existsSync(join(root,path))?readFileSync(join(root,path),'utf8'):null})));
  return result;
}

/**
 * @id LOP-FN-0019
 * @description Vergleicht aktuellen Stand mit letzter bestätigter Review; liefert neue, geänderte und entfernte IDs.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 * @param {Object} current - Aktuelle ID-zu-Fingerabdruck-Zuordnung.
 * @returns {string[]} Ergebnis gemäß beschriebenem Vertrag.
 */
function impact(current){const previous=existsSync(reviewPath)?json(reviewPath).fingerprints:{};return [...new Set([...Object.keys(previous),...Object.keys(current)])].filter(id=>current[id]!==previous[id]).sort();}

/**
 * @id LOP-FN-0020
 * @description Reserviert nächste nie wiederverwendete ID pro Typ unter exklusiver lokaler Dateisperre; parallele Branches brauchen Konfliktauflösung.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 * @param {string} kind - Zulässiges ID-Präfix.
 * @param {string} label - Menschenlesbare Kurzbeschreibung.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @throws {Error} Ungültiger Typ, fehlende Beschreibung, belegte Sperre oder erschöpfter Nummernraum.
 */
function allocate(kind,label){
  if(!/^(MOD|CMP|FN|ACT|DATA|FLOW|RULE|DOC|TEST)$/.test(kind)||!label)throw new Error('Usage: docs:id -- FN "description"');
  const lock=registryPath+'.lock';let fd;
  try{fd=openSync(lock,'wx');const registry=json(registryPath);const n=1+Math.max(0,...registry.entries.filter(e=>e.id.startsWith(`LOP-${kind}-`)).map(e=>Number(e.id.split('-')[2])));if(n>9999)throw new Error('ID range exhausted');const id=`LOP-${kind}-${String(n).padStart(4,'0')}`;registry.entries.push({id,status:'reserved',label});save(registryPath,registry);console.log(id);}
  finally{if(fd!==undefined){closeSync(fd);unlinkSync(lock);}}
}

/**
 * @id LOP-FN-0021
 * @description Validiert Änderungsnachweis einschließlich tatsächlicher Änderungsmenge und speichert Review-Fingerabdrücke samt Nachweis-Hash.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 * @param {Object} index - Generierter Index mit entries/files.
 * @param {string[]} changed - Tatsächlich geänderte IDs seit letzter Prüfung.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
  * @throws {Error} Nachweis fehlt, ist unvollständig oder deckt Änderungen/Regeln nicht ab.
 */
function acknowledge(index,changed){
  const flag=process.argv.indexOf('--record'),path=process.argv[flag+1];
  if(flag<0||!/^docs\/changes\/[a-zA-Z0-9_-]+\.json$/.test(path||''))throw new Error('Use --record docs/changes/NAME.json');
  const record=json(join(root,path));
  for(const field of ['changeId','summary'])if(typeof record[field]!=='string'||!record[field].trim())throw new Error(`Missing ${field}`);
  if(record.schemaVersion!==1||!Array.isArray(record.affectedIds)||!record.documentation?.length||!record.verification?.length||!Array.isArray(record.rules))throw new Error('Invalid change record');
  const registry=json(registryPath);
  for(const id of [...record.affectedIds,...record.rules])if(!registry.entries.some(e=>e.id===id))throw new Error(`Unregistered change ID ${id}`);
  for(const id of changed)if(!record.affectedIds.includes(id))throw new Error(`Change record missing ${id}`);
  for(const entry of index.entries.filter(e=>changed.includes(e.id)))for(const rule of entry.tags.invariant||[])if(!record.rules.includes(rule))throw new Error(`Change record missing protection rule ${rule}`);
  for(const item of record.documentation)if(!item.path||!item.decision||!existsSync(join(root,item.path)))throw new Error('Documentation decision needs existing path and reason');
  for(const item of record.verification)if(!item.check||!item.result)throw new Error('Verification needs check and result');
  save(reviewPath,{schemaVersion:1,record:path,recordHash:hash(readFileSync(join(root,path),'utf8')),registryIds:registry.entries.map(e=>e.id),fingerprints:reviewSnapshot(index)});
  console.log(`Reviewed ${changed.length} changed IDs; record ${path}`);
}

/**
 * @id LOP-FN-0022
 * @description Vergleicht ursprüngliche ausführbare Syntax sowie HTML, Wörterbücher und ursprüngliche Tests mit Einführungsbaseline; spätere Funktionsänderungen dürfen diese Prüfung gezielt verletzen.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Dateisystem bzw. Analyseobjekte gemäß Funktionsbeschreibung; Anwendungscode wird nicht ausgeführt.
 * @param {Object} index - Generierter Index mit entries/files.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 */
function baselineCheck(index){
  const baseline=json(join(root,'docs/baseline/ast.json'));let count=0;
  for(const [path,expected] of Object.entries(baseline.files)){
    const actual=index.files.find(f=>f.path===path)?.astHash;
    if(actual!==expected)throw new Error(`Executable syntax changed: ${path}`);count++;
  }
  const original=json(join(root,'docs/baseline/files.json'));
  for(const entry of original.filter(e=>e.path==='index.html'||e.path.startsWith('public/')||e.path.startsWith('tests/'))){if(hash(readFileSync(join(root,entry.path),'utf8'))!==entry.sha256)throw new Error(`Baseline file changed: ${entry.path}`);}
  console.log(`Baseline verified: ${count} executable ASTs; original tests, HTML and dictionary files unchanged.`);
}
if(command==='id'){allocate(process.argv[3],process.argv.slice(4).join(' '));}
else {
  const {index,errors}=buildIndex(root);
  if(command==='baseline'){baselineCheck(index);}
  else {
    validate(index,errors);
    if(errors.length)throw new Error(errors.join('\n'));
    if(command==='generate'){save(generatedPath,index);console.log(`Generated ${index.entries.length} entries in ${index.files.length} modules.`);}
    else if(command==='impact'){console.log(JSON.stringify(impact(reviewSnapshot(index)),null,2));}
    else if(command==='ack'){acknowledge(index,impact(reviewSnapshot(index)));}
    else if(command==='check'){
      if(!existsSync(generatedPath)||JSON.stringify(json(generatedPath))!==JSON.stringify(index))throw new Error('Index stale; run npm run docs:generate');
      const changed=impact(reviewSnapshot(index));if(changed.length)throw new Error(`Documentation review required: ${changed.join(', ')}. Run docs:impact, review, then docs:ack.`);
      const review=json(reviewPath);if(!review.record||hash(readFileSync(join(root,review.record),'utf8'))!==review.recordHash)throw new Error('Acknowledged change record modified');
      console.log(`Documentation verified: ${index.entries.length} entries, no unresolved references or unreviewed changes.`);
    }else throw new Error(`Unknown command ${command}`);
  }
}
