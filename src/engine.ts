export type Algo = 'SHA-1' | 'SHA-256' | 'SHA-512';
export const ALGOS: Algo[] = ['SHA-1', 'SHA-256', 'SHA-512'];
export type Entry = { id: string; op: string; file: string; date: string; result: 'ok' | 'error' | 'info'; exported: boolean };
export type Log = (op: string, file: string, result?: Entry['result'], exported?: boolean) => void;

export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`);
export const readBytes = async (f: File) => new Uint8Array(await f.arrayBuffer());
export const digest = async (b: Uint8Array, a: Algo) => toHex(new Uint8Array(await crypto.subtle.digest(a, b)));

type Sig = { name: string; mime: string; exts: string[]; sig: number[]; off?: number };
const S: Sig[] = [
  { name: 'PNG image', mime: 'image/png', exts: ['png'], sig: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { name: 'JPEG image', mime: 'image/jpeg', exts: ['jpg', 'jpeg'], sig: [0xff, 0xd8, 0xff] },
  { name: 'GIF image', mime: 'image/gif', exts: ['gif'], sig: [0x47, 0x49, 0x46, 0x38] },
  { name: 'WebP image', mime: 'image/webp', exts: ['webp'], sig: [0x57, 0x45, 0x42, 0x50], off: 8 },
  { name: 'BMP image', mime: 'image/bmp', exts: ['bmp'], sig: [0x42, 0x4d] },
  { name: 'PDF document', mime: 'application/pdf', exts: ['pdf'], sig: [0x25, 0x50, 0x44, 0x46] },
  { name: 'ZIP container (also DOCX, XLSX, JAR, APK)', mime: 'application/zip', exts: ['zip', 'docx', 'xlsx', 'pptx', 'jar', 'apk', 'epub'], sig: [0x50, 0x4b, 0x03, 0x04] },
  { name: 'GZIP archive', mime: 'application/gzip', exts: ['gz'], sig: [0x1f, 0x8b] },
  { name: '7-Zip archive', mime: 'application/x-7z-compressed', exts: ['7z'], sig: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c] },
  { name: 'RAR archive', mime: 'application/vnd.rar', exts: ['rar'], sig: [0x52, 0x61, 0x72, 0x21] },
  { name: 'ELF executable', mime: 'application/x-elf', exts: ['elf', 'so', 'o'], sig: [0x7f, 0x45, 0x4c, 0x46] },
  { name: 'Windows executable (MZ)', mime: 'application/vnd.microsoft.portable-executable', exts: ['exe', 'dll'], sig: [0x4d, 0x5a] },
  { name: 'MP3 (ID3 tag)', mime: 'audio/mpeg', exts: ['mp3'], sig: [0x49, 0x44, 0x33] },
];
export const detect = (b: Uint8Array) => S.find((s) => s.sig.every((v, i) => b[(s.off ?? 0) + i] === v)) ?? null;

/** Walks PNG chunks to IEND and returns the count of bytes after it (-1 if malformed). */
export function pngTrailing(b: Uint8Array): number {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 8;
  while (p + 12 <= b.length) {
    const len = dv.getUint32(p);
    const type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
    if (type === 'IEND') return b.length - (p + 12);
    p += 12 + len;
  }
  return -1;
}

export function hexDump(b: Uint8Array, n = 128) {
  const rows: string[] = [];
  for (let i = 0; i < Math.min(n, b.length); i += 16) {
    const c = Array.from(b.slice(i, i + 16));
    rows.push(`${i.toString(16).padStart(8, '0')}  ${c.map((x) => x.toString(16).padStart(2, '0')).join(' ').padEnd(47)}  ${c.map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : '.')).join('')}`);
  }
  return rows.join('\n');
}

export function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function saveBlob(name: string, blob: Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
