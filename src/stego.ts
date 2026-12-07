const MAGIC = [0x46, 0x58, 0x53, 0x31]; // "FXS1"
const ix = (k: number) => k + Math.floor(k / 3); // channel index for bit k (alpha skipped)
export async function loadImage(f: File): Promise<ImageData> {
  const b = await createImageBitmap(f); const c = document.createElement('canvas'); c.width = b.width; c.height = b.height;
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height);
}
export const capacity = (d: ImageData) => Math.max(0, Math.floor((d.width * d.height * 3) / 8) - 9);
export const hasAlpha = (d: ImageData) => { for (let i = 3; i < d.data.length; i += 4) if (d.data[i] < 255) return true; return false; };
export function embed(d: ImageData, payload: Uint8Array, flags: number): ImageData {
  const out = new ImageData(new Uint8ClampedArray(d.data), d.width, d.height);
  const h = new Uint8Array(9 + payload.length); h.set(MAGIC); h[4] = flags; new DataView(h.buffer).setUint32(5, payload.length); h.set(payload, 9);
  for (let k = 0; k < h.length * 8; k++) out.data[ix(k)] = (out.data[ix(k)] & 254) | ((h[k >> 3] >> (7 - (k & 7))) & 1);
  return out;
}
const rd = (d: ImageData, from: number, n: number) => { const o = new Uint8Array(n); for (let k = 0; k < n * 8; k++) o[k >> 3] |= (d.data[ix(from * 8 + k)] & 1) << (7 - (k & 7)); return o; };
export function extract(d: ImageData): { flags: number; payload: Uint8Array } | null {
  if (capacity(d) < 0 || d.data.length < 80) return null;
  const h = rd(d, 0, 9); if (!MAGIC.every((v, i) => h[i] === v)) return null;
  const len = new DataView(h.buffer).getUint32(5); if (len > capacity(d)) return null;
  return { flags: h[4], payload: rd(d, 9, len) };
}
export function compare(a: ImageData, b: ImageData) {
  let se = 0, changed = 0, n = 0;
  for (let i = 0; i < a.data.length; i++) { if (i % 4 === 3) continue; const e = a.data[i] - b.data[i]; se += e * e; n++; if (e) changed++; }
  return { psnr: se === 0 ? Infinity : 10 * Math.log10((255 * 255) / (se / n)), changed };
}
export function toPng(d: ImageData): Promise<Blob> {
  const c = document.createElement('canvas'); c.width = d.width; c.height = d.height; c.getContext('2d')!.putImageData(d, 0, 0);
  return new Promise((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error('PNG encoding failed.'))), 'image/png'));
}
const key = async (pw: string, salt: Uint8Array) => {
  const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
};
export async function encrypt(pw: string, data: Uint8Array) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pw, salt), data));
  const o = new Uint8Array(28 + ct.length); o.set(salt); o.set(iv, 16); o.set(ct, 28); return o;
}
export async function decrypt(pw: string, d: Uint8Array) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(16, 28) }, await key(pw, d.slice(0, 16)), d.slice(28)));
}
