/**
 * @id LOP-MOD-0017
 * @description Reine Adapter zwischen nspell/Tokenklassifikation und positionsgebundenen Korrekturvorschlägen. UTF-16-Positionen beziehen sich auf das unveränderte Original.
 * @sideEffects Keine Änderung der Eingabelisten oder Originalaudiodaten; neue Segmente erhalten Laufzeit-UUIDs.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
  * @related LOP-DATA-0002 LOP-DATA-0009 LOP-DATA-0010
 */
/**
 * Whistle-Diktierstudio-Prüfung, an das revisionsgebundene v002-Dokumentmodell angepasst.
 * Reine Funktionen: ohne Browser, React oder Modell-Downloads testbar.
 * Die Vorschläge verändern das Dokument NICHT. Nur applyCorrections wird committen.
 */
import {checkText} from './proofreading.js';

/** Wie im Whistle-Quelltext: deutsche Wörter und Bindestrich-/Apostrophverbindungen. */
const WORD = /[\p{L}ÄÖÜäöüß]+(?:[-’'][\p{L}]+)*/gu;


/**
 * @id LOP-FN-0075
 * @description Prüft alle Wörter; liefert bis zu fünf eindeutige Alternativen und auch unbekannte Wörter ohne Alternative. Maximal limit Fundstellen; ohne Alternative bleibt replacement gleich original.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {string} text - Unverändertes Original.
 * @param {number} revision - Dokumentrevision.
 * @param {Dictionary} dictionary - Initialisiertes Wörterbuch; bei fehlenden Methoden Fehler.
 * @param {number} [limit=150] - Positive Obergrenze der Fundstellen.
 * @returns {Correction[]} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0002 LOP-DATA-0009 LOP-DATA-0010
  * @throws {Error} Wörterbuchvertrag correct/suggest fehlt; Wörterbuchmethoden können ebenfalls werfen.
 */
export function spellingSuggestions(text, revision, dictionary, limit=150) {
  if (!dictionary || typeof dictionary.correct !== 'function' || typeof dictionary.suggest !== 'function') throw new Error('nspell-Wörterbuch nicht geladen.');
  const issues=[];
  for (const match of text.matchAll(WORD)) {
    const original=match[0];
    if (dictionary.correct(original)) continue;
    const suggestions=[...new Set(dictionary.suggest(original).filter(s=>typeof s==='string'&&s.length>0&&s!==original))].slice(0,5);
    issues.push({
      id:`whistle-spell:${revision}:${match.index}`,
      revision,start:match.index,end:match.index+original.length,
      original,suggestions,replacement:suggestions[0]||original,type:'Rechtschreibung',
      note:'Vorschlag aus dem deutschen Hunspell-Wörterbuch (nspell). Eigennamen und Fachbegriffe bitte überprüfen.'
    });
    if (issues.length>=limit) break;
  }
  return issues;
}

/** Beibehaltung der Zeichenpositionen im ORIGINAL, keine Normalisierung des Dokuments. */

/**
 * @id LOP-FN-0076
 * @description Gruppiert Nicht-Leerraumtokens in Abschnitte; normalisiert nur Modellinput und bewahrt Originalpositionen. maxWords muss positive Ganzzahl sein, sonst kein sicherer Schleifenfortschritt.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {string} text - Original einschließlich beliebiger Abstände.
 * @param {number} [maxWords=65] - Positive maximale Wortzahl.
 * @returns {PunctuationChunk[]} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0002 LOP-DATA-0009 LOP-DATA-0010
 */
export function punctuationChunks(text, maxWords=65) {
  const words=[...text.matchAll(/\S+/gu)].map(m=>({text:m[0],start:m.index,end:m.index+m[0].length}));
  const chunks=[];
  for(let i=0;i<words.length;i+=maxWords){
    const tokens=words.slice(i,i+maxWords);
    let from=0;
    const mapped=tokens.map(token=>{const entry={...token,relativeStart:from,relativeEnd:from+token.text.length};from+=token.text.length+1;return entry;});
    chunks.push({input:tokens.map(t=>t.text).join(' '),words:mapped});
  }
  return chunks;
}

const SIGNS=new Set(['.',',','?',':','-','!',';','O']);
/** Erhält die Token-Endpositionen und Labels aus der Whistle-Transformers.js-Pipeline. */

/**
 * @id LOP-FN-0077
 * @description Ordnet Modell-Endpositionen oder exakt sequenziell ausgerichtete Transformers.js-Worttokens Originalwörtern zu und wählt je Wort das unterstützte Label mit höchster Konfidenz. Ersetzt vorhandene abschließende Satzzeichen; O entfernt sie, fehlende Labels bleiben unverändert. Zitatklammern bleiben erhalten; Bindestrich wird Gedankenstrich.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {PunctuationChunk} chunk - Modellinput mit Positionszuordnung.
 * @param {Array<{end?:number,word?:string,entity?:string,entity_group?:string,score?:number}>} predictions - Modellausgabe; andere Labels/fehlende Positionen werden ignoriert, Nicht-Array wirft.
 * @param {number} revision - Dokumentrevision.
 * @returns {Correction[]} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0002 LOP-DATA-0009 LOP-DATA-0010
  * @throws {Error} Modellausgabe ist kein Array oder Worttokens sind nicht exakt ausrichtbar.
 */
export function punctuationSuggestionsFromPredictions(chunk,predictions,revision) {
  if (!Array.isArray(predictions)) throw new Error('Ungültige Ausgabe der Interpunktions-Engine.');
  const endings=new Map();
  let cursor=0;
  for (const prediction of predictions){
    let pos=Number(prediction?.end);
    if (!Number.isFinite(pos)) {
      if(typeof prediction?.word!=='string')continue;
      const token=prediction.word.replace(/^##/u,'').trim();
      if(!token)continue;
      while(/\s/u.test(chunk.input[cursor]||'')&&cursor<chunk.input.length)cursor++;
      if(chunk.input.slice(cursor,cursor+token.length)!==token)throw new Error('Modelltokens lassen sich nicht sicher dem Text zuordnen.');
      cursor+=token.length;pos=cursor;
    }
    const index=chunk.words.findIndex(w=>pos>w.relativeStart&&pos<=w.relativeEnd);
    if(index<0) continue;
    const lexicalEnd=chunk.words[index].relativeEnd-(chunk.words[index].text.match(/[.,?!:;…"'“”«»\])}]+$/u)?.[0].length||0);
    if(typeof prediction?.word==='string'&&pos!==lexicalEnd)continue;
    const label=String(prediction.entity??prediction.entity_group??'').replace(/^LABEL_/, '');
    if(!SIGNS.has(label)) continue;
    const score=Number(prediction.score) || 0;
    if(!endings.has(index)||score>endings.get(index).score) endings.set(index,{label,score});
  }
  const issues=[];
  for(const [index,{label,score}] of endings.entries()){
    const word=chunk.words[index];
    const suffix=word.text.match(/([.,?!:;…]+)(["'“”«»\])}]*)$/u);
    const closing=word.text.match(/["'“”«»\])}]+$/u)?.[0]||'';
    const original=suffix?.[1]||'';
    const at=word.end-closing.length-original.length;
    const replacement=label==='O'?'':label==='-'?' –':label;
    if(original===replacement)continue;
    issues.push({id:`whistle-punct:${revision}:${at}:${label}`,
      revision,start:at,end:at+original.length,original,replacement,
      type:'Interpunktion',note:`KI-Interpunktionsvorschlag (Whistle-Modell, Konfidenz ${Math.round(score*100)} %). Bitte den Sinnzusammenhang prüfen.`});
  }
  return issues;
}

/** V002-Formatregeln bleiben zusätzlich verfügbar (doppelte Satzzeichen, Abstände). */

/**
 * @id LOP-FN-0078
 * @description Filtert historische Regelvorschläge auf Interpunktion; keine zusätzlichen Rechtschreibregeln in der aktiven Engine.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {string} text - Originaltext.
 * @param {number} revision - Dokumentrevision.
 * @returns {Correction[]} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0002 LOP-DATA-0009 LOP-DATA-0010
 */
export function formattingSuggestions(text,revision){return checkText(text,revision).filter(x=>x.type==='Interpunktion');}


/**
 * @id LOP-FN-0079
 * @description Erkennt überlappende Bereiche und doppelte Einfügungen am selben Ort. Eine Einfügung genau an einer Bereichsgrenze ist erlaubt.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {Correction} a - Erster Vorschlag.
 * @param {Correction} b - Zweiter Vorschlag.
 * @returns {boolean} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0002 LOP-DATA-0009 LOP-DATA-0010
 */
export function correctionsConflict(a,b){
  if(a.start===a.end&&b.start===b.end)return a.start===b.start;
  if(a.start===a.end)return b.start<a.start&&a.start<b.end;
  if(b.start===b.end)return a.start<b.start&&b.start<a.end;
  return a.start<b.end&&b.start<a.end;
}
/** Vorrang: nspell, KI, dann v002-Formatregeln; nie kollidierende Änderungen zeigen. */

/**
 * @id LOP-FN-0080
 * @description Behält nichttriviale kollisionsfreie Vorschläge in Gruppenpriorität und sortiert das Resultat nach Position. Übliche Priorität: Wörterbuch, KI, Formatregeln.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {Correction[][]} groups - Vorschlagsgruppen in Prioritätsreihenfolge.
 * @returns {Correction[]} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0002 LOP-DATA-0009 LOP-DATA-0010
 */
export function consolidateSuggestions(groups){
  const retained=[];
  for(const item of groups.flat()){
    if(!item||item.original===item.replacement||retained.some(x=>correctionsConflict(x,item)))continue;
    retained.push(item);
  }
  return retained.sort((a,b)=>a.start-b.start||a.end-b.end);
}

/**
 * Nach Einzelübernahme die noch offenen Fundstellen positionsrichtig fortführen.
 * So ist kein zweiter KI-Modelldurchlauf pro angenommener Korrektur erforderlich.
 */

/**
 * @id LOP-FN-0081
 * @description Entfernt angenommene/kollidierende Vorschläge und verschiebt spätere Positionen um Längenänderungen. Setzt Revision neu; Legacy-IDs ohne Doppelpunktmuster bleiben textlich unverändert.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {Correction[]} items - Bisherige Vorschläge.
 * @param {Correction[]} accepted - Tatsächlich validierte und übernommene Änderungen.
 * @param {number} newRevision - Revision des resultierenden Dokuments.
 * @returns {Correction[]} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0002 LOP-DATA-0009 LOP-DATA-0010
 */
export function rebasePendingCorrections(items, accepted, newRevision) {
  const taken=new Set(accepted.map(x=>x.id));
  const byPosition=[...accepted].sort((a,b)=>a.start-b.start||a.end-b.end);
  return items.filter(item=>!taken.has(item.id)&&!accepted.some(a=>correctionsConflict(a,item))).map(item=>{
    let shift=0;
    for(const a of byPosition)if(a.end<=item.start)shift+=a.replacement.length-a.original.length;
    return {...item,revision:newRevision,start:item.start+shift,end:item.end+shift,
      id:item.id.replace(/:(\d+):/,`:${newRevision}:`)};
  }).sort((a,b)=>a.start-b.start||a.end-b.end);
}
