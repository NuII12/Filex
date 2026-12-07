import { useState } from 'react';
import { Dropzone } from '../components/Dropzone';
import { Log, fmtSize, saveBlob } from '../engine';
import { capacity, compare, decrypt, embed, encrypt, extract, hasAlpha, loadImage, toPng } from '../stego';

type Img = { name: string; data: ImageData; url: string };
type Out = { url: string; blob: Blob; psnr: number; changed: number; used: number };
export function StegaLab({ log }: { log: Log }) {
  const [mode, setMode] = useState<'hide' | 'extract'>('hide'); const [img, setImg] = useState<Img | null>(null);
  const [text, setText] = useState(''); const [file, setFile] = useState<File | null>(null); const [pw, setPw] = useState('');
  const [msg, setMsg] = useState(''); const [out, setOut] = useState<Out | null>(null); const [found, setFound] = useState('');
  async function open(fs: File[]) {
    const f = fs[0]; if (!f) return; setOut(null); setMsg(''); setFound('');
    if (!/\.(png|bmp)$/i.test(f.name)) return setMsg('Use a PNG or BMP image. JPEG and WebP are lossy and would destroy the hidden data.');
    try { setImg({ name: f.name, data: await loadImage(f), url: URL.createObjectURL(f) }); } catch { setMsg('The browser could not decode this image.'); }
  }
  async function hide() {
    if (!img) return; setMsg('');
    try {
      if (hasAlpha(img.data)) throw new Error('This image has transparent pixels, which would corrupt hidden bits. Flatten it onto a solid background first.');
      let p: Uint8Array;
      if (file) { const n = new TextEncoder().encode(file.name).slice(0, 255), d = new Uint8Array(await file.arrayBuffer()); p = new Uint8Array(2 + n.length + d.length); p[0] = 1; p[1] = n.length; p.set(n, 2); p.set(d, 2 + n.length); }
      else { if (!text) throw new Error('Enter text to hide, or choose a file.'); const t = new TextEncoder().encode(text); p = new Uint8Array(1 + t.length); p.set(t, 1); }
      if (pw) p = await encrypt(pw, p);
      if (p.length > capacity(img.data)) throw new Error(`The payload is ${fmtSize(p.length)} but this image holds ${fmtSize(capacity(img.data))}.`);
      const res = embed(img.data, p, pw ? 1 : 0), blob = await toPng(res);
      setOut({ url: URL.createObjectURL(blob), blob, used: p.length, ...compare(img.data, res) }); log('Hide data', img.name);
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Hiding failed.'); log('Hide data', img.name, 'error'); }
  }
  async function reveal() {
    if (!img) return; setMsg(''); setFound('');
    try {
      const r = extract(img.data); if (!r) throw new Error('No FILEX hidden data found. Only data hidden by StegaLab or WatermarkX can be read.');
      let p = r.payload;
      if (r.flags & 1) { if (!pw) throw new Error('This data is password-protected. Enter the password.'); try { p = await decrypt(pw, p); } catch { throw new Error('Wrong password, or the data is damaged.'); } }
      if (p[0] === 1) { const n = p[1], name = new TextDecoder().decode(p.slice(2, 2 + n)) || 'hidden.bin'; saveBlob(name, new Blob([p.slice(2 + n)])); setFound(`Extracted file “${name}” (${fmtSize(p.length - 2 - n)}) and started its download.`); log('Extract hidden file', img.name, 'ok', true); }
      else { setFound(new TextDecoder().decode(p.slice(1))); log('Extract hidden text', img.name); }
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Extraction failed.'); log('Extract hidden data', img.name, 'error'); }
  }
  return (
    <section>
      <h1>StegaLab</h1>
      <p className="muted">Hides data in the lowest bit of each colour channel. Works only with lossless PNG and BMP; the result is always saved as PNG. Sharing it through apps that recompress images will destroy the hidden data.</p>
      <div className="row"><button className={mode === 'hide' ? '' : 'ghost'} onClick={() => setMode('hide')}>Hide</button><button className={mode === 'extract' ? '' : 'ghost'} onClick={() => setMode('extract')}>Extract</button></div>
      <Dropzone onFiles={open} label={mode === 'hide' ? 'Drop a PNG or BMP cover image' : 'Drop the image with hidden data'} />
      {img && <div className="panel">
        <p>{img.name}: {img.data.width}×{img.data.height}, capacity {fmtSize(capacity(img.data))}</p>
        {mode === 'hide' && <>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Text to hide" disabled={!!file} aria-label="Text to hide" />
          <div className="row"><label className="muted">or a file <input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label></div></>}
        <div className="row"><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password (optional, AES-256-GCM)" aria-label="Password" />
          <button onClick={mode === 'hide' ? hide : reveal}>{mode === 'hide' ? 'Hide data' : 'Extract data'}</button></div>
      </div>}
      {msg && <p className="err">{msg}</p>}{found && <pre>{found}</pre>}
      {out && img && <div className="panel">
        <p>Used {fmtSize(out.used)} of {fmtSize(capacity(img.data))}. {out.changed.toLocaleString()} colour values changed; PSNR {out.psnr === Infinity ? '∞' : out.psnr.toFixed(1)} dB (above about 45 dB is visually indistinguishable).</p>
        <div className="two"><div><p className="muted">Original</p><img className="pv" src={img.url} alt="Original" /></div><div><p className="muted">With hidden data</p><img className="pv" src={out.url} alt="Result" /></div></div>
        <button onClick={() => { saveBlob(`stego-${img.name.replace(/\.[^.]+$/, '')}.png`, out.blob); log('Export stego image', img.name, 'ok', true); }}>Download PNG</button></div>}
    </section>
  );
}
