import { useState } from 'react';
import JSZip from 'jszip';
import { Dropzone } from '../components/Dropzone';
import { Log, fmtSize, readBytes, saveBlob } from '../engine';

type Row = { path: string; dir: boolean; size: number; packed: number | null };
type Sz = { _data?: { compressedSize?: number; uncompressedSize?: number } };
const IMG = /\.(png|jpe?g|gif|webp|bmp)$/i, TXT = /\.(txt|md|json|csv|xml|html?|js|css|log|ya?ml)$/i;

export function ArchiveExplorer({ log }: { log: Log }) {
  const [zip, setZip] = useState<JSZip | null>(null); const [name, setName] = useState(''); const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState(''); const [sel, setSel] = useState<string[]>([]); const [status, setStatus] = useState(''); const [busy, setBusy] = useState(false);
  const [prev, setPrev] = useState<{ path: string; img?: string; txt?: string } | null>(null);

  async function load(data: Uint8Array, label: string) {
    setBusy(true); setStatus(''); setPrev(null); setSel([]);
    try {
      const z = await JSZip.loadAsync(data, { checkCRC32: true });
      const files = Object.values(z.files).filter((f) => !f.dir);
      for (let i = 0; i < files.length; i++) { setStatus(`Verifying CRC-32 ${i + 1}/${files.length}…`); await files[i].async('uint8array'); }
      setZip(z); setName(label);
      setRows(Object.values(z.files).map((f) => { const d = (f as unknown as Sz)._data; return { path: f.name, dir: f.dir, size: d?.uncompressedSize ?? 0, packed: d?.compressedSize ?? null }; }));
      setStatus(`Integrity check passed: all ${files.length} entries match their CRC-32.`); log('Open archive', label);
    } catch (e) { setZip(null); setRows([]); setStatus(`Could not open or verify this file (${e instanceof Error ? e.message : 'unknown error'}). Only ZIP-based archives are supported; RAR, 7z and TAR are not.`); log('Open archive', label, 'error'); }
    setBusy(false);
  }
  async function preview(p: string) {
    if (!zip) return;
    if (IMG.test(p)) setPrev({ path: p, img: URL.createObjectURL(await zip.file(p)!.async('blob')) });
    else if (TXT.test(p)) setPrev({ path: p, txt: (await zip.file(p)!.async('string')).slice(0, 3000) });
    else setPrev({ path: p, txt: 'No preview for this file type.' });
  }
  async function extract() {
    if (!zip) return;
    for (const p of sel) saveBlob(p.split('/').pop() ?? p, await zip.file(p)!.async('blob'));
    log('Extract files', name, 'ok', true);
  }
  async function create(fs: File[]) {
    setBusy(true);
    try {
      const z = new JSZip(); for (const f of fs) z.file(f.name, await f.arrayBuffer());
      saveBlob('archive.zip', await z.generateAsync({ type: 'blob', compression: 'DEFLATE' })); log('Create ZIP', `${fs.length} file(s)`, 'ok', true);
    } catch (e) { setStatus(e instanceof Error ? e.message : 'ZIP creation failed.'); }
    setBusy(false);
  }
  const shown = rows.filter((r) => r.path.toLowerCase().includes(q.toLowerCase()));
  return (
    <section>
      <h1>Archive Explorer</h1>
      <p className="muted">Open ZIP-based archives (ZIP, DOCX, XLSX, JAR, APK, EPUB) or create a new ZIP.</p>
      <div className="two"><Dropzone onFiles={async (f) => f[0] && load(await readBytes(f[0]), f[0].name)} label="Open an archive" /><Dropzone multiple onFiles={create} label="Create a ZIP from files" /></div>
      {busy && <p className="muted">Working…</p>}{status && <p className={status.startsWith('Could') ? 'err' : 'muted'}>{status}</p>}
      {zip && (<>
        <div className="row"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search file names" aria-label="Search archive" /><button disabled={!sel.length} onClick={extract}>Extract {sel.length || ''} selected</button></div>
        <div className="scroll"><table><thead><tr><th></th><th>Name</th><th>Size</th><th>Packed</th><th>Saved</th></tr></thead><tbody>
          {shown.map((r) => (<tr key={r.path}><td>{!r.dir && <input type="checkbox" aria-label={`Select ${r.path}`} checked={sel.includes(r.path)} onChange={(e) => setSel(e.target.checked ? [...sel, r.path] : sel.filter((x) => x !== r.path))} />}</td>
            <td>{r.dir ? r.path : <button className="link" onClick={() => preview(r.path)}>{r.path}</button>}{/\.(zip|jar|apk|docx|xlsx)$/i.test(r.path) && <button className="link" onClick={async () => load(await zip.file(r.path)!.async('uint8array'), `${name} › ${r.path}`)}> open nested</button>}</td>
            <td>{r.dir ? '' : fmtSize(r.size)}</td><td>{r.packed == null ? '' : fmtSize(r.packed)}</td><td>{r.packed != null && r.size > 0 ? `${Math.max(0, 100 - (r.packed / r.size) * 100).toFixed(0)}%` : ''}</td></tr>))}
        </tbody></table></div>
        {prev && <div className="panel"><h2>{prev.path}</h2>{prev.img ? <img className="pv" src={prev.img} alt={prev.path} /> : <pre>{prev.txt}</pre>}</div>}
      </>)}
    </section>
  );
}
