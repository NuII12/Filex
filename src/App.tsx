import { useCallback, useEffect, useState } from 'react';
import { Binary, Bug, EyeOff, Fingerprint, FolderArchive, History, LayoutGrid, ExternalLink, Package, ScanSearch, Settings, Shuffle, Stamp, Tags, type LucideIcon } from 'lucide-react';
import { Entry, Log } from './engine';
import { Inspector } from './modules/Inspector';
import { FileDNA } from './modules/FileDNA';
import { HistoryView, PngZip, SettingsView } from './modules/Misc';

const NAV: { id: string; label: string; icon: LucideIcon; ready: boolean }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid, ready: true },
  { id: 'inspector', label: 'File Inspector', icon: ScanSearch, ready: true },
  { id: 'binaryforge', label: 'BinaryForge', icon: Binary, ready: false },
  { id: 'stegalab', label: 'StegaLab', icon: EyeOff, ready: false },
  { id: 'metahunter', label: 'MetaHunter', icon: Tags, ready: false },
  { id: 'archive', label: 'Archive Explorer', icon: FolderArchive, ready: false },
  { id: 'filemorph', label: 'FileMorph', icon: Shuffle, ready: false },
  { id: 'corruptlab', label: 'CorruptLab', icon: Bug, ready: false },
  { id: 'watermarkx', label: 'WatermarkX', icon: Stamp, ready: false },
  { id: 'filedna', label: 'FileDNA', icon: Fingerprint, ready: true },
  { id: 'containerx', label: 'ContainerX', icon: Package, ready: false },
  { id: 'pngzip', label: 'PNG ZIP Hider', icon: ExternalLink, ready: true },
  { id: 'history', label: 'Processing History', icon: History, ready: true },
  { id: 'settings', label: 'Settings', icon: Settings, ready: true },
];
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
  const ready = NAV.filter((n) => n.ready).length;
  const view = {
    overview: <section><h1>FILEX</h1><p className="muted">Inspect, fingerprint and analyze files without leaving your browser.</p>
      <div className="panel"><p>{ready} of {NAV.length - 1} workspaces are available; {hist.length} operations recorded on this device.</p>
        <p className="muted">Greyed-out modules are not built yet. They will appear here as they ship.</p></div></section>,
    inspector: <Inspector log={log} />, filedna: <FileDNA log={log} />, pngzip: <PngZip log={log} />,
    history: <HistoryView entries={hist} clear={() => setHist([])} />,
    settings: <SettingsView theme={theme} setTheme={setTheme} accent={accent} setAccent={setAccent} clear={() => setHist([])} />,
  }[route] ?? null;
  return (
    <div className="app">
      <nav aria-label="Modules"><div className="brand">FILEX</div>
        {NAV.map(({ id, label, icon: I, ready: ok }) => (
          <a key={id} href={ok ? `#${id}` : undefined} aria-disabled={!ok} className={`${route === id ? 'cur' : ''} ${ok ? '' : 'off'}`} title={ok ? label : `${label} is not built yet`}><I size={16} />{label}</a>
        ))}
      </nav>
      <main>{view ?? <section><h1>Not available yet</h1><p className="muted">This module has not been built.</p></section>}</main>
    </div>
  );
}
