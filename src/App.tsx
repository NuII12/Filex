import { useCallback, useEffect, useState } from 'react';
import { Binary, Bug, EyeOff, Fingerprint, FolderArchive, History, LayoutGrid, ExternalLink, Package, ScanSearch, Settings, Shuffle, Stamp, Tags, type LucideIcon } from 'lucide-react';
import { Entry, Log } from './engine';
import { Inspector } from './modules/Inspector';
import { FileDNA } from './modules/FileDNA';
import { BinaryForge } from './modules/BinaryForge';
import { ArchiveExplorer } from './modules/ArchiveExplorer';
import { FileMorph } from './modules/FileMorph';
import { CorruptLab } from './modules/CorruptLab';
import { HistoryView, PngZip, SettingsView } from './modules/Misc';
import { StegaLab } from './modules/StegaLab';
import { MetaHunter } from './modules/MetaHunter';
import { WatermarkX } from './modules/WatermarkX';
import { ContainerX } from './modules/ContainerX';

const NAV: { id: string; label: string; icon: LucideIcon; ready: boolean }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid, ready: true },
  { id: 'inspector', label: 'File Inspector', icon: ScanSearch, ready: true },
  { id: 'binaryforge', label: 'BinaryForge', icon: Binary, ready: true },
  { id: 'stegalab', label: 'StegaLab', icon: EyeOff, ready: true },
  { id: 'metahunter', label: 'MetaHunter', icon: Tags, ready: true },
  { id: 'archive', label: 'Archive Explorer', icon: FolderArchive, ready: true },
  { id: 'filemorph', label: 'FileMorph', icon: Shuffle, ready: true },
  { id: 'corruptlab', label: 'CorruptLab', icon: Bug, ready: true },
  { id: 'watermarkx', label: 'WatermarkX', icon: Stamp, ready: true },
  { id: 'filedna', label: 'FileDNA', icon: Fingerprint, ready: true },
  { id: 'containerx', label: 'ContainerX', icon: Package, ready: true },
  { id: 'pngzip', label: 'PNG ZIP Hider', icon: ExternalLink, ready: true },
  { id: 'history', label: 'Processing History', icon: History, ready: true },
  { id: 'settings', label: 'Settings', icon: Settings, ready: true },
];
const DESC: Record<string, string> = { inspector: 'Identify a file by signature, check its extension and hash it.', binaryforge: 'Edit bytes in a hex view, search, replace and diff.', archive: 'Browse, verify, preview and create ZIP archives.', filemorph: 'Identify formats and re-encode images and text.', corruptlab: 'Damage a copy of a file to test how software copes.', filedna: 'SHA-1, SHA-256 and SHA-512, plus two-file comparison.', pngzip: 'Your PNG ZIP Hider, opened in a new tab.', stegalab: 'Hide text or files in PNG/BMP pixels, with optional password.',
metahunter: 'Read and strip EXIF, PNG text, PDF and Office metadata.',
watermarkx: 'Visible and invisible watermarks, with verification.',
containerx: 'Walk PNG, JPEG and ZIP internals, check and extract parts.', };
const load = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return d; } };

export default function App() {
  const [route, setRoute] = useState(location.hash.slice(1) || 'overview');
  const [hist, setHist] = useState<Entry[]>(() => load('filex.history', []));
  const [theme, setTheme] = useState(() => load('filex.theme', 'dark'));
  const [accent, setAccent] = useState(() => load('filex.accent', '#8b5cf6'));
  useEffect(() => { const f = () => setRoute(location.hash.slice(1) || 'overview'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.setProperty('--accent', accent); localStorage.setItem('filex.theme', JSON.stringify(theme)); localStorage.setItem('filex.accent', JSON.stringify(accent)); }, [theme, accent]);
  useEffect(() => { localStorage.setItem('filex.history', JSON.stringify(hist)); }, [hist]);
  const log: Log = useCallback((op, file, result = 'ok', exported = false) => setHist((h) => [{ id: crypto.randomUUID(), op, file, date: new Date().toISOString(), result, exported }, ...h].slice(0, 200)), []);
  const view = { stegalab: <StegaLab log={log} />, metahunter: <MetaHunter log={log} />, watermarkx: <WatermarkX log={log} />, containerx: <ContainerX log={log} />,
    overview: 
      <section><h1>FILEX</h1><p className="muted">Inspect, edit, convert and fingerprint files without leaving your browser.</p>
      <div className="grid">{NAV.filter((n) => !['overview', 'history', 'settings'].includes(n.id)).map((n) => { const I = n.icon; return n.ready
        ? <a key={n.id} className="card" href={`#${n.id}`}><I size={18} /><b>{n.label}</b><span>{DESC[n.id]}</span></a>
        : <div key={n.id} className="card off"><I size={18} /><b>{n.label}</b><span>Not built yet</span></div>; })}</div>
      <p className="muted">{hist.length} operation{hist.length === 1 ? '' : 's'} recorded on this device.</p></section>,
    inspector: <Inspector log={log} />, binaryforge: <BinaryForge log={log} />, archive: <ArchiveExplorer log={log} />, filemorph: <FileMorph log={log} />, corruptlab: <CorruptLab log={log} />, filedna: <FileDNA log={log} />, pngzip: <PngZip log={log} />,
    history: <HistoryView entries={hist} clear={() => setHist([])} />,
    settings: <SettingsView theme={theme} setTheme={setTheme} accent={accent} setAccent={setAccent} clear={() => setHist([])} />,
  }[route] ?? null;
  return (
    <div className="app">
      <nav aria-label="Modules"><div className="brand"><img src={`${import.meta.env.BASE_URL}icon.png`} alt="" width={26} height={26} />FILEX</div>
        {NAV.map(({ id, label, icon: I, ready: ok }) => (
          <a key={id} href={ok ? `#${id}` : undefined} aria-disabled={!ok} className={`${route === id ? 'cur' : ''} ${ok ? '' : 'off'}`} title={ok ? label : `${label} is not built yet`}><I size={16} />{label}{!ok && <em>Soon</em>}</a>
        ))}
      </nav>
      <main>{view ?? <section><h1>Not available yet</h1><p className="muted">This module has not been built.</p></section>}</main>
    </div>
  );
}
