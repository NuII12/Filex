import { useState } from 'react';
import JSZip from 'jszip';
import { Dropzone } from '../components/Dropzone';
import { Log, detect, fmtSize, readBytes, saveBlob } from '../engine';

type Part = { name: string; off: number; size: number; note: string; bad?: boolean; zip?: string };
const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const MK: Record<number, string> = { 0xe0: 'APP0 (JFIF)', 0xe1: 'APP1 (Exif/XMP)', 0xe2: 'APP2 (ICC profile)', 0xed: 'APP13 (IPTC)', 0xdb: 'DQT', 0xc0: 'SOF0', 0xc2: 'SOF2', 0xc4: 'DHT', 0xfe: 'COM', 0xdd: 'DRI' };

function png(b: Uint8Array): Part[] {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), o: Part[] = []; let p = 8;
  while (p + 12 <= b.length) {
    const len = dv.getUint32(p), type = String.fromCharCode(...b.slice(p + 4, p + 8)), end = p + 12 + len;
    if (end > b.length) { o.push({ name: type, off: p, size: b.length - p, note: 'Chunk runs past the end of the file', bad: true }); return o; }
    const ok = dv.getUint32(p + 8 + len) === crc(b.subarray(p + 4, p + 8 + len));
    o.push({ name: type, off: p + 8, size: len, note: ok ? 'CRC valid' : 'CRC mismatch', bad: !ok }); p = end;
    if (type === 'IEND') { if (p < b.length) o.push({ name: 'Appended data', off: p, size: b.length - p, note: b[p] === 0x50 && b[p + 1] === 0x4b ? 'Starts with a ZIP signature (PK)' : 'Unrecognised bytes after IEND' }); return o; }
  }
  o.push({ name: 'IEND', off: b.length, size: 0, note: 'Missing IEND chunk', bad: true }); return o;
}
function jpg(b: Uint8Array): Part[] {
  const o: Part[] = []; let p = 2;
  while (p + 4 <= b.length) {
    if (b[p] !== 0xff) { o.push({ name: 'Unexpected byte', off: p, size: 1, note: 'Expected a marker', bad: true }); return o; }
    const m = b[p + 1];
    if (m === 0xda) { const ok = b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9; o.push({ name: 'SOS + image data', off: p, size: b.length - p, note: ok ? 'Ends with EOI' : 'Missing EOI marker', bad: !ok }); return o; }
    const len = (b[p + 2] << 8) | b[p + 3]; o.push({ name: MK[m] ?? `Marker FF${m.toString(16).toUpperCase()}`, off: p + 4, size: len - 2, note: '' }); p += 2 + len;
  }
  o.push({ name: 'SOS', off: p, size: 0, note: 'No image data found', bad: true }); return o;
}
function zipParts(b: Uint8Array): Part[] {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = b.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) return [{ name: 'End of central directory', off: 0, size: 0, note: 'Not found: archive is damaged or truncated', bad: true }];
  const o: Part[] = []; let p = dv.getUint32(e + 16, true);
  for (let i = 0, n = dv.getUint16(e + 10, true); i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) { o.push({ name: `Entry ${i}`, off: p, size: 0, note: 'Bad central directory entry', bad: true }); break; }
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(b.slice(p + 46, p + 46 + nl)), ok = dv.getUint32(lo, true) === 0x04034b50;
    o.push({ name, off: ok ? lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true) : lo, size: dv.getUint32(p + 20, true), note: ok ? `${dv.getUint16(p + 10, true) ? 'deflated' : 'stored'}, ${fmtSize(dv.getUint32(p + 24, true))} unpacked` : 'Local header missing', bad: !ok, zip: name.endsWith('/') ? undefined : name });
    p += 46 + nl + xl + cl;
  }
  return o;
}
export function ContainerX({ log }: { log: Log }) {
  const [parts, setParts] = useState<Part[]>([]); const [bytes, setBytes] = useState<Uint8Array | null>(null); const [kind, setKind] = useState(''); const [name, setName] = useState(''); const [msg, setMsg] = useState('');
  const [prev, setPrev] = useState(''); 
  async function open(fs: File[]) {
    const f = fs[0]; if (!f) return; setMsg(''); setPrev(''); const b = await readBytes(f), d = detect(b);
    try {
      const m = d?.mime; const r = m === 'image/png' ? png(b) : m === 'image/jpeg' ? jpg(b) : m === 'application/zip' ? zipParts(b) : null;
      if (!r) { setParts([]); setBytes(null); return setMsg('Unsupported container. FILEX reads PNG, JPEG and ZIP-based files (ZIP, DOCX, XLSX, JAR, APK).'); }
      setParts(r); setBytes(b); setKind(d!.name); setName(f.name); log('Inspect container', f.name);
    } catch { setParts([]); setBytes(null); setMsg('This file is too damaged to parse. Its header is valid but the structure is not readable.'); log('Inspect container', f.name, 'error'); }
  }
  async function save(p: Part) {
    if (!bytes) return;
    if (p.zip) saveBlob(p.zip.split('/').pop()!, await (await JSZip.loadAsync(bytes)).file(p.zip)!.async('blob'));
    else saveBlob(`${p.name.replace(/\W+/g, '_')}-0x${p.off.toString(16)}.bin`, new Blob([bytes.slice(p.off, p.off + p.size)]));
    log('Extract component', name, 'ok', true);
  }
  async function show(p: Part) { if (!bytes || !p.zip) return; setPrev(URL.createObjectURL(await (await JSZip.loadAsync(bytes)).file(p.zip)!.async('blob'))); }
  const bad = parts.filter((p) => p.bad).length;
  return (
    <section>
      <h1>ContainerX</h1>
      <p className="muted">Walks the internal structure of PNG, JPEG and ZIP-based files, checks it, and saves individual components.</p>
      <Dropzone onFiles={open} label="Drop a container file" />
      {msg && <p className="err">{msg}</p>}
      {bytes && <><p>{kind}: {parts.length} components. {bad ? <b className="warn">{bad} structural problem{bad === 1 ? '' : 's'} found.</b> : <b className="okc">No structural problems found.</b>}</p>
        <div className="scroll"><table><thead><tr><th>Component</th><th>Offset</th><th>Size</th><th>Check</th><th></th></tr></thead><tbody>
          {parts.map((p, i) => <tr key={i}><td>{p.name}</td><td className="mono">0x{p.off.toString(16)}</td><td>{fmtSize(p.size)}</td><td className={p.bad ? 'warn' : ''}>{p.note}</td>
            <td>{p.size > 0 && <button className="link" onClick={() => save(p)}>Save</button>}{p.zip && /\.(png|jpe?g|gif|webp|bmp)$/i.test(p.zip) && <button className="link" onClick={() => show(p)}> Preview</button>}</td></tr>)}</tbody></table></div>
        {prev && <img className="pv" src={prev} alt="Embedded preview" />}</>}
    </section>
  );
}
