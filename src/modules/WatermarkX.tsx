import { useEffect, useRef, useState } from 'react';
import { Dropzone } from '../components/Dropzone';
import { Log, saveBlob } from '../engine';
import { capacity, embed, extract, hasAlpha, loadImage, toPng } from '../stego';

const POS = ['Top left', 'Top center', 'Top right', 'Middle left', 'Center', 'Middle right', 'Bottom left', 'Bottom center', 'Bottom right'];
export function WatermarkX({ log }: { log: Log }) {
  const [bmp, setBmp] = useState<ImageBitmap | null>(null); const [name, setName] = useState(''); const [url, setUrl] = useState('');
  const [text, setText] = useState('© FILEX'); const [pos, setPos] = useState(8); const [op, setOp] = useState(0.5); const [size, setSize] = useState(5);
  const [color, setColor] = useState('#ffffff'); const [inv, setInv] = useState(false); const [msg, setMsg] = useState(''); const cv = useRef<HTMLCanvasElement>(null);
  async function open(fs: File[]) { const f = fs[0]; if (!f) return; try { setBmp(await createImageBitmap(f)); setName(f.name); setUrl(URL.createObjectURL(f)); setMsg(''); log('Open in WatermarkX', f.name); } catch { setMsg('The browser could not decode this image.'); } }
  useEffect(() => {
    const c = cv.current; if (!bmp || !c) return; c.width = bmp.width; c.height = bmp.height;
    const x = c.getContext('2d')!; x.drawImage(bmp, 0, 0);
    const fs = Math.max(10, (bmp.width * size) / 100), pad = fs * 0.6, col = pos % 3, row = Math.floor(pos / 3);
    x.font = `${fs}px sans-serif`; x.globalAlpha = op; x.fillStyle = color;
    x.textAlign = (['left', 'center', 'right'] as const)[col]; x.textBaseline = (['top', 'middle', 'bottom'] as const)[row];
    x.fillText(text, pad + (col * (c.width - 2 * pad)) / 2, pad + (row * (c.height - 2 * pad)) / 2);
  }, [bmp, text, pos, op, size, color]);
  async function save() {
    const c = cv.current; if (!c) return; setMsg('');
    try {
      let blob: Blob;
      if (inv) {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
        if (hasAlpha(d)) throw new Error('Invisible watermarks need an image without transparent pixels.');
        const t = new TextEncoder().encode(text), p = new Uint8Array(1 + t.length); p.set(t, 1);
        if (p.length > capacity(d)) throw new Error('The watermark text is too long for this image.');
        blob = await toPng(embed(d, p, 0));
      } else blob = await new Promise<Blob>((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error('PNG encoding failed.'))), 'image/png'));
      saveBlob(`watermarked-${name.replace(/\.[^.]+$/, '')}.png`, blob); log(inv ? 'Watermark (visible + invisible)' : 'Watermark (visible)', name, 'ok', true);
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Export failed.'); }
  }
  async function verify(fs: File[]) {
    if (!fs[0]) return;
    try { const r = extract(await loadImage(fs[0])); setMsg(r && r.payload[0] === 0 && !(r.flags & 1) ? `Invisible watermark found: “${new TextDecoder().decode(r.payload.slice(1))}”` : 'No FILEX invisible watermark found. It does not survive resizing, JPEG compression or screenshots.'); log('Verify watermark', fs[0].name); }
    catch { setMsg('The browser could not decode this image.'); }
  }
  return (
    <section>
      <h1>WatermarkX</h1>
      <p className="muted">Adds a visible text watermark and, optionally, the same text hidden in the pixels. Output is always PNG.</p>
      <Dropzone onFiles={open} label="Drop an image to watermark" />
      {bmp && <div className="panel">
        <div className="row"><input value={text} onChange={(e) => setText(e.target.value)} aria-label="Watermark text" />
          <select value={pos} onChange={(e) => setPos(+e.target.value)} aria-label="Position">{POS.map((p, i) => <option key={p} value={i}>{p}</option>)}</select>
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Colour" /></div>
        <div className="row"><label className="muted">Opacity {Math.round(op * 100)}% <input type="range" min={0.05} max={1} step={0.05} value={op} onChange={(e) => setOp(+e.target.value)} /></label>
          <label className="muted">Size {size}% <input type="range" min={1} max={20} value={size} onChange={(e) => setSize(+e.target.value)} /></label>
          <label className="muted"><input type="checkbox" checked={inv} onChange={(e) => setInv(e.target.checked)} /> Also hide the text invisibly</label></div>
        <div className="two"><div><p className="muted">Before</p><img className="pv" src={url} alt="Before" /></div><div><p className="muted">After</p><canvas ref={cv} className="pv" /></div></div>
        <button onClick={save}>Download PNG</button></div>}
      <Dropzone onFiles={verify} label="Verify: drop an image to look for an invisible watermark" />
      {msg && <p className="muted">{msg}</p>}
    </section>
  );
}
