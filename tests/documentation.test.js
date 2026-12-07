/** LOP-TEST-0002: Negativfälle und CLI-Probelauf in einer isolierten Projektfixture. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,copyFileSync,rmSync,realpathSync} from 'node:fs';
import {resolve,join,sep} from 'node:path';
import {spawnSync} from 'node:child_process';
import {describeFile,parseSource,cleanAst,hash,buildIndex,symbols} from '../scripts/doc-model.mjs';

const moduleDoc='/**\n * @id LOP-MOD-9000\n * @description Fixture module.\n * @sideEffects Keine.\n */\n';
const functionDoc='/**\n * @id LOP-FN-9000\n * @description Add one.\n * @precondition Number.\n * @sideEffects Keine.\n * @invariant LOP-RULE-9000\n * @param {number} value - Input.\n * @returns {number} Incremented.\n */\n';
const fixtureSource=moduleDoc+functionDoc+'export function increment(value){return value+1;}\n';

test('AST-Prüfung ignoriert Kommentare, erkennt aber Literal-/JSX-Änderungen',()=>{
  const ast=source=>hash(cleanAst(parseSource(source).program));
  assert.equal(ast('const x=<b>A</b>;'),ast('/** doc */\nconst x = <b>A</b>;'));
  assert.notEqual(ast('const x=<b>A</b>;'),ast('const x=<b>B</b>;'));
});
test('Dokumentationsabdeckung erkennt fehlende IDs, Pflichtfelder und Parameterabweichungen',()=>{
  assert.equal(describeFile('fixture.js',fixtureSource).errors.length,0);
  assert.match(describeFile('fixture.js',moduleDoc+'function missing(){}').errors.join('\n'),/undocumented missing/);
  assert.match(describeFile('fixture.js',fixtureSource.replace('@returns','@other')).errors.join('\n'),/returns/);
  assert.match(describeFile('fixture.js',fixtureSource.replace('{number} value','{number} wrong')).errors.join('\n'),/parameter value/);
  assert.match(describeFile('fixture.js',fixtureSource.replace('increment(value)','increment(value=1)')).errors.join('\n'),/must be optional/);
});
test('Parser erkennt useCallback und Redux-Methoden statt anonymer Listen-Callbacks',()=>{
  const result=symbols(parseSource('const f=useCallback((x)=>x,[]);const slice=createSlice({reducers:{set(s,a){s.x=a.payload}}});const y=[1].map(x=>x);'));
  assert.deepEqual(result.map(s=>[s.qualifiedName,s.kind]),[['f','FN'],['slice.set','ACT']]);
});
test('CLI: Änderung erkennen, gezielt dokumentieren, bestätigen; Fehlerfälle zuverlässig ablehnen',()=>{
  const root=resolve('.');const dir=mkdtempSync(join(root,'.doc-test-'));
  const put=(path,value)=>{mkdirSync(resolve(dir,path,'..'),{recursive:true});writeFileSync(join(dir,path),typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');};
  const run=(...args)=>spawnSync(process.execPath,[join(dir,'scripts/docs.mjs'),...args],{cwd:dir,encoding:'utf8'});
  const ok=(...args)=>{const r=run(...args);assert.equal(r.status,0,r.stderr||r.stdout);return r.stdout;};
  const fail=(pattern,...args)=>{const r=run(...args);assert.notEqual(r.status,0);assert.match(r.stderr+r.stdout,pattern);};
  try{
    put('package.json',{type:'module'});
    mkdirSync(join(dir,'scripts'),{recursive:true});mkdirSync(join(dir,'src'),{recursive:true});
    for(const name of ['docs.mjs','doc-model.mjs'])copyFileSync(join(root,'scripts',name),join(dir,'scripts',name));
    put('src/demo.js',fixtureSource);
    put('vite.config.js',moduleDoc.replace('9000','9001')+'export default {};');
    put('AGENTS.md','---\nid: LOP-DOC-9000\nschemaVersion: 1\nstatus: active\nreferences: []\n---\nFixture\n## LOP-RULE-9000 — Fixture protection\nPreserve contract.');
    put('README.md','---\nid: LOP-DOC-9001\nschemaVersion: 1\nstatus: active\nreferences: []\n---\nFixture');
    const registry={schemaVersion:1,entries:[...buildIndex(dir).index.entries.map(e=>({id:e.id,status:'active',label:e.name})),...['9000','9001'].map(n=>({id:'LOP-DOC-'+n,status:'active',label:'fixture'}))]};
    registry.entries.push({id:'LOP-RULE-9000',status:'active',label:'Fixture protection'});
    put('docs/registry.json',registry);
    ok('generate');fail(/review required/,'check');
    const record={schemaVersion:1,changeId:'fixture-initial',summary:'Fixture review',affectedIds:JSON.parse(ok('impact')),rules:[],documentation:[{path:'README.md',decision:'Fixture reviewed'}],verification:[{check:'Synthetic fixture inspection',result:'Expected increment behavior'}]};
    put('docs/changes/fixture.json',record);fail(/missing protection rule/,'ack','--record','docs/changes/fixture.json');
    record.rules=['LOP-RULE-9000'];put('docs/changes/fixture.json',record);ok('ack','--record','docs/changes/fixture.json');ok('check');
    const first=readFileSync(join(dir,'docs/generated/code-index.json'),'utf8');ok('generate');assert.equal(readFileSync(join(dir,'docs/generated/code-index.json'),'utf8'),first);
    put('src/demo.js',fixtureSource.replace('value+1','value+2'));
    fail(/Index stale/,'check');ok('generate');fail(/review required/,'check');
    record.affectedIds=[];put('docs/changes/fixture.json',record);fail(/missing LOP-/,'ack','--record','docs/changes/fixture.json');
    const changed=JSON.parse(ok('impact'));assert.ok(changed.includes('LOP-FN-9000'));assert.ok(changed.includes('LOP-MOD-9000'));
    record.affectedIds=changed;record.summary='Increment change reviewed';put('docs/changes/fixture.json',record);ok('ack','--record','docs/changes/fixture.json');ok('check');
    const reserved=ok('id','FN','new fixture function').trim();assert.match(reserved,/LOP-FN-9001/);ok('check');
    const fullRegistry=JSON.parse(readFileSync(join(dir,'docs/registry.json'),'utf8'));
    const duplicateRegistry=structuredClone(fullRegistry);duplicateRegistry.entries.push(duplicateRegistry.entries[0]);put('docs/registry.json',duplicateRegistry);fail(/Duplicate registry ID/,'generate');put('docs/registry.json',fullRegistry);
    const savedReadme=readFileSync(join(dir,'README.md'),'utf8');put('README.md',savedReadme+'\nChanged contract.');fail(/review required/,'check');put('README.md',savedReadme);
    record.summary='tampered after acknowledgement';put('docs/changes/fixture.json',record);fail(/record modified/,'check');record.summary='Increment change reviewed';put('docs/changes/fixture.json',record);
    put('src/demo.js',fixtureSource.replace('@description Add one.','@description Add one.\n * @related LOP-FN-9999'));fail(/Unknown\/inactive reference/,'generate');
    put('src/demo.js',fixtureSource+functionDoc+'function second(value){return value;}');fail(/Duplicate definition/,'generate');
    put('src/demo.js',moduleDoc);fail(/Active ID missing definition LOP-FN-9000/,'generate');
    const removed=structuredClone(fullRegistry);removed.entries=removed.entries.filter(e=>e.id!=='LOP-FN-9000');put('docs/registry.json',removed);fail(/Previously registered ID removed/,'generate');
    const retired=structuredClone(fullRegistry);Object.assign(retired.entries.find(e=>e.id==='LOP-FN-9000'),{status:'retired',reason:'Fixture function removed'});put('docs/registry.json',retired);ok('generate');assert.ok(JSON.parse(ok('impact')).includes('LOP-FN-9000'));
  }finally{
    const actual=realpathSync(dir);assert.ok(actual.startsWith(realpathSync(root)+sep+'.doc-test-'));
    rmSync(actual,{recursive:true,force:true});
  }
});
