/**
 * @id LOP-MOD-0002
 * @description Syntaxbasierte Dokumentationsanalyse mit Babel: Bausteinerkennung, JSDoc-Metadaten, stabile Fingerabdrücke und Index. Liest Quellen, führt Anwendungscode niemals aus.
 * @sideEffects Liest Projektdateien bzw. Verzeichnisse; schreibt keine Dateien und führt Anwendung nicht aus.
 */
import {parse} from '@babel/parser';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {join,relative} from 'node:path';

export const ID_PATTERN=/\bLOP-(?:MOD|CMP|FN|ACT|DATA|FLOW|RULE|DOC|TEST)-\d{4}\b/g;

/**
 * @id LOP-FN-0001
 * @description Berechnet SHA-256 aus Text oder deterministisch übergebenem JSON-Wert.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Keine externen Zustandsänderungen; walk ruft die übergebene Besuchsfunktion auf, deren Wirkung der Aufrufer verantwortet.
 * @param {unknown} value - Zu analysierender bzw. zu schreibender Wert.
 * @returns {string} Ergebnis gemäß beschriebenem Vertrag.
 */
export function hash(value){return createHash('sha256').update(typeof value==='string'?value:JSON.stringify(value)).digest('hex');}

/**
 * @id LOP-FN-0002
 * @description Entfernt Positions-/Kommentar-/Parsermetadaten rekursiv; sortiert Objektschlüssel, erhält ausführbare Syntax.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Keine externen Zustandsänderungen; walk ruft die übergebene Besuchsfunktion auf, deren Wirkung der Aufrufer verantwortet.
 * @param {unknown} value - Zu analysierender bzw. zu schreibender Wert.
 * @returns {unknown} Ergebnis gemäß beschriebenem Vertrag.
 */
export function cleanAst(value){
  if(Array.isArray(value))return value.map(cleanAst);
  if(!value||typeof value!=='object')return value;
  const result={};
  for(const key of Object.keys(value).sort())if(!['start','end','loc','extra','comments','leadingComments','trailingComments','innerComments','tokens','errors'].includes(key))result[key]=cleanAst(value[key]);
  return result;
}

/**
 * @id LOP-FN-0003
 * @description Parst ESM-JavaScript einschließlich JSX; Syntaxfehler werden weitergereicht.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Keine externen Zustandsänderungen; walk ruft die übergebene Besuchsfunktion auf, deren Wirkung der Aufrufer verantwortet.
 * @param {string} source - JavaScript-/JSX-Quelltext.
 * @returns {Object} Ergebnis gemäß beschriebenem Vertrag.
  * @throws {Error} Ungültige JavaScript-/JSX-Syntax.
 */
export function parseSource(source){return parse(source,{sourceType:'module',plugins:['jsx'],attachComment:true});}

/**
 * @id LOP-FN-0004
 * @description Besucht Syntaxknoten mit Ahnenliste; ignoriert Kommentar- und Positionsmetadaten.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Keine externen Zustandsänderungen; walk ruft die übergebene Besuchsfunktion auf, deren Wirkung der Aufrufer verantwortet.
 * @param {Object} node - Aktueller Syntaxknoten.
 * @param {Function} visit - Besuchsfunktion mit Knoten und Ahnenliste.
 * @param {Object[]} [ancestors] - Äußere Syntaxknoten, standardmäßig leer.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 */
export function walk(node,visit,ancestors=[]){
  if(!node||typeof node!=='object')return;
  if(node.type)visit(node,ancestors);
  for(const [key,value] of Object.entries(node)){
    if(['loc','comments','leadingComments','trailingComments','innerComments','tokens'].includes(key))continue;
    if(Array.isArray(value))for(const child of value)walk(child,visit,[...ancestors,node]);
    else if(value&&typeof value==='object')walk(value,visit,[...ancestors,node]);
  }
}

/**
 * @id LOP-FN-0005
 * @description Ermittelt JS/JSX/MJS-Dateien rekursiv aus src und scripts plus Vite-Konfiguration in stabiler Reihenfolge.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Liest Projektdateien bzw. Verzeichnisse; schreibt keine Dateien und führt Anwendung nicht aus.
 * @param {string} root - Projektwurzel als Dateisystempfad.
 * @returns {string[]} Ergebnis gemäß beschriebenem Vertrag.
 */
export function sourceFiles(root){
  const files=[];
  
/**
 * @id LOP-FN-0006
 * @description Besucht Unterverzeichnisse und ergänzt JavaScript-Dateien zur äußeren Liste.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Liest Projektdateien bzw. Verzeichnisse; schreibt keine Dateien und führt Anwendung nicht aus.
 * @param {string} dir - Zu durchsuchendes Unterverzeichnis.
 * @returns {void} Kein Rückgabewert; Wirkung siehe Beschreibung.
 */
function scan(dir){for(const entry of readdirSync(join(root,dir),{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())scan(path);else if(/\.(?:js|jsx|mjs)$/.test(path))files.push(path.replaceAll('\\','/'));}}
  scan('src');scan('scripts');files.push('vite.config.js');return files.sort();
}

/**
 * @id LOP-FN-0007
 * @description Erkennt benannte Funktionen, useCallback-Funktionen, Objektmethoden/Redux-Aktionen und zugewiesene Ereignisfunktionen. Inline-Callbacks erben den äußeren Vertrag.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Keine externen Zustandsänderungen; walk ruft die übergebene Besuchsfunktion auf, deren Wirkung der Aufrufer verantwortet.
 * @param {Object} ast - Babel-Syntaxbaum.
 * @returns {Object[]} Ergebnis gemäß beschriebenem Vertrag.
 */
export function symbols(ast){
  const result=[];
  walk(ast,(node,ancestors)=>{
    let name,fn,anchor=node,kind='FN';
    const parent=ancestors.at(-1);
    if(node.type==='FunctionDeclaration'&&node.id){name=node.id.name;fn=node;if(parent?.type.startsWith('Export'))anchor=parent;}
    if(node.type==='VariableDeclarator'&&node.id.type==='Identifier'){
      let init=node.init;
      if(init?.type==='CallExpression'&&init.callee?.name==='useCallback')init=init.arguments[0];
      if(['ArrowFunctionExpression','FunctionExpression'].includes(init?.type)){name=node.id.name;fn=init;anchor=parent;if(ancestors.at(-2)?.type.startsWith('Export'))anchor=ancestors.at(-2);}
    }
    if(node.type==='ObjectMethod'){name=node.key.name||node.key.value;fn=node;kind=ancestors.some(x=>x.type==='ObjectProperty'&&x.key.name==='reducers')?'ACT':'FN';}
    if(node.type==='AssignmentExpression'&&['ArrowFunctionExpression','FunctionExpression'].includes(node.right.type)){
      name=node.left.type==='MemberExpression'?`${node.left.object.name}.${node.left.property.name}`:node.left.name;fn=node.right;anchor=parent?.type==='ExpressionStatement'?parent:node;
    }
    if(!fn||!name)return;
    if(/^[A-Z]/.test(name)&&kind==='FN')kind='CMP';
    const owners=ancestors.filter(x=>x.type==='FunctionDeclaration'||x.type==='VariableDeclarator').map(x=>x.id?.name).filter(Boolean);
    result.push({name,qualifiedName:[...owners,name].join('.'),kind,fn,anchor});
  });
  return result;
}

/**
 * @id LOP-FN-0008
 * @description Liest einzeilige JSDoc-Tags in Arrays; wiederholte Tags bleiben erhalten.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Keine externen Zustandsänderungen; walk ruft die übergebene Besuchsfunktion auf, deren Wirkung der Aufrufer verantwortet.
 * @param {string} comment - JSDoc-Kommentarinhalt.
 * @returns {Object} Ergebnis gemäß beschriebenem Vertrag.
 */
export function tags(comment){
  const result={};
  for(const line of comment.split('\n')){const match=line.match(/^\s*\*?\s*@([A-Za-z]+)\s*(.*)$/);if(match)(result[match[1]]??=[]).push(match[2].trim());}
  return result;
}

/**
 * @id LOP-FN-0009
 * @description Filtert echte JSDoc-Kommentarblöcke und liest deren Tags.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Keine externen Zustandsänderungen; walk ruft die übergebene Besuchsfunktion auf, deren Wirkung der Aufrufer verantwortet.
 * @param {Object} ast - Babel-Syntaxbaum.
 * @returns {Object[]} Ergebnis gemäß beschriebenem Vertrag.
 */
export function docBlocks(ast){return (ast.comments||[]).filter(c=>c.type==='CommentBlock'&&c.value.startsWith('*')).map(c=>({...c,tags:tags(c.value)}));}

/**
 * @id LOP-FN-0010
 * @description Liest Parameternamen einschließlich Defaults/Rest; Destrukturierung erhält positionsbezogenen Platzhalter.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Keine externen Zustandsänderungen; walk ruft die übergebene Besuchsfunktion auf, deren Wirkung der Aufrufer verantwortet.
 * @param {Object} node - Aktueller Syntaxknoten.
 * @param {number} index - Nullbasierter Parameterindex für Destrukturierungsplatzhalter.
 * @returns {string} Ergebnis gemäß beschriebenem Vertrag.
 */
export function parameterName(node,index){if(node.type==='AssignmentPattern')return parameterName(node.left,index);if(node.type==='RestElement')return node.argument.name;return node.name||`arg${index+1}`;}

/**
 * @id LOP-FN-0011
 * @description Verbindet IDs mit unmittelbar folgenden Symbolen, validiert Pflichtfelder/Parameter und berechnet Fingerabdrücke/Importkanten.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Keine externen Zustandsänderungen; walk ruft die übergebene Besuchsfunktion auf, deren Wirkung der Aufrufer verantwortet.
 * @param {string} path - Dateipfad relativ zur Projektwurzel oder absolut gemäß Aufrufer.
 * @param {string} source - JavaScript-/JSX-Quelltext.
 * @returns {Object} Ergebnis gemäß beschriebenem Vertrag.
 */
export function describeFile(path,source){
  const ast=parseSource(source),blocks=docBlocks(ast),entries=[],errors=[];
  const identified=blocks.filter(b=>b.tags.id);
  for(const block of identified){
    const id=block.tags.id[0];
    if(block.tags.id.length!==1||!/^LOP-(MOD|CMP|FN|ACT|DATA|FLOW|RULE|DOC|TEST)-\d{4}$/.test(id))errors.push(`${path}: invalid ID ${id}`);
    const symbol=/^LOP-(FN|CMP|ACT)-/.test(id)?symbols(ast).find(s=>s.anchor.start>=block.end&&/^\s*$/.test(source.slice(block.end,s.anchor.start))):undefined;
    const entry={id,kind:id.split('-')[1],name:symbol?.qualifiedName||block.tags.typedef?.[0]?.replace(/^\{[^}]+\}\s*/, '')||path,path,line:block.loc.start.line,description:block.tags.description?.[0]||'',tags:block.tags,references:[...new Set([...(block.tags.related||[]),...(block.tags.invariant||[])].flatMap(s=>s.match(ID_PATTERN)||[]))],fingerprint:hash({documentation:block.value,implementation:symbol?cleanAst(symbol.fn):id.includes('-MOD-')?cleanAst(ast.program):null})};
    if(symbol)entry.parameters=symbol.fn.params.map(parameterName);
    if(!entry.description)errors.push(`${id}: missing @description`);
    if(['MOD','FN','CMP','ACT'].includes(entry.kind)&&!block.tags.sideEffects)errors.push(`${id}: missing @sideEffects`);
    if(['FN','CMP','ACT'].includes(entry.kind)){
      if(!symbol)errors.push(`${id}: no adjacent function`);
      if(symbol&&symbol.kind!==entry.kind)errors.push(`${id}: expected kind ${symbol.kind}`);
      if(!block.tags.precondition?.[0]||!block.tags.returns?.[0])errors.push(`${id}: missing @precondition/@returns`);
      if(block.tags.returns&&!/^\{.+\}\s+.+/.test(block.tags.returns[0]))errors.push(`${id}: @returns requires type and description`);
      if(symbol){
        const actual=symbol.fn.params.map(parameterName);
        const documented=(block.tags.param||[]).map(p=>p.match(/^\{.*\}\s+(\S+)/)?.[1]).filter(Boolean).map(p=>p.replace(/^\[/,'').replace(/\]$/,'').split('=')[0]).filter(p=>!p.includes('.'));
        if(actual.length!==documented.length)errors.push(`${id}: parameter count differs (${actual} / ${documented})`);
        actual.forEach((p,i)=>{if(!p.startsWith('arg')&&p!==documented[i])errors.push(`${id}: parameter ${p} not documented in order`);});
        const rawParams=(block.tags.param||[]).filter(p=>!p.match(/^\{.*\}\s+[^ ]*\./));
        symbol.fn.params.forEach((p,i)=>{if(p.type==='AssignmentPattern'&&!/^\{.*\}\s+\[/.test(rawParams[i]||''))errors.push(`${id}: default parameter ${actual[i]} must be optional in JSDoc`);});
      }
    }
    entries.push(entry);
  }
  if(entries.filter(e=>e.kind==='MOD').length!==1)errors.push(`${path}: exactly one module ID required`);
  for(const symbol of symbols(ast))if(!identified.some(b=>/^LOP-(FN|CMP|ACT)-/.test(b.tags.id[0])&&b.end<=symbol.anchor.start&&/^\s*$/.test(source.slice(b.end,symbol.anchor.start))))errors.push(`${path}: undocumented ${symbol.qualifiedName}`);
  const imports=[];walk(ast,node=>{if(node.type==='ImportDeclaration')imports.push({source:node.source.value,mode:'static'});if(node.type==='CallExpression'&&node.callee.type==='Import'&&node.arguments[0]?.type==='StringLiteral')imports.push({source:node.arguments[0].value,mode:'dynamic'});});
  return {entries,errors,imports,astHash:hash(cleanAst(ast.program))};
}

/**
 * @id LOP-FN-0012
 * @description Analysiert alle Quelldateien und liefert deterministischen Index samt gesammelten Fehlern.
 * @precondition Gültige Projektdateien bzw. Eingaben entsprechend den Parametern; Dateisystemzugriff für CLI-Schreibbefehle.
 * @sideEffects Liest Projektdateien bzw. Verzeichnisse; schreibt keine Dateien und führt Anwendung nicht aus.
 * @param {string} root - Projektwurzel als Dateisystempfad.
 * @returns {Object} Ergebnis gemäß beschriebenem Vertrag.
 */
export function buildIndex(root){
  const entries=[],files=[],errors=[];
  for(const path of sourceFiles(root)){const source=readFileSync(join(root,path),'utf8');const report=describeFile(path,source);entries.push(...report.entries);errors.push(...report.errors);files.push({path,hash:hash(source),astHash:report.astHash,imports:report.imports});}
  return {index:{schemaVersion:1,entries:entries.sort((a,b)=>a.id.localeCompare(b.id)),files},errors};
}
