/**
 * @id LOP-MOD-0026
 * @description Baut aus einer Segmentreferenz ein zusammengehöriges Cactus-Whistle-Dateipaar und bei Bedarf ein ZIP mit beiden Dateien. Das Originalaudio und gespeicherte Texte bleiben unverändert.
 * @sideEffects Keine; erzeugt nur neue Blobs aus kopierten Samples und dem aktuellen Segmenttext.
 * @invariant LOP-RULE-0002
 * @related LOP-FLOW-0005 LOP-DATA-0001
 */
import {isLopstaGuid} from '@lopsta/lopsta-guid';

/**
 * @id LOP-FN-0121
 * @description Kodiert den gewählten Originalbereich als interleaved PCM-16-WAV und erzeugt eine UTF-8-JSONL-Zeile mit relativem WAV-Dateinamen, korrigiertem Segmenttext und deutschem Sprachcode. Cactus überspringt leere Texte oder Clips über 30 Sekunden, deshalb werden sie abgewiesen.
 * @precondition Buffer und Segment gehören zur selben aktuellen Aufnahme; stem erfüllt den lopstaGUID-Formatvertrag.
 * @sideEffects Keine; der AudioBuffer wird ausschließlich gelesen.
 * @invariant LOP-RULE-0002
 * @param {AudioBuffer} buffer - Dekodierte Originalaufnahme.
 * @param {Segment} segment - Exportierter Zeitbereich mit aktuellem Transkript.
 * @param {string} stem - Gemeinsamer GUID-Dateinamenstamm.
 * @returns {{wav:Blob,jsonl:Blob,wavName:string,jsonlName:string}} Zusammengehöriges Dateipaar.
 * @throws {Error} Fehlender Buffer, ungültige Grenzen, leerer Text, überlanger Clip oder ungültiger Dateinamenstamm.
 * @related LOP-FLOW-0005 LOP-DATA-0001
 */
export function buildSegmentExport(buffer,segment,stem){
  if(!buffer||!Number.isInteger(buffer.length)||!Number.isFinite(buffer.sampleRate)||buffer.sampleRate<=0||!Number.isInteger(buffer.numberOfChannels)||buffer.numberOfChannels<1)throw new Error('Die Tonspur ist noch nicht verfügbar.');
  if(!segment||!Number.isFinite(segment.start)||!Number.isFinite(segment.end)||segment.start<0||segment.end<=segment.start||segment.end>buffer.length/buffer.sampleRate+1e-9)throw new Error('Ungültige Segmentgrenzen.');
  if(segment.end-segment.start>30)throw new Error('Cactus verarbeitet nur Tonspuren bis 30 Sekunden. Segment zuerst teilen.');
  if(typeof segment.transcript!=='string'||!segment.transcript.trim())throw new Error('Segment vor dem Export transkribieren oder Text eintragen.');
  if(!isLopstaGuid(stem))throw new Error('Ungültige lopstaGUID-Exportkennung.');
  const channels=buffer.numberOfChannels,rate=buffer.sampleRate;
  const start=Math.max(0,Math.min(buffer.length-1,Math.floor(segment.start*rate)));
  const end=Math.max(start+1,Math.min(buffer.length,Math.ceil(segment.end*rate)));
  const frames=end-start,bytes=frames*channels*2;
  if(bytes>0xffffffff-36)throw new Error('Der Audioausschnitt ist für WAV zu groß.');
  const data=new ArrayBuffer(44+bytes),view=new DataView(data);
  view.setUint32(0,0x46464952,true);view.setUint32(4,36+bytes,true);view.setUint32(8,0x45564157,true);view.setUint32(12,0x20746d66,true);
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);
  view.setUint32(24,rate,true);view.setUint32(28,rate*channels*2,true);
  view.setUint16(32,channels*2,true);view.setUint16(34,16,true);view.setUint32(36,0x61746164,true);view.setUint32(40,bytes,true);
  const samples=Array.from({length:channels},(_,i)=>buffer.getChannelData(i));
  let offset=44;
  for(let frame=start;frame<end;frame++)for(let channel=0;channel<channels;channel++){
    const value=Math.max(-1,Math.min(1,samples[channel][frame]));
    view.setInt16(offset,value<0?Math.round(value*32768):Math.round(value*32767),true);offset+=2;
  }
  const wavName=`${stem}.wav`,jsonlName=`${stem}.jsonl`;
  const jsonl=new Blob([`${JSON.stringify({audio:wavName,text:segment.transcript,language:'de'})}\n`],{type:'application/x-ndjson;charset=utf-8'});
  return {wav:new Blob([data],{type:'audio/wav'}),jsonl,wavName,jsonlName};
}

/**
 * @id LOP-FN-0123
 * @description Packt die beiden gleichnamigen Exportdateien ohne Kompression in ein einzelnes gültiges ZIP. Ein Browserdownload enthält damit stets WAV und JSONL zusammen.
 * @precondition files stammt aus buildSegmentExport und enthält zwei gültige Blobs mit lopstaGUID-Dateinamen.
 * @sideEffects Keine; liest die beiden Blobs und erzeugt einen neuen Blob.
 * @param {{wav:Blob,jsonl:Blob,wavName:string,jsonlName:string}} files - Zusammengehöriges Dateipaar.
 * @returns {Promise<Blob>} ZIP mit genau der WAV- und JSONL-Datei.
 * @throws {Error} Dateiname oder Dateigröße für ZIP ungültig.
 * @related LOP-FLOW-0005 LOP-DATA-0001
 */
export async function buildSegmentArchive(files){
  const stem=files.wavName?.replace(/\.wav$/,'');
  if(!isLopstaGuid(stem)||files.jsonlName!==`${stem}.jsonl`)throw new Error('Ungültiges Export-Dateipaar.');
  const entries=[{name:files.wavName,blob:files.wav},{name:files.jsonlName,blob:files.jsonl}];
  const local=[],central=[];let offset=0,centralSize=0;
  for(const entry of entries){
    const name=new TextEncoder().encode(entry.name),data=new Uint8Array(await entry.blob.arrayBuffer());
    if(data.length>0xffffffff||offset+30+name.length+data.length>0xffffffff)throw new Error('Export-Dateipaar ist für ZIP zu groß.');
    let crc=0xffffffff;
    for(const byte of data){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    crc=(crc^0xffffffff)>>>0;
    const head=new Uint8Array(30+name.length),h=new DataView(head.buffer);
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint32(14,crc,true);
    h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);head.set(name,30);
    local.push(head,data);
    const index=new Uint8Array(46+name.length),v=new DataView(index.buffer);
    v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);
    v.setUint32(16,crc,true);v.setUint32(20,data.length,true);v.setUint32(24,data.length,true);
    v.setUint16(28,name.length,true);v.setUint32(42,offset,true);index.set(name,46);
    central.push(index);centralSize+=index.length;offset+=head.length+data.length;
  }
  const end=new Uint8Array(22),v=new DataView(end.buffer);
  v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);
  v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
  return new Blob([...local,...central,end],{type:'application/zip'});
}
