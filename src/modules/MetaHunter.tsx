import { useState } from 'react';
import JSZip from 'jszip';
import { Dropzone } from '../components/Dropzone';
import { Log, detect, download, readBytes, saveBlob } from '../engine';

type V = string | number | number[]; type KV = [string, string]; type Info = { kv: KV[]; thumb?: string };
const NAMES: Record<number, string> = { 0x10f: 'Camera make', 0x110: 'Camera model', 0x112: 'Orientation', 0x131: 'Software', 0x132: 'Modified', 0x13b: 'Artist', 0x8298: 'Copyright', 0x9003: 'Taken', 0x829a: 'Exposure (s)', 0x829d: 'F-number', 0x8827: 'ISO', 0x920a: 'Focal length (mm)', 0xa002: 'Width', 0xa003: 'Height' };
function ifd(dv: DataView, t: number, o: number, le: boolean) {
  const r = new Map<number, V>(), n = dv.getUint16(t + o, le);
  for (let i = 0; i < n; i++) {
    const e = t + o + 2 + i * 12, tag = dv.getUint16(e, le), ty = dv.getUint16(e + 2, le), c = dv.getUint32(e + 4, le), sz = [0, 1, 1, 2, 4, 8][ty] ?? 1, vo = sz * c <= 4 ? e + 8 : t + dv.getUint32(e + 8, le);
    if (ty === 2) { let s = ''; for (let k = 0; k < c - 1; k++) s += String.fromCharCode(dv.getUint8(vo + k)); r.set(tag, s); }
    else if (ty === 3 || ty === 4 || ty === 5) { const a: number[] = []; for (let k = 0; k < Math.min(c, 8); k++) a.push(ty === 3 ? dv.getUint16(vo + k * 2, le) : ty === 4 ? dv.getUint32(vo + k * 4, le) : dv.getUint32(vo + k * 8, le) / dv.getUint32(vo + k * 8 + 4, le)); r.set(tag, a.length === 1 ? a[0] : a); }
  }
  return { r, next: dv.getUint32(t + o + 2 + n * 12, le) };
}
function exif(b: Uint8Array, t: number): Info {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), le = dv.getUint16(t) === 0x4949, kv: KV[] = []; let thumb: string | undefined;
  const add = (m: Map<number, V>) => m.forEach((v, k) => { if (NAMES[k]) kv.push([NAMES[k], String(v)]); });
  const i0 = ifd(dv, t, dv.getUint32(t + 4, le), le); add(i0.r);
  const ep = i0.r.get(0x8769), gp = i0.r.get(0x8825);
  if (typeof ep === 'number') add(ifd(dv, t, ep, le).r);
  if (typeof gp === 'number') {
    const g = ifd(dv, t, gp, le).r, la = g.get(2), lo = g.get(4), dec = (a: V | undefined, ref: V | undefined) => Array.isArray(a) ? (a[0] + a[1] / 60 + a[2] / 3600) * (ref === 'S' || ref === 'W' ? -1 : 1) : NaN;
    const x = dec(la, g.get(1)), y = dec(lo, g.get(3)); if (!isNaN(x) && !isNaN(y)) kv.push(['GPS position', `${x.toFixed(5)}, ${y.toFixed(5)}`]);
  }
  if (i0.next) { const i1 = ifd(dv, t, i0.next, le).r, o = i1.get(0x201), l = i1.get(0x202); if (typeof o === 'number' && typeof l === 'number') thumb = URL.createObjectURL(new Blob([b.slice(t + o, t + o + l)], { type: 'image/jpeg' })); }
  return { kv, thumb };
}
async function analyze(b: Uint8Array, name: string): Promise<Info | null> {
  const d = detect(b), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), kv: KV[] = []; let thumb: string | undefined;
  try {
    if (d?.mime === 'image/jpeg') {
      for (let p = 2; p + 4 < b.length && b[p] === 0xff && b[p + 1] !== 0xda;) {
        const m = b[p + 1], len = dv.getUint16(p + 2), s = String.fromCharCode(...b.slice(p + 4, p + 10));
        if (m === 0xe1 && s.startsWith('Exif')) { const x = exif(b, p + 10); kv.push(...x.kv); thumb = x.thumb ?? thumb; }
        else if (m === 0xe1) kv.push(['XMP packet', 'present']); else if (m === 0xed) kv.push(['IPTC data', 'present']);
        else if (m === 0xfe) kv.push(['Comment', new TextDecoder().decode(b.slice(p + 4, p + 2 + len))]);
        p += 2 + len;
      }
    } else if (d?.mime === 'image/png') {
      kv.push(['Dimensions', `${dv.getUint32(16)}×${dv.getUint32(20)}`]);
      for (let p = 8; p + 12 <= b.length;) {
        const len = dv.getUint32(p), t = String.fromCharCode(...b.slice(p + 4, p + 8)), c = b.slice(p + 8, p + 8 + len), z = c.indexOf(0);
        if (t === 'tEXt') kv.push([new TextDecoder().decode(c.slice(0, z)), new TextDecoder().decode(c.slice(z + 1))]);
        else if (t === 'iTXt') kv.push([new TextDecoder().decode(c.slice(0, z)), new TextDecoder().decode(c.slice(c.lastIndexOf(0) + 1))]);
        else if (t === 'zTXt') kv.push([new TextDecoder().decode(c.slice(0, z)), '(compressed text)']);
        else if (t === 'tIME') kv.push(['Last modified', `${dv.getUint16(p + 8)}-${c[2]}-${c[3]} ${c[4]}:${c[5]}`]);
        else if (t === 'eXIf') { const x = exif(c, 0); kv.push(...x.kv); thumb = x.thumb ?? thumb; }
        p += 12 + len;
      }
    } else if (d?.mime === 'application/pdf') {
      const s = new TextDecoder('latin1').decode(b); for (const m of s.matchAll(/\/(Title|Author|Subject|Keywords|Creator|Producer|CreationDate|ModDate)\s*\(((?:\\.|[^\\)])*)\)/g)) kv.push([m[1], m[2]]);
    } else if (d?.mime === 'application/zip' && /\.(docx|xlsx|pptx)$/i.test(name)) {
      const z = await JSZip.loadAsync(b);
      for (const f of ['docProps/core.xml', 'docProps/app.xml']) { const s = await z.file(f)?.async('string'); if (s) for (const m of s.matchAll(/<([\w:]+)[^>]*>([^<]+)<\/\1>/g)) kv.push([m[1], m[2]]); }
    } else return null;
  } catch { kv.push(['Warning', 'Part of the metadata could not be read']); }
  return { kv, thumb };
}
function strip(b: Uint8Array, mime: string): Blob | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), o: Uint8Array[] = [];
  if (mime === 'image/jpeg') { o.push(b.slice(0, 2)); let p = 2; while (p + 4 < b.length && b[p] === 0xff) { const m = b[p + 1]; if (m === 0xda) { o.push(b.slice(p)); break; } const e = p + 2 + dv.getUint16(p + 2); if (m !== 0xe1 && m !== 0xed && m !== 0xfe) o.push(b.slice(p, e)); p = e; } return new Blob(o, { type: mime }); }
  if (mime === 'image/png') { o.push(b.slice(0, 8)); for (let p = 8; p + 12 <= b.length;) { const e = p + 12 + dv.getUint32(p), t = String.fromCharCode(...b.slice(p + 4, p + 8)); if (!['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME'].includes(t)) o.push(b.slice(p, e)); p = e; } return new Blob(o, { type: mime }); }
  return null;
}
export function MetaHunter({ log }: { log: Log }) {
  const [f, setF] = useState<{ name: string; b: Uint8Array; mime: string } | null>(null); const [before, setBefore] = useState<Info | null>(null); const [after, setAfter] = useState<Info | null>(null);
  const [clean, setClean] = useState<Blob | null>(null); const [msg, setMsg] = useState('');
  async function open(fs: File[]) {
    const x = fs[0]; if (!x) return; const b = await readBytes(x); setAfter(null); setClean(null); setMsg('');
    const i = await analyze(b, x.name); setF({ name: x.name, b, mime: detect(b)?.mime ?? '' }); setBefore(i);
    if (!i) setMsg('Unsupported type. MetaHunter reads JPEG, PNG, PDF and DOCX/XLSX/PPTX metadata.'); log('Inspect metadata', x.name, i ? 'ok' : 'error');
  }
  async function wipe() {
    if (!f) return; const blob = strip(f.b, f.mime);
    if (!blob) return setMsg('Removal is supported for JPEG and PNG only. PDF and Office files need their own editors.');
    setClean(blob); setAfter(await analyze(new Uint8Array(await blob.arrayBuffer()), f.name)); log('Remove metadata', f.name);
  }
  const table = (t: string, i: Info) => <div><h2>{t} ({i.kv.length})</h2>{i.kv.length ? <table><tbody>{i.kv.map(([k, v], n) => <tr key={n}><td>{k}</td><td>{v}</td></tr>)}</tbody></table> : <p className="muted">No metadata found.</p>}</div>;
  return (
    <section>
      <h1>MetaHunter</h1>
      <p className="muted">Reads EXIF, PNG text, PDF info and Office properties. Removal covers JPEG and PNG and may drop the orientation tag, so a photo can appear rotated.</p>
      <Dropzone onFiles={open} label="Drop a file to inspect" />
      {msg && <p className="err">{msg}</p>}
      {f && before && <div className="panel">
        <div className="two">{table('Before', before)}{after && table('After', after)}</div>
        {before.thumb && <><h2>Embedded thumbnail</h2><img className="pv" src={before.thumb} alt="Embedded thumbnail" /></>}
        <div className="row"><button onClick={wipe}>Remove metadata</button>
          {clean && <button onClick={() => { saveBlob(`clean-${f.name}`, clean); log('Export clean file', f.name, 'ok', true); }}>Download clean file</button>}
          <button className="ghost" onClick={() => { download(`metadata-${f.name}.txt`, before.kv.map(([k, v]) => `${k}: ${v}`).join('\n')); log('Export metadata report', f.name, 'ok', true); }}>Export report</button></div></div>}
    </section>
  );
}
