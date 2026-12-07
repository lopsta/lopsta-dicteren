/**
 * @id LOP-MOD-0016
 * @description Nichtdestruktive Segmentoperationen mit präzisen Sekundenwerten, 29-s-Grenze und kompatibler Prüfung optionaler Segmentierungsmetadaten. Originalaudio bleibt unverändert.
 * @sideEffects Keine Änderung der Eingabelisten oder Originalaudiodaten; neue Segmente erhalten Laufzeit-UUIDs.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
  * @related LOP-DATA-0001
 */
/** Non-destructive segment editing: all times point into the original master audio. */
export const MAX_SEGMENT_SECONDS = 29;
export const SEGMENTATION_SETTINGS = Object.freeze({version:1,min:20,target:25,max:MAX_SEGMENT_SECONDS});

/**
 * @id LOP-FN-0068
 * @description Konvertiert eine Zahl bzw. Zahlzeichenfolge und rundet auf Hundertstelsekunden; ungültige Eingabe bleibt NaN.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {number|string} v - Zeitwert in Sekunden.
 * @returns {number} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0001
 */
export const seconds = (v) => Math.round(Number(v) * 100) / 100;

/**
 * @id LOP-FN-0069
 * @description Erzeugt eine Segmentdefinition mit UUID, ungerundeten Sekundenwerten und leerem Transkript. Grenzen werden durch die aufrufende Operation geprüft.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine Änderung der Eingabelisten oder Originalaudiodaten; neue Segmente erhalten Laufzeit-UUIDs.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {number} start - Beginn in Sekunden.
 * @param {number} end - Ende in Sekunden.
 * @param {number} [index=1] - Nummer für den Standardtitel.
 * @returns {Segment} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0001
  * @example
 * makeSegment(0, 12.5, 1); // neues Segment über 12,5 Sekunden
 */
export function makeSegment(start, end, index = 1) {
  return { id: crypto.randomUUID?.() || `seg-${Date.now()}-${Math.random()}`, title: `Segment ${index}`, start: Number(start), end: Number(end), transcript: '', transcriptStatus: 'idle' };
}

/**
 * @id LOP-FN-0070
 * @description Prüft präzise Zeiten, Aufnahmegrenzen, Überlappung und maximal 29 s. Neue/geänderte Grenzen verlangen 0,2 s Mindestdauer; unveränderte kurze oder lange Altbereiche dürfen im Text bearbeitet werden. Reine Rechentoleranz 1e-9 s.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {number} start - Beginn in Sekunden.
 * @param {number} end - Exklusives Ende in Sekunden.
 * @param {number} duration - Gesamtdauer in Sekunden.
 * @param {Segment[]} [segments=[]] - Vorhandene Segmente.
 * @param {string|null} [excludeId=null] - Beim Bearbeiten auszunehmendes Segment.
 * @returns {string|null} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0001
 */
export function validateBounds(start, end, duration, segments = [], excludeId = null) {
  const s = Number(start), e = Number(end);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return 'Ungültige Zeitangabe.';
  if (s < 0 || e > duration + 1e-9 || e <= s) return 'Das Segment muss innerhalb der Aufnahme liegen.';
  const old = segments.find(x => x.id === excludeId);
  const unchanged = old && old.start === s && old.end === e;
  if (!unchanged && e - s > MAX_SEGMENT_SECONDS + 1e-9) return 'Ein Segment darf höchstens 29 Sekunden lang sein.';
  if (!unchanged && e - s < 0.2 - 1e-9) return 'Das Segment muss mindestens 0,2 Sekunden lang sein.';
  if (segments.some(x => x.id !== excludeId && s < x.end - 1e-9 && e > x.start + 1e-9)) return 'Segmente dürfen sich nicht überschneiden.';
  return null;
}

/**
 * @id LOP-FN-0071
 * @description Teilt an einer gerundeten endlichen Position; beide Texte werden geleert. Linke ID bleibt, rechte ist neu. Lange Altbereiche dürfen schrittweise manuell verkleinert werden; normale Segmente werden niemals länger.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine Änderung der Eingabelisten oder Originalaudiodaten; neue Segmente erhalten Laufzeit-UUIDs.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {Segment[]} items - Unveränderte Ausgangsliste.
 * @param {string} id - Laufzeit-ID des Segments.
 * @param {number} position - Teilungspunkt in Sekunden; muss endlich sein.
 * @returns {Segment[]} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0001
  * @throws {Error} Segment fehlt oder Teilung liegt zu nahe an einer Grenze.
 */
export function splitSegment(items, id, position) {
  const found = items.find(s => s.id === id);
  if (!found) throw new Error('Segment nicht gefunden.');
  const p = seconds(position);
  if (!Number.isFinite(p) || p <= found.start + 0.2 || p >= found.end - 0.2) throw new Error('Teilung muss mindestens 0,2 Sekunden von beiden Segmentgrenzen entfernt sein.');
  const left = { ...found, end: p, transcript: '', transcriptStatus: 'idle' };
  const right = { ...makeSegment(p, found.end, items.length + 1), title: `${found.title} (2)` };
  return items.flatMap(s => s.id === id ? [left, right] : [s]);
}

/**
 * @id LOP-FN-0072
 * @description Verbindet zwei unmittelbar angrenzende Segmente bis insgesamt 29 s; Rechentoleranz 1e-9 s. Linke ID bleibt, Texte werden verbunden; done nur bei zwei nichtleeren Texten.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {Segment[]} items - Ausgangsliste.
 * @param {string} firstId - Erste Laufzeit-ID.
 * @param {string} secondId - Zweite Laufzeit-ID.
 * @returns {Segment[]} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0001
  * @throws {Error} Segmente fehlen, sind identisch oder nicht benachbart.
 */
export function mergeSegments(items, firstId, secondId) {
  const first = items.find(s => s.id === firstId);
  const second = items.find(s => s.id === secondId);
  if (!first || !second || first.id === second.id) throw new Error('Bitte zwei verschiedene Segmente wählen.');
  const [a, b] = [first, second].sort((x,y) => x.start - y.start);
  if (Math.abs(a.end - b.start) > 1e-9) throw new Error('Nur unmittelbar benachbarte Segmente lassen sich verbinden.');
  if (b.end - a.start > MAX_SEGMENT_SECONDS + 1e-9) throw new Error('Verbundene Segmente dürfen höchstens 29 Sekunden lang sein.');
  const merged = { ...a, end: b.end, transcript: [a.transcript, b.transcript].filter(Boolean).join(' ').trim(), transcriptStatus: a.transcript && b.transcript ? 'done' : 'idle' };
  return items.filter(s => s.id !== a.id && s.id !== b.id).concat(merged).sort((x,y) => x.start-y.start);
}

/**
 * @id LOP-FN-0073
 * @description Sortiert eine Kopie nach Startzeit, trimmt Segmenttexte und verbindet nichtleere Texte durch zwei Zeilenumbrüche.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {Segment[]} segments - Liste mit string-transcript je Segment.
 * @returns {string} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0001
 */
export function joinedTranscript(segments) {
  return [...segments].sort((a,b)=>a.start-b.start).map(s=>s.transcript.trim()).filter(Boolean).join('\n\n');
}

/**
 * @id LOP-FN-0074
 * @description Formatiert nichtnegative Zeit als Minuten:Sekunden, optional mit abgeschnittener Zehntelsekunde. Nichtendliche Werte werden als null Sekunden angezeigt.
 * @precondition Typen, Einheiten und Grenzbedingungen gemäß Parametern; kein Browserzustand erforderlich.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0002
 * @invariant LOP-RULE-0006
 * @param {number} value - Zeit in Sekunden.
 * @param {boolean} [decimals=false] - Zehntelsekunde anzeigen.
 * @returns {string} Ergebnis gemäß beschriebenem Vertrag.
  * @related LOP-DATA-0001
 */
export function formatTime(value, decimals = false) {
  const v = Number.isFinite(value) ? Math.max(0, value) : 0;
  const min = String(Math.floor(v / 60)).padStart(2,'0');
  const sec = String(Math.floor(v % 60)).padStart(2,'0');
  return `${min}:${sec}${decimals ? '.' + String(Math.floor((v % 1) * 10)) : ''}`;
}

/**
 * @id LOP-FN-0113
 * @description Prüft IDs, Texte, endliche positive Bereiche, Aufnahmegrenzen und Überlappung; optional dürfen lange Altbereiche erhalten bleiben. Leere Liste ist gültig; Rechentoleranz 1e-9 s.
 * @precondition Dauer in Sekunden; vollständige Segmentobjekte.
 * @sideEffects Keine; Eingaben bleiben unverändert.
 * @invariant LOP-RULE-0002
 * @param {Segment[]} items - Zu prüfende Liste.
 * @param {number} duration - Originaldauer.
 * @param {boolean} [allowLong=false] - Ausschließlich für Altbestand und dessen Sicherung.
 * @returns {void} Wirft bei ungültigen Metadaten.
 * @throws {Error} Struktur, Grenzen oder Eindeutigkeit verletzt.
 */
export function validateSegmentList(items,duration,allowLong=false){
  if(!Array.isArray(items)||!Number.isFinite(duration)||duration<=0)throw new Error('Ungültige Segmentmetadaten.');
  const ids=new Set();let end=0;
  for(const s of [...items].sort((a,b)=>a?.start-b?.start)){
    if(!s||typeof s.id!=='string'||!s.id||ids.has(s.id)||typeof s.title!=='string'||typeof s.transcript!=='string'||!['idle','done'].includes(s.transcriptStatus))throw new Error('Ungültige Segmentmetadaten.');
    if(!Number.isFinite(s.start)||!Number.isFinite(s.end)||s.start<0||s.end<=s.start||s.end>duration+1e-9||s.start<end-1e-9)throw new Error('Segmentgrenzen liegen außerhalb der Aufnahme oder überschneiden sich.');
    if(!allowLong&&s.end-s.start>MAX_SEGMENT_SECONDS+1e-9)throw new Error('Ein Segment darf höchstens 29 Sekunden lang sein.');
    ids.add(s.id);end=s.end;
  }
}

/**
 * @id LOP-FN-0114
 * @description Liest nur bekannte konsistente Vorbereitungsstände. Fehlende/unbekannte Angaben oder pending mit bearbeiteter Liste gelten als Altbestand; Inhalte werden nicht neu segmentiert.
 * @precondition Segmentliste und Dauer wurden vom Aufrufer gelesen.
 * @sideEffects Keine.
 * @invariant LOP-RULE-0005
 * @param {?SegmentationState} value - Optional gespeicherter Stand.
 * @param {Segment[]} segments - Vorhandene Liste.
 * @param {number} duration - Gespeicherte Dauer.
 * @returns {SegmentationState} Neues normalisiertes Metadatenobjekt.
 */
export function normalizeSegmentation(value,segments,duration){
  if(value?.version===1&&value.min===20&&value.target===25&&value.max===29){
    if(value.state==='pending'&&segments.length===0)return {...SEGMENTATION_SETTINGS,state:'pending'};
    if(value.state==='ready'){
      try{validateSegmentList(segments,duration);return {...SEGMENTATION_SETTINGS,state:'ready'};}catch{ /* Preserve as legacy. */ }
    }
  }
  return {...SEGMENTATION_SETTINGS,state:'legacy'};
}

/**
 * @id LOP-FN-0115
 * @description Prüft optionale Sicherung gegen Audio-ID und Originaldauer; gültige Daten werden kopiert. Ungültige Sicherungen liefern null, der Aufrufer meldet dies sichtbar.
 * @precondition Originalmetadaten verfügbar.
 * @sideEffects Keine.
 * @invariant LOP-RULE-0005
 * @param {?SegmentBackup} value - Persistierte Sicherung.
 * @param {string} audioId - Zugehörige Aufnahme.
 * @param {number} duration - Originaldauer.
 * @returns {?SegmentBackup} Validierte Kopie oder null.
 */
export function normalizeSegmentBackup(value,audioId,duration){
  if(!value||value.audioId!==audioId||typeof value.savedAt!=='string')return null;
  try{validateSegmentList(value.segments,duration,true);}catch{return null;}
  return {audioId,savedAt:value.savedAt,segments:value.segments.map(s=>({...s})),selectedId:value.selectedId,segmentation:normalizeSegmentation(value.segmentation,value.segments,duration)};
}
