import { useState } from 'react';
import { Dropzone } from '../components/Dropzone';
import { Log, detect, hexDump, readBytes, saveBlob } from '../engine';

const TARGETS = [{ mime: 'image/png', ext: 'png' }, { mime: 'image/jpeg', ext: 'jpg' }, { mime: 'image/webp', ext: 'webp' }];
const TEXT = /\.(json|txt|csv|md|xml|log)$/i;
type St = { file: File; det: ReturnType<typeof detect>; dump: string; text?: string };
export function FileMorph({ log }: { log: Log }) {
  const [s, setS] = useState<St | null>(null); const [t, setT] = useState(TARGETS[0]); const [qual, setQual] = useState(0.9); const [msg, setMsg] = useState('');
  async function open(fs: File[]) {
    const f = fs[0]; if (!f) return; const b = await readBytes(f);
    setS({ file: f, det: detect(b), dump: hexDump(b, 32), text: TEXT.test(f.name) || f.type.startsWith('text/') ? new TextDecoder().decode(b) : undefined }); setMsg(''); log('Open in FileMorph', f.name);
  }
  async function img() {
    if (!s) return;
    try {
      const bmp = await createImageBitmap(s.file); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      const x = c.getContext('2d')!; if (t.mime === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(bmp, 0, 0);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, t.mime, qual)); if (!blob) throw new Error('Encoding failed.');
      const ext = blob.type === t.mime ? t.ext : 'png'; saveBlob(`${s.file.name.replace(/\.[^.]+$/, '')}.${ext}`, blob);
      setMsg(blob.type === t.mime ? 'Converted and downloaded.' : 'This browser cannot encode that format, so a PNG was exported instead.'); log(`Convert image to ${ext}`, s.file.name, 'ok', true);
    } catch (e) { setMsg(e instanceof Error ? e.message : 'The browser could not decode this image.'); log('Convert image', s.file.name, 'error'); }
  }
  function txt(label: string, fn: (v: string) => string) {
    if (!s?.text) return;
    try { saveBlob(`${label}-${s.file.name}`, new Blob([fn(s.text)], { type: 'text/plain' })); setMsg('Downloaded.'); log(label, s.file.name, 'ok', true); }
    catch (e) { setMsg(`Cannot apply: ${e instanceof Error ? e.message : 'invalid content'}`); }
  }
  const ext = s?.file.name.split('.').pop()?.toLowerCase() ?? ''; const isImg = s?.det?.mime.startsWith('image/');
  return (
    <section>
      <h1>FileMorph</h1>
      <p className="muted">Identify a format and convert it by re-encoding. Renaming a file never changes what is inside it, so FileMorph does not offer rename-only conversion.</p>
      <Dropzone onFiles={open} label="Drop a file to identify or convert" />
      {s && (<div className="panel">
        <dl><dt>Detected</dt><dd>{s.det ? `${s.det.name} (${s.det.mime})` : 'No known signature'}</dd><dt>Browser MIME</dt><dd>{s.file.type || 'not reported'}</dd>
          <dt>Extension</dt><dd>.{ext} {s.det && (s.det.exts.includes(ext) ? <b className="okc">matches</b> : <b className="warn">mismatch: contents look like {s.det.exts[0]}</b>)}</dd></dl>
        <h2>Header</h2><pre>{s.dump}</pre>
        {isImg && <div className="row"><select value={t.mime} onChange={(e) => setT(TARGETS.find((x) => x.mime === e.target.value)!)} aria-label="Target format">{TARGETS.map((x) => <option key={x.mime} value={x.mime}>{x.ext.toUpperCase()}</option>)}</select>
          {t.mime !== 'image/png' && <label className="muted">Quality {Math.round(qual * 100)}% <input type="range" min={0.3} max={1} step={0.05} value={qual} onChange={(e) => setQual(+e.target.value)} /></label>}
          <button onClick={img}>Convert image</button></div>}
        {s.text !== undefined && <div className="row"><button onClick={() => txt('pretty', (v) => JSON.stringify(JSON.parse(v), null, 2))}>Pretty-print JSON</button><button className="ghost" onClick={() => txt('min', (v) => JSON.stringify(JSON.parse(v)))}>Minify JSON</button>
          <button className="ghost" onClick={() => txt('lf', (v) => v.replace(/\r\n/g, '\n'))}>LF line endings</button><button className="ghost" onClick={() => txt('crlf', (v) => v.replace(/\r?\n/g, '\r\n'))}>CRLF line endings</button></div>}
        {!isImg && s.text === undefined && <p className="muted">No conversion is available for this format yet.</p>}
        {msg && <p className="muted">{msg}</p>}</div>)}
    </section>
  );
}
