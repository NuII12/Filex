import { useState } from 'react';
import { Dropzone } from '../components/Dropzone';
import { Log, detect, digest, fmtSize, hexDump, pngTrailing, readBytes } from '../engine';

type R = { name: string; size: number; declared: string; det: ReturnType<typeof detect>; ext: string; sha: string; dump: string; tail: number; zipTail: boolean };
export function Inspector({ log }: { log: Log }) {
  const [r, setR] = useState<R | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function run(files: File[]) {
    const f = files[0]; if (!f) return;
    setBusy(true); setErr('');
    try {
      const b = await readBytes(f); const det = detect(b);
      const tail = det?.mime === 'image/png' ? pngTrailing(b) : -1;
      const zipTail = tail > 0 && b[b.length - tail] === 0x50 && b[b.length - tail + 1] === 0x4b;
      setR({ name: f.name, size: f.size, declared: f.type || 'not reported', det, ext: f.name.split('.').pop()?.toLowerCase() ?? '', sha: await digest(b, 'SHA-256'), dump: hexDump(b), tail, zipTail });
      log('Inspect file', f.name);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not read this file.'); log('Inspect file', f.name, 'error'); }
    setBusy(false);
  }
  const mismatch = r?.det && !r.det.exts.includes(r.ext);
  return (
    <section>
      <h1>File Inspector</h1>
      <Dropzone onFiles={run} label="Drop a file here or click to choose" />
      {busy && <p className="muted">Reading file…</p>}
      {err && <p className="err">{err}</p>}
      {r && (
        <div className="panel">
          <dl>
            <dt>Name</dt><dd>{r.name}</dd>
            <dt>Size</dt><dd>{fmtSize(r.size)} ({r.size.toLocaleString()} bytes)</dd>
            <dt>Browser MIME</dt><dd>{r.declared}</dd>
            <dt>Detected by signature</dt><dd>{r.det ? `${r.det.name} — ${r.det.mime}` : 'No known signature'}</dd>
            <dt>Extension</dt><dd>.{r.ext} {r.det && (mismatch ? <b className="warn">does not match the detected type</b> : <b className="okc">matches</b>)}</dd>
            {r.tail >= 0 && <><dt>PNG structure</dt><dd>{r.tail === 0 ? 'Ends cleanly at IEND.' : `${r.tail.toLocaleString()} bytes follow IEND${r.zipTail ? ' and begin with a ZIP signature (PK)' : ''}.`}</dd></>}
            <dt>SHA-256</dt><dd className="mono">{r.sha}</dd>
          </dl>
          <h2>First bytes</h2><pre>{r.dump}</pre>
        </div>
      )}
    </section>
  );
}
