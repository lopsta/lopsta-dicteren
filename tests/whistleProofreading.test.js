import test from 'node:test';
import assert from 'node:assert/strict';
import {applyCorrections} from '../src/lib/proofreading.js';
import {
  spellingSuggestions,punctuationChunks,punctuationSuggestionsFromPredictions,
  formattingSuggestions,consolidateSuggestions,rebasePendingCorrections,correctionsConflict
} from '../src/lib/whistleProofreading.js';

const fakeDictionary={correct:word=>!['hatt','nich','Protokol'].includes(word),suggest:word=>({hatt:['hat'],nich:['nicht'],Protokol:['Protokoll']})[word]||[]};

test('nspell-Fundstellen bilden korrektes Original und Ersetzung ab',()=>{
  const text='Er hatt behauptet, es sei nich wahr.';
  const hits=spellingSuggestions(text,7,fakeDictionary);
  assert.equal(hits.length,2);
  assert.deepEqual(hits.map(x=>x.original),['hatt','nich']);
  assert.deepEqual(hits.map(x=>x.replacement),['hat','nicht']);
  assert.equal(applyCorrections(text,7,hits),'Er hat behauptet, es sei nicht wahr.');
});

test('fehlender Wörterbuchvorschlag erzeugt niemals eine Löschkorrektur',()=>{
  const engine={correct:()=>false,suggest:()=>[]};
  const hits=spellingSuggestions('Fachbegriff',2,engine);
  assert.equal(hits.length,1);
  assert.deepEqual(hits[0].suggestions,[]);
  assert.equal(applyCorrections('Fachbegriff',2,hits),'Fachbegriff');
});

test('Whistle-Interpunktion schneidet lange Texte in maximal 65 Wörter',()=>{
  const text=Array.from({length:140},(_,i)=>`Wort${i}`).join('  ');
  const chunks=punctuationChunks(text);
  assert.equal(chunks.length,3);
  assert.equal(chunks[0].words.length,65);
  assert.equal(chunks[2].words.length,10);
  assert.equal(text.slice(chunks[1].words[0].start,chunks[1].words[0].end),'Wort65');
});

test('Interpunktionsmodell-Kommavorhersage wird als positionsgebundene Einfügung übernommen',()=>{
  const text='Heute sagte er dass er kommt';
  const chunk=punctuationChunks(text)[0];
  const dass=chunk.words[3];
  const predictions=[{end:dass.relativeEnd,entity:',',score:0.95}];
  const items=punctuationSuggestionsFromPredictions(chunk,predictions,3);
  assert.equal(items.length,1);
  assert.equal(items[0].type,'Interpunktion');
  assert.equal(items[0].start,dass.end);
  assert.equal(items[0].original,'');
  assert.equal(items[0].replacement,',');
  assert.equal(applyCorrections(text,3,items),'Heute sagte er dass, er kommt');
});

test('vorhandene Interpunktion nicht durch KI doppeln',()=>{
  const text='Er kam, dann ging er.';
  const chunk=punctuationChunks(text)[0];
  const predictions=[{end:chunk.words[1].relativeEnd,entity:',',score:.99},{end:chunk.words[4].relativeEnd,entity:'.',score:.98}];
  assert.equal(punctuationSuggestionsFromPredictions(chunk,predictions,1).length,0);
});

test('nicht unterstützte Labels und fehlende Offsets werden ignoriert',()=>{
  const chunk=punctuationChunks('Das ist korrekt')[0];
  const predictions=[{end:chunk.words[0].relativeEnd,entity:'LABEL_0',score:1},{end:NaN,entity:'.',score:1}];
  assert.deepEqual(punctuationSuggestionsFromPredictions(chunk,predictions,1),[]);
});

test('alte Interpunktions-Formatregeln bleiben verfügbar',()=>{
  const text='Er sprach,,  dann ging er';
  const hits=formattingSuggestions(text,9);
  assert.ok(hits.some(x=>x.type==='Interpunktion'));
});

test('Wortkorrektur und Satzzeichen direkt hinter dem Wort werden gemeinsam übernommen',()=>{
  const text='Er hatt gesagt';
  const spelling=spellingSuggestions(text,10,fakeDictionary)[0];
  const chunk=punctuationChunks(text)[0];
  const punctuation=punctuationSuggestionsFromPredictions(chunk,[{end:chunk.words[1].relativeEnd,entity:',',score:.92}],10)[0];
  const items=consolidateSuggestions([[spelling],[punctuation]]);
  assert.equal(items.length,2);
  assert.equal(applyCorrections(text,10,items),'Er hat, gesagt');
});

test('Einzelübernahme verschiebt offene Interpunktionsvorschläge passend zur neuen Wortlänge',()=>{
  const text='Er hatt gesagt';
  const spelling=spellingSuggestions(text,10,fakeDictionary)[0];
  const chunk=punctuationChunks(text)[0];
  const punctuation=punctuationSuggestionsFromPredictions(chunk,[{end:chunk.words[1].relativeEnd,entity:',',score:.92}],10)[0];
  const corrected=applyCorrections(text,10,[spelling]);
  const remaining=rebasePendingCorrections([spelling,punctuation],[spelling],11);
  assert.equal(remaining.length,1);
  assert.equal(remaining[0].revision,11);
  assert.equal(remaining[0].start,punctuation.start-1);
  assert.equal(applyCorrections(corrected,11,remaining),'Er hat, gesagt');
});

test('einzeln angenommene Interpunktion erhält die folgenden Wortfundstellen',()=>{
  const text='er nich';
  const spelling=spellingSuggestions(text,6,fakeDictionary)[0];
  const chunk=punctuationChunks(text)[0];
  const punct=punctuationSuggestionsFromPredictions(chunk,[{end:chunk.words[0].relativeEnd,entity:',',score:1}],6)[0];
  const newText=applyCorrections(text,6,[punct]);
  const remaining=rebasePendingCorrections([spelling,punct],[punct],7);
  assert.equal(applyCorrections(newText,7,remaining),'er, nicht');
});

test('überlappende Vorschläge sind nicht gleichzeitig auswählbar',()=>{
  const a={start:1,end:3,original:'bc',replacement:'B'};
  const b={start:2,end:4,original:'cd',replacement:'C'};
  assert.equal(correctionsConflict(a,b),true);
  assert.equal(consolidateSuggestions([[a],[b]]).length,1);
});

test('Korrekturvorschläge verändern nicht schon bei der Prüfung den Quelltext',()=>{
  const text='Ein nich korrigierter Satz';
  spellingSuggestions(text,3,fakeDictionary);
  punctuationSuggestionsFromPredictions(punctuationChunks(text)[0],[],3);
  assert.equal(text,'Ein nich korrigierter Satz');
});

 test('bestehende Satzzeichen ersetzen und entfernen, wiederholte Prüfung bleibt stabil',()=>{
  const text='Hallo, Welt!';
  const chunk=punctuationChunks(text)[0];
  const hits=punctuationSuggestionsFromPredictions(chunk,[{end:chunk.words[0].relativeEnd,entity:'O',score:1},{end:chunk.words[1].relativeEnd,entity:'.',score:1}],4);
  assert.equal(applyCorrections(text,4,hits),'Hallo Welt.');
  const next=punctuationChunks('Hallo Welt.')[0];
  assert.deepEqual(punctuationSuggestionsFromPredictions(next,[{end:next.words[1].relativeEnd,entity:'.',score:1}],5),[]);
 });
 test('Alternativen bleiben eindeutig und wiederholte Wörter erhalten eigene Positionen',()=>{
  const hits=spellingSuggestions('xy xy',1,{correct:()=>false,suggest:()=>['ab','cd','ab','',null]});
  assert.deepEqual(hits.map(x=>x.start),[0,3]);
  assert.deepEqual(hits[0].suggestions,['ab','cd']);
  const pending=rebasePendingCorrections(hits,[{...hits[0],replacement:'lang'}],2);
  assert.equal(pending[0].start,5);
 });

test('Transformers.js ohne Offsets: Teilwörter, Wiederholungen und Satzzeichen sicher zuordnen',()=>{
 const text='Hallo, Hallo Welt!';const chunk=punctuationChunks(text)[0];
 const tokens=[['Hal','O'],['lo','O'],[',','O'],['Hallo',','],['Welt','.'],['!','O']].map(([word,entity])=>({word,entity,score:.99}));
 assert.equal(applyCorrections(text,1,punctuationSuggestionsFromPredictions(chunk,tokens,1)),'Hallo Hallo, Welt.');
 assert.throws(()=>punctuationSuggestionsFromPredictions(chunk,[{word:'anders',entity:'.'}],1),/zuordnen/);
});
