import test from 'node:test';import assert from 'node:assert/strict';
import {checkText,applyCorrections} from '../src/lib/proofreading.js';
test('Rechtschreibung, Interpunktion und Leerzeichen werden erkannt und tatsächlich korrigiert',()=>{
 const t='Er hatt gesagt,dass es nich stimmt,,  ';const c=checkText(t,5);
 assert.ok(c.some(x=>x.type==='Rechtschreibung'));assert.ok(c.some(x=>x.type==='Interpunktion'));
 const next=applyCorrections(t,5,c);assert.match(next,/hat gesagt, dass es nicht stimmt,/);assert.notEqual(next,t);
});
test('Revision schützt bereits bearbeitete Texte',()=>{const t='Er hatt Zeit.';const c=checkText(t,2);assert.throws(()=>applyCorrections(t,3,c),/veraltet/);});
test('Originaltext wird vor Übernahme geprüft',()=>{const c=checkText('Er hatt Zeit.',1);assert.throws(()=>applyCorrections('Er hat Zeit. ',1,c),/verändert/);});
test('Eine einzelne Auswahl wirkt allein',()=>{const t='hatt und nich.';const c=checkText(t,1);assert.equal(applyCorrections(t,1,[c[0]]),'hat und nich.');});
test('Satzschluss lässt sich als Einfügung anwenden',()=>{const t='Ein kurzer Satz';const c=checkText(t,4);assert.equal(applyCorrections(t,4,c),'Ein kurzer Satz.');});
test('Verschachtelte Korrekturen werden abgewiesen',()=>{const t='abcdef';const c=[{revision:1,start:0,end:3,original:'abc',replacement:'A'},{revision:1,start:2,end:4,original:'cd',replacement:'B'}];assert.throws(()=>applyCorrections(t,1,c),/Überlappende/);});
