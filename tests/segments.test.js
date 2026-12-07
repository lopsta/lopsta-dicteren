import test from 'node:test';import assert from 'node:assert/strict';
import {makeSegment,splitSegment,mergeSegments,validateBounds,joinedTranscript} from '../src/lib/segments.js';
import {validateSegmentList,normalizeSegmentation,normalizeSegmentBackup} from '../src/lib/segments.js';
import {segmentAudio,analyzeEnergy,chooseSegmentEnd} from '../src/lib/segmentation.js';
import {transcribeRange} from '../src/services/transcriber.js';
import {buildSegmentExport,buildSegmentArchive} from '../src/lib/segmentExport.js';
import {saveSegmentPair} from '../src/services/storage.js';
import {createLopstaGuid,isLopstaGuid} from '@lopsta/lopsta-guid';

const exportGuid='X6390o3o0-a1t7-4s02-8858-l1sla259837sX';

test('Segmentexport paart unveränderte Originalsamples mit korrigiertem Unicode-Text',async()=>{
  const left=Float32Array.from([0,.5,-.5,1,-1,0]);
  const right=Float32Array.from([0,-.5,.5,-1,1,0]);
  const buffer={length:6,sampleRate:4,numberOfChannels:2,getChannelData:i=>i?right:left};
  const before=left.slice();
  const files=buildSegmentExport(buffer,{start:.25,end:1.25,transcript:'Grüße, Welt!'},exportGuid);
  assert.equal(files.wavName,`${exportGuid}.wav`);assert.equal(files.jsonlName,`${exportGuid}.jsonl`);
  assert.deepEqual(JSON.parse((await files.jsonl.text()).trim()),{audio:files.wavName,text:'Grüße, Welt!',language:'de'});
  const view=new DataView(await files.wav.arrayBuffer());
  assert.equal(view.getUint32(0,true),0x46464952);assert.equal(view.getUint32(8,true),0x45564157);
  assert.equal(view.getUint16(22,true),2);assert.equal(view.getUint32(24,true),4);
  assert.equal(view.getUint32(40,true),16);assert.equal(view.getInt16(44,true),16384);
  assert.equal(view.getInt16(46,true),-16384);assert.deepEqual(left,before);
});

test('Cactus-ungeeignete Segmente werden nicht exportiert',()=>{
  const buffer={length:31,sampleRate:1,numberOfChannels:1,getChannelData:()=>new Float32Array(31)};
  assert.throws(()=>buildSegmentExport(buffer,{start:0,end:31,transcript:'Text'},exportGuid),/30 Sekunden/);
  assert.throws(()=>buildSegmentExport(buffer,{start:0,end:1,transcript:' '},exportGuid),/transkribieren/);
  assert.throws(()=>buildSegmentExport(buffer,{start:0,end:1,transcript:'Text'},crypto.randomUUID()),/lopstaGUID/);
});

test('Exportkennung stammt aus dem bereitgestellten lopstaGUID-Paket',()=>{
  for(let i=0;i<20;i++)assert.equal(isLopstaGuid(createLopstaGuid()),true);
});

test('ZIP-Rückfall enthält WAV und passende JSONL in einem einzigen Download',async()=>{
  const files=buildSegmentExport({length:2,sampleRate:2,numberOfChannels:1,getChannelData:()=>Float32Array.from([.25,-.25])},{start:0,end:1,transcript:'Korrigierter Testtext.'},exportGuid);
  const downloads=[];
  assert.equal(await saveSegmentPair(files,{picker:null,download:(blob,name)=>downloads.push({blob,name})}),'zip');
  assert.equal(downloads.length,1);assert.equal(downloads[0].name,`${exportGuid}.zip`);
  const archive=new Uint8Array(await downloads[0].blob.arrayBuffer()),view=new DataView(archive.buffer);
  const decoder=new TextDecoder();let offset=0;const contents=new Map();
  for(let i=0;i<2;i++){
    assert.equal(view.getUint32(offset,true),0x04034b50);
    const size=view.getUint32(offset+18,true),nameLength=view.getUint16(offset+26,true);
    const name=decoder.decode(archive.subarray(offset+30,offset+30+nameLength));
    contents.set(name,archive.subarray(offset+30+nameLength,offset+30+nameLength+size));
    offset+=30+nameLength+size;
  }
  assert.equal(view.getUint32(offset,true),0x02014b50);
  assert.deepEqual([...contents.keys()],[files.wavName,files.jsonlName]);
  assert.equal(new DataView(contents.get(files.wavName).buffer,contents.get(files.wavName).byteOffset).getUint32(0,true),0x46464952);
  assert.deepEqual(JSON.parse(decoder.decode(contents.get(files.jsonlName)).trim()),{audio:files.wavName,text:'Korrigierter Testtext.',language:'de'});
  assert.equal((await buildSegmentArchive(files)).size,downloads[0].blob.size);
});

test('Ordnerexport schreibt beide Dateien mit demselben Stamm',async()=>{
  const files={wav:new Blob(['wav']),jsonl:new Blob(['jsonl']),wavName:`${exportGuid}.wav`,jsonlName:`${exportGuid}.jsonl`};
  const saved=new Map();let downloads=0;
  const directory={getFileHandle:async name=>({createWritable:async()=>({write:async blob=>saved.set(name,blob),close:async()=>{}})})};
  assert.equal(await saveSegmentPair(files,{picker:async()=>directory,download:()=>downloads++}),'folder');
  assert.deepEqual([...saved.keys()],[files.jsonlName,files.wavName]);assert.equal(downloads,0);
});

test('Gesperrte Ordner-API fällt auf ein ZIP zurück; Dialogabbruch startet keinen Download',async()=>{
  const files={wav:new Blob(['wav']),jsonl:new Blob(['jsonl']),wavName:`${exportGuid}.wav`,jsonlName:`${exportGuid}.jsonl`};
  const downloads=[];
  assert.equal(await saveSegmentPair(files,{picker:async()=>{throw new DOMException('Nicht erlaubt','SecurityError');},download:(blob,name)=>downloads.push(name)}),'zip');
  assert.deepEqual(downloads,[`${exportGuid}.zip`]);
  await assert.rejects(saveSegmentPair(files,{picker:async()=>{throw new DOMException('Abgebrochen','AbortError');},download:(blob,name)=>downloads.push(name)}),/Abgebrochen/);
  assert.equal(downloads.length,1);
});

test('Schreibfehler entfernt bereits angelegte Dateien best effort',async()=>{
  const files={wav:new Blob(['wav']),jsonl:new Blob(['jsonl']),wavName:`${exportGuid}.wav`,jsonlName:`${exportGuid}.jsonl`};
  const removed=[];
  const directory={
    getFileHandle:async name=>({createWritable:async()=>({write:async()=>{if(name===files.wavName)throw new Error('Speicher voll');},close:async()=>{},abort:async()=>{}})}),
    removeEntry:async name=>removed.push(name)
  };
  await assert.rejects(saveSegmentPair(files,{picker:async()=>directory}),/Speicher voll/);
  assert.deepEqual(removed,[files.wavName,files.jsonlName]);
});
test('Segment in zwei getrennte Zeitbereiche teilen',()=>{const s=makeSegment(0,15);const pieces=splitSegment([s],s.id,7);assert.equal(pieces.length,2);assert.equal(pieces[0].end,7);assert.equal(pieces[1].start,7);});
test('Teilung nahe Rand wird abgewiesen',()=>{const s=makeSegment(0,15);assert.throws(()=>splitSegment([s],s.id,0.1),/mindestens/);});
test('Nur direkt benachbarte Segmente verbinden',()=>{const a=makeSegment(0,5),b=makeSegment(5,10);assert.equal(mergeSegments([a,b],a.id,b.id)[0].end,10);const c=makeSegment(11,16);assert.throws(()=>mergeSegments([a,c],a.id,c.id),/benachbarte/);});
test('Überlappende Grenzen werden nicht zugelassen',()=>{const a=makeSegment(0,5),b=makeSegment(5,10);assert.match(validateBounds(4,10,10,[a,b],b.id),/überschneiden/);});
test('Segmenttexte werden in Audio-Reihenfolge verknüpft',()=>{const a={...makeSegment(0,5),transcript:'eins'},b={...makeSegment(5,10),transcript:'zwei'};assert.equal(joinedTranscript([b,a]),'eins\n\nzwei');});

function syntheticAudio(duration,pauses=[],rate=1000,channels=1){
  const length=Math.round(duration*rate);
  const data=Array.from({length:channels},(_,channel)=>Float32Array.from({length},(_,i)=>{
    const level=pauses.some(([a,b])=>i/rate>=a&&i/rate<b)?0.001:0.2;
    return channel%2?-level:level;
  }));
  return {sampleRate:rate,length,duration:length/rate,numberOfChannels:channels,getChannelData:i=>data[i]};
}

test('Pausenschnitt ist relativ zum vorherigen Schnitt und deckt das ganze Original ab',async()=>{
  const buffer=syntheticAudio(65,[[23.5,24.5],[49.5,50.5]]);
  const before=buffer.getChannelData(0).slice();const segments=await segmentAudio(buffer);
  assert.deepEqual(segments.map(s=>[s.start,s.end]),[[0,24],[24,50],[50,65]]);
  assert.deepEqual(buffer.getChannelData(0),before);
  assert.equal(new Set(segments.map(s=>s.id)).size,3);
});

test('Keine Pause, gleichmäßiges Rauschen und gegenphasige Kanäle verwenden Rückfall',async()=>{
  const buffer=syntheticAudio(65,[],1000,2);
  assert.deepEqual((await segmentAudio(buffer)).map(s=>s.end),[25,50,65]);
  for(const channel of [0,1])buffer.getChannelData(channel).fill(channel?-.03:.03);
  assert.deepEqual((await segmentAudio(buffer)).map(s=>s.end),[25,50,65]);
});

test('Kandidaten: Nähe zu 25, dann längere Pause, dann frühere Mitte',async()=>{
  const nearest=await segmentAudio(syntheticAudio(60,[[20.5,21.5],[25.5,26.5],[27.5,28.5]]));
  assert.equal(nearest[0].end,26);
  const longer=await segmentAudio(syntheticAudio(60,[[23.8,24.2],[25.5,26.5]]));assert.equal(longer[0].end,26);
  const earlier=await segmentAudio(syntheticAudio(60,[[23.5,24.5],[25.5,26.5]]));assert.equal(earlier[0].end,24);
});

test('Fensterränder beschränken Mittelpunkte, nicht die erfasste Pause',async()=>{
  for(const midpoint of [20,25,29]){
    const parts=await segmentAudio(syntheticAudio(65,[[midpoint-.5,midpoint+.5]]));assert.equal(parts[0].end,midpoint);
  }
  const long=await segmentAudio(syntheticAudio(70,[[19,43]]));assert.equal(long[0].end,25);
  const short=await segmentAudio(syntheticAudio(60,[[24.9,25.1]]));assert.equal(short[0].end,25);
});

test('Kurze Reste, exakte Obergrenze und mehrere Sampleraten verlieren kein Audio',async()=>{
  for(const rate of [1000,44100,48000])for(const duration of [.01,.19,20,25,29,29.02,58,61.123]){
    const buffer=syntheticAudio(duration,[],rate);
    const parts=await segmentAudio(buffer);assert.equal(parts[0].start,0);assert.equal(parts.at(-1).end,buffer.length/rate);
    for(let i=0;i<parts.length;i++){assert.ok(parts[i].end>parts[i].start);assert.ok(parts[i].end-parts[i].start<=29+1e-9);if(i)assert.equal(parts[i-1].end,parts[i].start);}
    if(duration<=29)assert.equal(parts.length,1);
  }
});

test('Kandidat mit Kleinstrest wird verworfen und vollständig stille Aufnahme bleibt erhalten',async()=>{
  const buffer=syntheticAudio(29.02,[[28.96,29.02]]);
  const analysis=await analyzeEnergy(buffer,()=>{},()=>true);
  // A full qualifying pause ending at the file edge would leave less than 0.2 s.
  analysis.energy.fill(.2);analysis.energy.fill(.001,1434);
  assert.equal(chooseSegmentEnd(analysis,0,buffer.length,buffer.sampleRate,buffer.length),25000);
  const silent=syntheticAudio(83);silent.getChannelData(0).fill(0);
  const parts=await segmentAudio(silent);validateSegmentList(parts,83);assert.equal(parts.at(-1).end,83);
});

test('Ungültige Samples und invalidierter Job liefern keine Segmentliste',async()=>{
  const broken=syntheticAudio(40);broken.getChannelData(0)[100]=NaN;
  await assert.rejects(segmentAudio(broken),/ungültige Audiodaten/);
  await assert.rejects(segmentAudio(syntheticAudio(65),{isCurrent:()=>false}),/verworfen/);
});

test('Neue Grenzen und Verbinden halten 29 s ein; kurze unveränderte Texte bleiben editierbar',()=>{
  assert.match(validateBounds(0,29.01,40),/29 Sekunden/);
  assert.throws(()=>mergeSegments([makeSegment(0,20),makeSegment(20,30)],'missing','other'));
  const a=makeSegment(0,20),b=makeSegment(20,30);
  assert.throws(()=>mergeSegments([a,b],a.id,b.id),/29 Sekunden/);
  const short=makeSegment(0,.01);assert.equal(validateBounds(0,.01,.01,[short],short.id),null);
  assert.match(validateBounds(0,.01,10),/mindestens/);
  assert.throws(()=>validateSegmentList([a,{...a}],40),/metadaten/);
  assert.throws(()=>splitSegment([a],a.id,NaN),/Teilung/);
});

test('Alte und beschädigte Vorbereitungsmetadaten können keine Segmentierung erzwingen',()=>{
  const segments=[makeSegment(0,40)];
  assert.equal(normalizeSegmentation(undefined,segments,40).state,'legacy');
  assert.equal(normalizeSegmentation({state:'ready',version:9},segments,40).state,'legacy');
  assert.equal(normalizeSegmentation({state:'pending',version:1,min:20,target:25,max:29},segments,40).state,'legacy');
  assert.equal(normalizeSegmentBackup({audioId:'other',segments,savedAt:'test'},'current',40),null);
});

test('Ungültige und zu lange Modellbereiche scheitern vor einem Download',async()=>{
  const buffer=syntheticAudio(65);
  await assert.rejects(transcribeRange(buffer,0,30),/29 Sekunden/);
  await assert.rejects(transcribeRange(buffer,0,NaN),/gültiger Audiobereich/);
  await assert.rejects(transcribeRange(buffer,60,66),/gültiger Audiobereich/);
});

test('Altbereiche behalten nicht samplegenaue Außengrenzen und gewollte Lücken',async()=>{
  const ranges=[{start:50.1234567,end:95.9876543},{start:.1234567,end:40.9876543}];
  const parts=await segmentAudio(syntheticAudio(100,[],44100),{ranges});
  assert.equal(parts[0].start,ranges[1].start);
  assert.equal(parts[1].end,ranges[1].end);
  assert.equal(parts[2].start,ranges[0].start);
  assert.equal(parts.at(-1).end,ranges[0].end);
  validateSegmentList(parts,100);
});
