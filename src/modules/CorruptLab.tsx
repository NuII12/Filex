import { useState } from 'react';
import { Dropzone } from '../components/Dropzone';
import { Log, detect, readBytes, saveBlob } from '../engine';

type Kind = 'bitflip' | 'zero' | 'truncate';
export function CorruptLab({ log }: { log: Log }) {
  const [f, setF] = useState<{ name: string; b: Uint8Array } | null>(null); const [kind, setKind] = useState<Kind>('bitflip');
  const [n, setN] = useState(10); const [start, setStart] = useState(0); const [len, setLen] = useState(64); const [keep, setKeep] = useState(50);
  const [res, setRes] = useState<{ out: Uint8Array; ranges: [number, number][]; url?: string } | null>(null);
  async function open(fs: File[]) { if (fs[0]) { setF({ name: fs[0].name, b: await readBytes(fs[0]) }); setRes(null); log('Open in CorruptLab', fs[0].name); } }
  function run() {
    if (!f) return; const L = f.b.length; let out = f.b.slice(); const ranges: [number, number][] = [];
    if (kind === 'bitflip') for (let k = 0; k < n; k++) { const i = Math.floor(Math.random() * L); out[i] ^= 1 << Math.floor(Math.random() * 8); ranges.push([i, 1]); }
    if (kind === 'zero') { const s = Math.min(start, L), l = Math.min(len, L - s); out.fill(0, s, s + l); ranges.push([s, l]); }
    if (kind === 'truncate') { const k = Math.floor((L * keep) / 100); out = out.slice(0, k); ranges.push([k, L - k]); }
    const d = detect(f.b); setRes({ out, ranges, url: d?.mime.startsWith('image/') ? URL.createObjectURL(new Blob([out], { type: d.mime })) : undefined }); log(`Simulate ${kind}`, f.name);
  }
  function exp() {
    if (!f || !res) return;
    if (!confirm('This file is intentionally damaged and may not open, or may behave unpredictably in other software. Export it for testing only?')) return;
    saveBlob(`corrupted-${f.name}`, new Blob([res.out])); log('Export corrupted copy', f.name, 'ok', true);
  }
  const L = f?.b.length ?? 1;
  return (
    <section>
      <h1>CorruptLab</h1>
      <p className="muted">Damages an in-memory copy to test how software handles bad files. Your original file is never modified.</p>
      <Dropzone onFiles={open} label="Drop a file to use as the test subject" />
      {f && (<div className="panel">
        <div className="row"><select value={kind} onChange={(e) => setKind(e.target.value as Kind)} aria-label="Corruption pattern"><option value="bitflip">Random bit flips</option><option value="zero">Zero out a range</option><option value="truncate">Truncate the end</option></select>
          {kind === 'bitflip' && <label className="muted">Flips <input type="number" min={1} max={10000} value={n} onChange={(e) => setN(+e.target.value)} /></label>}
          {kind === 'zero' && <><label className="muted">Start <input type="number" min={0} value={start} onChange={(e) => setStart(+e.target.value)} /></label><label className="muted">Length <input type="number" min={1} value={len} onChange={(e) => setLen(+e.target.value)} /></label></>}
          {kind === 'truncate' && <label className="muted">Keep {keep}% <input type="range" min={1} max={99} value={keep} onChange={(e) => setKeep(+e.target.value)} /></label>}
          <button onClick={run}>Simulate</button></div>
        {res && (<>
          <div className="bar" aria-label="Affected byte ranges">{res.ranges.map(([s, l], i) => <i key={i} style={{ left: `${(s / L) * 100}%`, width: `${Math.max((l / L) * 100, 0.5)}%` }} />)}</div>
          <p className="muted">{res.ranges.length} affected range{res.ranges.length === 1 ? '' : 's'} across {L.toLocaleString()} original bytes. New size: {res.out.length.toLocaleString()} bytes.</p>
          {res.url && <img className="pv" src={res.url} alt="Corrupted result" onError={(e) => { e.currentTarget.alt = 'The browser could not render this damaged image.'; }} />}
          <button onClick={exp}>Export corrupted copy</button></>)}
      </div>)}
    </section>
  );
}
