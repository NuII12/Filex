import { useState } from 'react';
import { Dropzone } from '../components/Dropzone';
import { Log, readBytes, saveBlob } from '../engine';

const PAGE = 256;
const hex2 = (v: number) => v.toString(16).padStart(2, '0');
const parseHex = (s: string) => { const h = s.replace(/\s+/g, ''); return /^([0-9a-f]{2})+$/i.test(h) ? Uint8Array.from(h.match(/../g)!, (x) => parseInt(x, 16)) : null; };
function findAt(d: Uint8Array, p: Uint8Array, from: number) {
  for (let i = from; i <= d.length - p.length; i++) { let j = 0; while (j < p.length && d[i + j] === p[j]) j++; if (j === p.length) return i; }
  return -1;
}
export function BinaryForge({ log }: { log: Log }) {
  const [name, setName] = useState(''); const [orig, setOrig] = useState<Uint8Array | null>(null); const [cur, setCur] = useState<Uint8Array | null>(null);
  const [page, setPage] = useState(0); const [find, setFind] = useState(''); const [rep, setRep] = useState(''); const [go, setGo] = useState('');
  const [hit, setHit] = useState(-1); const [sel, setSel] = useState(-1); const [msg, setMsg] = useState('');
  async function open(fs: File[]) {
    const f = fs[0]; if (!f) return;
    const b = await readBytes(f); setName(f.name); setOrig(b); setCur(b.slice()); setPage(0); setHit(-1); setSel(-1); setMsg(''); log('Open in BinaryForge', f.name);
  }
  if (!cur || !orig) return <section><h1>BinaryForge</h1><p className="muted">Hex editor with search, replace and a diff against the original.</p><Dropzone onFiles={open} label="Drop a file to edit" /></section>;
  const pages = Math.max(1, Math.ceil(cur.length / PAGE));
  const changed = cur.reduce((n, v, i) => n + (v !== orig[i] ? 1 : 0), 0);
  const pat = parseHex(find);
  const next = () => {
    if (!pat) return setMsg('Enter bytes as hex, for example 89 50 4E 47.');
    let i = findAt(cur, pat, hit + 1); if (i < 0) i = findAt(cur, pat, 0);
    if (i < 0) { setHit(-1); return setMsg('Not found.'); }
    setHit(i); setPage(Math.floor(i / PAGE)); setMsg(`Match at offset 0x${i.toString(16)}.`);
  };
  const replaceAll = () => {
    const b = parseHex(rep);
    if (!pat || !b) return setMsg('Both fields need hex bytes.');
    if (pat.length !== b.length) return setMsg('The replacement must be the same length as the search bytes.');
    const n = cur.slice(); let c = 0;
    for (let i = findAt(n, pat, 0); i >= 0; i = findAt(n, pat, i + pat.length)) { n.set(b, i); c++; }
    setCur(n); setMsg(`${c} occurrence${c === 1 ? '' : 's'} replaced.`);
  };
  const jump = () => {
    const v = /^0x/i.test(go.trim()) ? parseInt(go, 16) : parseInt(go, 10);
    if (isNaN(v) || v < 0 || v >= cur.length) return setMsg(`Offset must be between 0 and ${cur.length - 1}.`);
    setPage(Math.floor(v / PAGE)); setSel(v);
  };
  return (
    <section>
      <h1>BinaryForge <small className="muted">{name}</small></h1>
      <div className="panel row tools">
        <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find hex, e.g. 50 4B" aria-label="Find bytes" />
        <button onClick={next}>Find next</button>
        <input value={rep} onChange={(e) => setRep(e.target.value)} placeholder="Replace with (same length)" aria-label="Replacement bytes" />
        <button className="ghost" onClick={replaceAll}>Replace all</button>
        <input value={go} onChange={(e) => setGo(e.target.value)} placeholder="Offset (0x1F or 31)" aria-label="Offset" />
        <button className="ghost" onClick={jump}>Go</button>
      </div>
      {msg && <p className="muted">{msg}</p>}
      <div className="hexgrid">
        {Array.from({ length: 16 }, (_, r) => {
          const o = page * PAGE + r * 16; if (o >= cur.length) return null;
          const row = Array.from(cur.slice(o, o + 16));
          return (
            <div className="hexrow" key={o}><span className="off">{o.toString(16).padStart(8, '0')}</span>
              {row.map((v, k) => { const i = o + k; return (
                <input key={`${i}-${v}`} className={`cell ${v !== orig[i] ? 'chg' : ''} ${hit >= 0 && i >= hit && i < hit + (pat?.length ?? 1) ? 'hit' : ''}`} defaultValue={hex2(v)} maxLength={2} aria-label={`Byte at offset ${i}`}
                  onFocus={() => setSel(i)} onBlur={(e) => { const t = e.target.value; if (/^[0-9a-f]{2}$/i.test(t)) { const p = parseInt(t, 16); if (p !== v) { const n = cur.slice(); n[i] = p; setCur(n); } } else e.target.value = hex2(v); }} />); })}
              <span className="asc">{row.map((v) => (v >= 32 && v < 127 ? String.fromCharCode(v) : '.')).join('')}</span></div>
          );
        })}
      </div>
      <div className="row"><button className="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="muted">Page {page + 1} of {pages}</span>
        <button className="ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button></div>
      {sel >= 0 && sel < cur.length && <p className="mono">Offset 0x{sel.toString(16)} · hex {hex2(cur[sel])} · decimal {cur[sel]} · binary {cur[sel].toString(2).padStart(8, '0')}{cur[sel] !== orig[sel] && ` · original ${hex2(orig[sel])}`}</p>}
      <div className="panel row"><span>{changed} byte{changed === 1 ? '' : 's'} differ from the original.</span>
        <button disabled={!changed} onClick={() => { saveBlob(`edited-${name}`, new Blob([cur])); log('Export edited file', name, 'ok', true); }}>Export edited file</button>
        <button className="ghost" disabled={!changed} onClick={() => { setCur(orig.slice()); setMsg('Reverted to the original.'); }}>Revert all</button></div>
    </section>
  );
}
