import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
export function Dropzone({ onFiles, label, multiple = false }: { onFiles: (f: File[]) => void; label: string; multiple?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <button type="button" className={`drop ${over ? 'over' : ''}`} onClick={() => ref.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFiles(Array.from(e.dataTransfer.files)); }}>
      <Upload size={18} /><span>{label}</span><small>Files stay in this browser tab. Nothing is uploaded.</small>
      <input ref={ref} type="file" hidden multiple={multiple} onChange={(e) => { onFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
    </button>
  );
}
