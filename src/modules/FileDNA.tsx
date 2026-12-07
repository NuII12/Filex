import { useState } from 'react';
import { Dropzone } from '../components/Dropzone';
import { ALGOS, Algo, Log, digest, download, fmtSize, readBytes } from '../engine';

type Item = { name: string; size: number; h: Record<Algo, string> };
export function FileDNA({ log }: { log: Log }) {
  const [items, setItems] = useState<Item[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function add(files: File[]) {
    setBusy(true); setErr('');
    try {
      const next = [...items];
      for (const f of files) {
        if (next.length >= 2) break;
        const b = await readBytes(f);
        const vals = await Promise.all(ALGOS.map((a) => digest(b, a)));
        next.push({ name: f.name, size: f.size, h: Object.fromEntries(ALGOS.map((a, i) => [a, vals[i]])) as Record<Algo, string> });
        log('Fingerprint', f.name);
      }
      setItems(next);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Hashing failed.'); }
    setBusy(false);
  }
  function report() {
    const t = items.map((i) => `${i.name} (${i.size} bytes)\n${ALGOS.map((a) => `  ${a}: ${i.h[a]}`).join('\n')}`).join('\n\n');
    const c = items.length === 2 ? `\n\nIdentical: ${ALGOS.every((a) => items[0].h[a] === items[1].h[a]) ? 'yes' : 'no'}` : '';
    download('filex-report.txt', t + c); log('Export report', items.map((i) => i.name).join(' vs '), 'ok', true);
  }
  return (
    <section>
      <h1>FileDNA</h1>
      <p className="muted">Hash up to two files and compare them. MD5 is not offered yet: the browser’s Web Crypto API does not include it.</p>
      {items.length < 2 && <Dropzone onFiles={add} multiple label={items.length ? 'Add a second file to compare' : 'Drop one or two files'} />}
      {busy && <p className="muted">Hashing…</p>}{err && <p className="err">{err}</p>}
      {items.map((i, n) => (
        <div className="panel" key={n}><h2>{i.name} <small className="muted">{fmtSize(i.size)}</small></h2>
          <dl>{ALGOS.map((a) => <><dt key={a}>{a}</dt><dd className="mono">{i.h[a]}</dd></>)}</dl></div>
      ))}
      {items.length === 2 && <p className="panel">{ALGOS.every((a) => items[0].h[a] === items[1].h[a]) ? <b className="okc">The two files are byte-identical.</b> : <b className="warn">The files differ.</b>}</p>}
      {items.length > 0 && <div className="row"><button onClick={report}>Export report</button><button className="ghost" onClick={() => setItems([])}>Clear files</button></div>}
    </section>
  );
}
