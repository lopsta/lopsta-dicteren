/** Schutzverträge LOP-TEST-0003: synthetische Daten, kein Browserprofil und keine Modellaufrufe. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {store,documentActions,audioActions,proofActions} from '../src/state/store.js';
import {persistSession,restoreSession,clearSession} from '../src/services/storage.js';
import {applyCorrections} from '../src/lib/proofreading.js';
import {makeSegment,SEGMENTATION_SETTINGS} from '../src/lib/segments.js';
import {runAudioJob} from '../src/services/audioJob.js';
import {configureStore} from '@reduxjs/toolkit';
import {rootReducer} from '../src/state/store.js';

test('Segmentkorrektur synchronisiert Gesamttext atomar, lokal und mit Undo',()=>{
  const local=configureStore({reducer:rootReducer});
  const segments=['Erster Text','Falscher Text','Letzter Text'].map((transcript,i)=>({...makeSegment(i*10,(i+1)*10),transcript,transcriptStatus:'done'}));
  local.dispatch(audioActions.restore({id:'synthetic-sync',duration:30,segments}));
  const original='Erster Text\n\nFalscher Text\n\nLetzter Text';
  local.dispatch(documentActions.setFromSegments(original));
  const observed=[];const unsubscribe=local.subscribe(()=>observed.push(local.getState().document.text));
  local.dispatch(audioActions.updateSegment({id:segments[1].id,updates:{transcript:'Richtiger Text'}}));
  const corrected='Erster Text\n\nRichtiger Text\n\nLetzter Text';
  assert.deepEqual(observed,[corrected]);unsubscribe();
  assert.deepEqual(local.getState().audio.segments.filter((s,i)=>i!==1),[segments[0],segments[2]]);
  assert.equal(local.getState().audio.id,'synthetic-sync');
  local.dispatch(documentActions.undo());assert.equal(local.getState().document.text,original);
  local.dispatch(documentActions.redo());assert.equal(local.getState().document.text,corrected);
  local.dispatch(audioActions.undoEdit());assert.equal(local.getState().document.text,original);
  local.dispatch(audioActions.updateSegment({id:segments[1].id,updates:{transcript:''}}));
  assert.equal(local.getState().document.text,'Erster Text\n\nLetzter Text');
  const revision=local.getState().document.revision;
  local.dispatch(audioActions.updateSegment({id:segments[0].id,updates:{title:'Neuer Titel'}}));
  assert.equal(local.getState().document.revision,revision);
});

test('Segmentkorrektur schützt manuelles Dokument und respektiert aktive Jobs',()=>{
  const local=configureStore({reducer:rootReducer}),segment={...makeSegment(0,10),transcript:'Vorher'};
  local.dispatch(audioActions.restore({id:'synthetic-sync',duration:10,segments:[segment]}));
  local.dispatch(documentActions.setText('Eigenständige manuelle Fassung'));
  local.dispatch(audioActions.updateSegment({id:segment.id,updates:{transcript:'Nachher'}}));
  assert.equal(local.getState().audio.segments[0].transcript,'Nachher');
  assert.equal(local.getState().document.text,'Eigenständige manuelle Fassung');
  local.dispatch(audioActions.undoEdit());
  assert.equal(local.getState().document.text,'Eigenständige manuelle Fassung');
  local.dispatch(documentActions.forceFromSegments('Vorher'));
  local.dispatch(audioActions.startJob({audioId:'synthetic-sync',revision:local.getState().audio.revision,jobId:'test-job'}));
  const before=local.getState();
  local.dispatch(audioActions.updateSegment({id:segment.id,updates:{transcript:'Gesperrt'}}));
  assert.equal(local.getState(),before);
});

test('LOP-RULE-0001: manuelle Texte überstehen automatische Erkennung; bewusste Übernahme ist rückgängig',()=>{
  store.dispatch(documentActions.reset());
  store.dispatch(documentActions.setText('Manuell korrigierter Inhalt'));
  const revision=store.getState().document.revision;
  store.dispatch(documentActions.setFromSegments('Neuer Modelltext'));
  assert.equal(store.getState().document.text,'Manuell korrigierter Inhalt');
  assert.equal(store.getState().document.revision,revision);
  store.dispatch(documentActions.forceFromSegments('Neuer Modelltext'));
  assert.equal(store.getState().document.source,'segments');
  store.dispatch(documentActions.undo());
  assert.equal(store.getState().document.text,'Manuell korrigierter Inhalt');
  assert.equal(store.getState().document.source,'manual');
});

test('LOP-RULE-0002: Segmentteilung und Undo bewahren Originalmetadaten und invalidieren abgeleiteten Text',()=>{
  store.dispatch(audioActions.restore({id:'synthetic-original',name:'test.wav',duration:10,size:123,mime:'audio/wav',segments:[makeSegment(0,10)]}));
  const id=store.getState().audio.segments[0].id;
  store.dispatch(audioActions.updateSegment({id,updates:{transcript:'Synthetischer Text'}}));
  store.dispatch(audioActions.split({id,position:5}));
  assert.deepEqual(store.getState().audio.segments.map(s=>s.transcript),['','']);
  assert.equal(store.getState().audio.id,'synthetic-original');
  assert.equal(store.getState().audio.size,123);
  store.dispatch(audioActions.undoEdit());
  assert.equal(store.getState().audio.segments[0].transcript,'Synthetischer Text');
  assert.equal(store.getState().audio.segments[0].end,10);
});

function audioFixture(duration=65){const sampleRate=1000,length=duration*sampleRate,data=new Float32Array(length).fill(.2);return {sampleRate,length,duration,numberOfChannels:1,getChannelData:()=>data};}
function freshAudio(duration=65){store.dispatch(audioActions.reset());store.dispatch(documentActions.reset());store.dispatch(audioActions.load({id:'job-original',name:'synthetic.wav',duration,size:123,mime:'audio/wav'}));}

test('Alle Segmente stehen vollständig vor dem ersten Modellaufruf; ein Aufruf je Eintrag',async()=>{
  freshAudio();assert.equal(store.getState().audio.segmentation.state,'pending');assert.equal(store.getState().audio.segments.length,0);
  const calls=[];await runAudioJob(store,audioFixture(),'all',{persist:()=>{},recognize:async(buffer,start,end)=>{assert.equal(store.getState().audio.segments.length,3);calls.push([start,end]);return 'Synthetisch';}});
  assert.deepEqual(calls,[[0,25],[25,50],[50,65]]);assert.equal(store.getState().audio.transcription,'done');
  assert.equal(store.getState().audio.segmentation.state,'ready');assert.equal(store.getState().audio.id,'job-original');
});

test('Wiederholung erhält IDs und Grenzen; Einzelauswahl und gelöschte Liste bleiben lokal',async()=>{
  freshAudio();const buffer=audioFixture();await runAudioJob(store,buffer,'all',{persist:()=>{},recognize:async()=> 'erster Text'});
  const before=store.getState().audio.segments;const chosen=before[1];
  store.dispatch(documentActions.setText('Geschützte manuelle Fassung'));
  const calls=[];await runAudioJob(store,buffer,[chosen.id],{persist:()=>{},analyze:()=>{throw Error('Nicht erneut segmentieren');},recognize:async(b,s,e)=>{calls.push([s,e]);return 'zweiter Text';}});
  assert.deepEqual(calls,[[25,50]]);assert.equal(store.getState().audio.segments[0].transcript,'erster Text');assert.equal(store.getState().audio.segments[2].transcript,'erster Text');
  assert.deepEqual(store.getState().audio.segments.map(s=>s.id),before.map(s=>s.id));assert.equal(store.getState().document.text,'Geschützte manuelle Fassung');
  for(const seg of before)store.dispatch(audioActions.remove(seg.id));
  await runAudioJob(store,buffer,'all',{analyze:()=>{throw Error('Gelöschte Liste');},recognize:()=>{throw Error('Keine Segmente');},persist:()=>{}});
  assert.equal(store.getState().audio.segments.length,0);assert.equal(store.getState().audio.segmentation.state,'ready');
});

test('Doppelstart und alle Mutationen inklusive Undo sind während Audiojob gesperrt',async()=>{
  freshAudio(10);const buffer=audioFixture(10);let finish;let calls=0;
  const running=runAudioJob(store,buffer,'all',{persist:()=>{},recognize:()=>{calls++;return new Promise(resolve=>{finish=resolve;});}});
  while(!finish)await new Promise(resolve=>setTimeout(resolve,1));
  const state=store.getState().audio,id=state.segments[0].id;
  store.dispatch(audioActions.updateSegment({id,updates:{title:'Falsch'}}));store.dispatch(audioActions.split({id,position:5}));
  store.dispatch(audioActions.remove(id));store.dispatch(audioActions.undoEdit());store.dispatch(audioActions.add({start:0,end:5}));
  await runAudioJob(store,buffer,'all',{recognize:()=>{calls++;},persist:()=>{}});
  assert.equal(calls,1);assert.deepEqual(store.getState().audio.segments,state.segments);assert.equal(store.getState().audio.revision,state.revision);
  finish('Synthetisch');await running;assert.equal(store.getState().audio.transcription,'done');
});

test('Veraltete Analyse und Inferenz dürfen eine neue Sitzung nicht verändern',async()=>{
  for(const phase of ['analysis','inference']){
    freshAudio(10);let finish;
    const options={persist:()=>{},recognize:async()=> 'alt'};
    if(phase==='analysis')options.analyze=()=>new Promise(resolve=>{finish=()=>resolve([makeSegment(0,10)]);});
    else options.recognize=()=>new Promise(resolve=>{finish=()=>resolve('Veraltet');});
    const running=runAudioJob(store,audioFixture(10),'all',options);while(!finish)await new Promise(resolve=>setTimeout(resolve,1));
    store.dispatch(audioActions.reset());store.dispatch(audioActions.load({id:'new',name:'new.wav',duration:12}));const current=store.getState().audio;
    finish();await running;assert.deepEqual(store.getState().audio,current);assert.equal(store.getState().document.text,'');
  }
});

test('Fehler der Analyse übernimmt keine Teilliste; Modellfehler erhält fertige Segmente',async()=>{
  freshAudio();await runAudioJob(store,audioFixture(),'all',{analyze:async()=>{throw Error('Analysefehler');},persist:()=>{}});
  assert.equal(store.getState().audio.segments.length,0);assert.equal(store.getState().audio.segmentation.state,'pending');assert.equal(store.getState().audio.transcription,'error');
  let calls=0;await runAudioJob(store,audioFixture(),'all',{persist:()=>{},recognize:async()=>{if(calls++)throw Error('Modellfehler');return 'erhalten';}});
  assert.equal(store.getState().audio.segments.length,3);assert.equal(store.getState().audio.segments[0].transcript,'erhalten');assert.equal(store.getState().audio.transcription,'error');
});

test('Altbestand verlangt Zustimmung und dauerhafte Sicherung vor gezielter Konvertierung',async()=>{
  freshAudio();const a={...makeSegment(0,40),title:'Originaltitel',transcript:'Ursprünglicher Text',transcriptStatus:'done'},b={...makeSegment(45,65),transcript:'Unberührt',transcriptStatus:'done'};
  store.dispatch(audioActions.restore({id:'job-original',name:'synthetic',duration:65,segments:[a,b],selectedId:a.id}));
  const request=await runAudioJob(store,audioFixture(),[a.id],{recognize:()=>{throw Error('Keine Zustimmung');}});
  assert.equal(request.audioId,'job-original');assert.deepEqual(store.getState().audio.segments,[a,b]);
  let writes=0;
  await runAudioJob(store,audioFixture(),[a.id],{confirmed:request,persist:state=>{if(writes++===0){assert.deepEqual(store.getState().audio.segments,[a,b]);assert.deepEqual(state.audio.segmentBackup.segments,[a,b]);}},recognize:async()=> 'Neu'});
  assert.equal(store.getState().audio.segments.length,3);assert.deepEqual(store.getState().audio.segments.at(-1),b);
  assert.deepEqual(store.getState().audio.segmentBackup.segments,[a,b]);
  const state=store.getState().audio;store.dispatch(audioActions.restoreSegmentBackup({audioId:state.id,revision:state.revision}));
  assert.deepEqual(store.getState().audio.segments,[a,b]);assert.ok(store.getState().audio.segmentBackup);
});

test('Sicherungsfehler oder veraltete Zustimmung ersetzt keine bestehenden Segmente',async()=>{
  freshAudio();const a=makeSegment(0,65);store.dispatch(audioActions.restore({id:'job-original',duration:65,name:'synthetic',segments:[a]}));
  const request=await runAudioJob(store,audioFixture(),'all');
  await runAudioJob(store,audioFixture(),'all',{confirmed:request,persist:()=>{throw Error('Speicher voll');},recognize:()=>{throw Error('Darf nicht starten');}});
  assert.deepEqual(store.getState().audio.segments,[a]);assert.equal(store.getState().audio.segmentBackup,null);
  store.dispatch(audioActions.updateSegment({id:a.id,updates:{title:'Geändert'}}));
  await runAudioJob(store,audioFixture(),'all',{confirmed:request,analyze:()=>{throw Error('Keine veraltete Zustimmung');}});
  assert.equal(store.getState().audio.segments[0].title,'Geändert');assert.match(store.getState().audio.transcriptionMessage,/inzwischen geändert/);
});

test('Schema 2 erhält pending, bewusst leeres ready und Sicherung ohne Jobzustand',()=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');let json;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem:(k,v)=>{assert.equal(k,'lopsta-v002-session');json=v;},getItem:()=>json}});
  try{
    freshAudio(10);persistSession(store.getState());store.dispatch(audioActions.restore(restoreSession().audio));assert.equal(store.getState().audio.segmentation.state,'pending');
    store.dispatch(audioActions.restore({id:'job-original',duration:10,segments:[],segmentation:{...SEGMENTATION_SETTINGS,state:'ready'}}));
    persistSession(store.getState());const saved=restoreSession();assert.equal(saved.version,2);assert.equal(saved.audio.jobId,undefined);assert.equal(saved.audio.revision,undefined);
    store.dispatch(audioActions.restore(saved.audio));assert.equal(store.getState().audio.segmentation.state,'ready');assert.equal(store.getState().audio.segments.length,0);
    const a=makeSegment(0,10);store.dispatch(audioActions.restore({id:'job-original',duration:10,segments:[a],segmentBackup:{audioId:'job-original',savedAt:'2026-10-27',segments:[a]}}));
    persistSession(store.getState());store.dispatch(audioActions.restore(restoreSession().audio));assert.deepEqual(store.getState().audio.segmentBackup.segments,[a]);
  }finally{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage;}
});

test('LOP-RULE-0003: veraltete Korrektur wird vor einem Commit abgewiesen',()=>{
  store.dispatch(documentActions.reset());store.dispatch(documentActions.setText('hatt'));
  const revision=store.getState().document.revision;
  store.dispatch(documentActions.setText('hatte'));
  assert.throws(()=>applyCorrections(store.getState().document.text,store.getState().document.revision,[{revision,start:0,end:4,original:'hatt',replacement:'hat'}]),/veraltet/);
  assert.equal(store.getState().document.text,'hatte');
});

test('LOP-RULE-0005: Persistenz behält Schlüssel und Schema, lässt flüchtige Daten weg',()=>{
  store.dispatch(audioActions.load({id:'synthetic-original',name:'test.wav',duration:10,size:123,mime:'audio/wav'}));
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const memory=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)||null,removeItem:k=>memory.delete(k)}});
  try{
    persistSession(store.getState());
    assert.deepEqual([...memory.keys()],['lopsta-v002-session']);
    const restored=restoreSession();assert.equal(restored.version,2);
    assert.equal(restored.document.text,'hatte');assert.equal(restored.audio.id,'synthetic-original');
    assert.equal(restored.document.undo,undefined);assert.equal(restored.audio.undoSegments,undefined);
    assert.equal(restored.proof,undefined);assert.equal(restored.logs,undefined);
    memory.set('lopsta-v002-session','invalid json');assert.equal(restoreSession(),null);
    memory.set('lopsta-v002-session','{"version":999}');assert.equal(restoreSession(),null);
    clearSession();assert.equal(memory.size,0);
  }finally{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage;}
});

test('Hydration setzt Undo zurück; bekannte Rest-Auswahl wird ausdrücklich als Ist-Verhalten erfasst',()=>{
  store.dispatch(documentActions.hydrate({text:'Restauriert',revision:8,source:'manual'}));
  assert.equal(store.getState().document.undo.length,0);
  assert.equal(store.getState().document.revision,8);
  store.dispatch(proofActions.results({revision:8,items:[{id:'a'},{id:'b'}]}));
  store.dispatch(proofActions.toggle('b'));
  store.dispatch(proofActions.results({revision:9,items:[{id:'b'}]}));
  assert.deepEqual(store.getState().proof.selected,['b']);
});
