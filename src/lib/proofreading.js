/**
 * @id LOP-MOD-0015
 * @description Reine historische Regelprüfung und zentraler Korrekturvalidator. Aktive Whistle-Prüfung übernimmt aus checkText nur Interpunktionsregeln; keine juristische Inhaltsbewertung.
 * @sideEffects Keine Änderung der Eingabelisten oder Originalaudiodaten; neue Segmente erhalten Laufzeit-UUIDs.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
  * @related LOP-DATA-0002
 */
/** Transparent deterministic baseline, not a professional full language checker. */
const rules = [
  {re:/\bhatt\b/gi, replace:'hat', type:'Rechtschreibung', note:'Schreibweise des Verbs „haben“.'},
  {re:/\bnich\b/gi, replace:'nicht', type:'Rechtschreibung', note:'Fehlender Endbuchstabe.'},
  {re:/\bwiederspruch\b/gi, replace:'Widerspruch', type:'Rechtschreibung', note:'Korrekte Schreibweise des Begriffs.'},
  {re:/\bstatsanwalt\b/gi, replace:'Staatsanwalt', type:'Rechtschreibung', note:'Korrekte Behördenbezeichnung.'},
  {re:/\bstaatsanwaltshaft\b/gi, replace:'Staatsanwaltschaft', type:'Rechtschreibung', note:'Korrekte Behördenbezeichnung.'},
  {re:/\bprotokol\b/gi, replace:'Protokoll', type:'Rechtschreibung', note:'Doppeltes l.'},
  {re:/\brechtssprechung\b/gi, replace:'Rechtsprechung', type:'Rechtschreibung', note:'Korrekte Schreibweise.'},
  {re:/\bwier\b/gi, replace:'wir', type:'Rechtschreibung', note:'Korrekte Schreibweise.'},
  {re:/\bseid dem\b/gi, replace:'seit dem', type:'Grammatik', note:'Zeitliche Angabe mit „seit“.'},
  {re:/\bdas dass\b/gi, replace:'dass das', type:'Grammatik', note:'Mögliche Verwechslung von Artikel und Konjunktion – Kontext überprüfen.'},
  {re:/ {2,}/g, replace:' ', type:'Interpunktion', note:'Mehrfache Leerzeichen reduzieren.'},
  {re:/\s+([,;:.!?])/g, replace:m=>m.trimStart(), type:'Interpunktion', note:'Leerzeichen vor dem Satzzeichen entfernen.'},
  {re:/,{2,}/g, replace:',', type:'Interpunktion', note:'Doppelte Kommas entfernen.'},
  {re:/\.{2}(?!\.)/g, replace:'.', type:'Interpunktion', note:'Doppelten Punkt entfernen.'},
  {re:/([,;:.!?])(?=[A-Za-zÄÖÜäöüß])/g, replace:m=>`${m} `, type:'Interpunktion', note:'Leerzeichen nach dem Satzzeichen ergänzen.'},
  {re:/\b(und|oder) ,/gi, replace:m=>m.replace(' ,', ','), type:'Interpunktion', note:'Überflüssiges Leerzeichen entfernen.'},
];

/**
 * @id LOP-FN-0065
 * @description Passt Ersatzwort an vollständig großgeschriebenes oder initial großgeschriebenes Original an.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {string} match - Nichtleeres Originalwort.
 * @param {string} replacement - Vorgeschlagene Ersatzschreibweise.
 * @returns {string} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0002
 */
function matchCase(match, replacement) {
  if (match === match.toUpperCase()) return replacement.toUpperCase();
  if (match.charAt(0) === match.charAt(0).toUpperCase()) return replacement.charAt(0).toUpperCase()+replacement.slice(1);
  return replacement;
}

/**
 * @id LOP-FN-0066
 * @description Ermittelt historische Rechtschreib-/Formatregeln und möglichen Satzabschluss. Sortiert Fundstellen und verwirft Überlappungen; aktive Engine filtert anschließend auf Interpunktion.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {string} text - Originaltext, wird nicht verändert.
 * @param {number} [revision=0] - Revision für alle Vorschläge.
 * @returns {Correction[]} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0002
 */
export function checkText(text, revision = 0) {
  if (!text?.trim()) return [];
  const proposed=[];
  for (const [r,rule] of rules.entries()) for (const found of text.matchAll(rule.re)) {
    const original=found[0];
    const replacement=typeof rule.replace === 'function' ? rule.replace(original) : matchCase(original, rule.replace);
    if (original !== replacement) proposed.push({id:`${revision}_${r}_${found.index}`, revision, start:found.index, end:found.index+original.length, original, replacement, type:rule.type, note:rule.note});
  }
  // Conservative punctuation check: only clear sentence endings; no guessed legal commas.
  if (text.trim().length > 3 && !/[.!?…]$/.test(text.trim())) {
    const at = text.trimEnd().length;
    proposed.push({id:`${revision}_end`, revision, start:at, end:at, original:'', replacement:'.', type:'Interpunktion', note:'Möglicher fehlender Satzabschluss; bitte Sinnzusammenhang prüfen.'});
  }
  proposed.sort((a,b)=>a.start-b.start || b.end-a.end);
  const result=[];let lastEnd=-1;
  for(const p of proposed) if (p.start>=lastEnd && !result.some(q=>q.start===p.start)) { result.push(p);lastEnd=p.end; }
  return result;
}

/**
 * @id LOP-FN-0067
 * @description Validiert alle gewählten Vorschläge vor jeder Ersetzung: Revision, sichere Ganzzahlpositionen, Originalausschnitt und Überlappung. Ersetzt von hinten nach vorne; wirft bei verletztem Vertrag.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0003
 * @invariant LOP-RULE-0006
 * @param {string} text - Aktueller Dokumenttext.
 * @param {number} revision - Aktuelle Dokumentrevision.
 * @param {Correction[]} corrections - Gewählte Vorschläge aus derselben Revision.
 * @returns {string} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0002
  * @throws {Error} Veraltete Revision, ungültige Position, veränderter Originaltext oder Überlappung.
 * @example
 * applyCorrections("hatt", 1, [{revision:1,start:0,end:4,original:"hatt",replacement:"hat"}]); // "hat"
 */
export function applyCorrections(text, revision, corrections) {
  const sorted=[...corrections].sort((a,b)=>a.start-b.start || a.end-b.end);
  for(let i=0;i<sorted.length;i++) {
    const c=sorted[i];
    if(c.revision!==revision) throw new Error('Die Prüfung ist veraltet. Bitte den Text erneut prüfen.');
    if(!Number.isSafeInteger(c.start) || !Number.isSafeInteger(c.end) || c.start<0 || c.end>text.length || c.start>c.end) throw new Error('Ungültige Textposition.');
    if(text.slice(c.start,c.end)!==c.original) throw new Error('Die Textstelle wurde verändert. Bitte erneut prüfen.');
    if(i && sorted[i-1].end>c.start) throw new Error('Überlappende Korrekturen.');
  }
  return sorted.reverse().reduce((val,c)=>val.slice(0,c.start)+c.replacement+val.slice(c.end),text);
}
