import { ExternalLink } from 'lucide-react';
import { Entry, Log } from '../engine';

export const PNG_ZIP_URL = 'https://nuii12.github.io/png-to-zip/';
export function PngZip({ log }: { log: Log }) {
  return (
    <section>
      <h1>PNG ZIP Hider</h1>
      <div className="panel">
        <p>Your existing tool for hiding files inside PNG images. It runs on its own site, separate from FILEX, and opens in a new tab.</p>
        <ul>
          <li>Appends ZIP archives to PNG files and hides several files in one image</li>
          <li>Extracts appended ZIP archives</li>
          <li>Leaves the original PNG image data untouched</li>
          <li>Processes files locally in the browser</li>
        </ul>
        <p className="muted">Tip: open a result in File Inspector to see how many bytes follow the PNG’s IEND chunk.</p>
        <a className="btn" href={PNG_ZIP_URL} target="_blank" rel="noopener noreferrer" onClick={() => log('Open PNG ZIP Hider (external site)', PNG_ZIP_URL, 'info')}>
          <ExternalLink size={15} /> Open PNG ZIP Hider
        </a>
      </div>
    </section>
  );
}
export function HistoryView({ entries, clear }: { entries: Entry[]; clear: () => void }) {
  return (
    <section>
      <h1>Processing History</h1>
      <p className="muted">Stores operation names, file names and dates only. File contents are never kept.</p>
      {entries.length === 0 ? <p className="panel">No operations yet. Inspect a file to get started.</p> : (
        <div className="scroll"><table><thead><tr><th>Date</th><th>Operation</th><th>File</th><th>Result</th><th>Exported</th></tr></thead>
          <tbody>{entries.map((e) => <tr key={e.id}><td>{new Date(e.date).toLocaleString()}</td><td>{e.op}</td><td>{e.file}</td><td>{e.result}</td><td>{e.exported ? 'yes' : 'no'}</td></tr>)}</tbody></table></div>
      )}
      {entries.length > 0 && <button className="ghost" onClick={clear}>Clear history</button>}
    </section>
  );
}
const ACCENTS = ['#8b5cf6', '#6366f1', '#a855f7', '#ec4899', '#14b8a6'];
export function SettingsView(p: { theme: string; setTheme: (t: string) => void; accent: string; setAccent: (a: string) => void; clear: () => void }) {
  return (
    <section>
      <h1>Settings</h1>
      <div className="panel"><h2>Appearance</h2>
        <div className="row"><button className={p.theme === 'dark' ? '' : 'ghost'} onClick={() => p.setTheme('dark')}>Dark</button><button className={p.theme === 'light' ? '' : 'ghost'} onClick={() => p.setTheme('light')}>Light</button></div>
        <div className="row">{ACCENTS.map((c) => <button key={c} aria-label={`Accent ${c}`} className={`sw ${p.accent === c ? 'sel' : ''}`} style={{ background: c }} onClick={() => p.setAccent(c)} />)}</div>
      </div>
      <div className="panel"><h2>Privacy</h2>
        <p>Files are read and processed in this browser tab. FILEX has no server, sends no analytics and stores no file contents. Only your theme, accent and history metadata are saved in local storage. Opening PNG ZIP Hider leaves FILEX for a separate site.</p>
        <button className="ghost" onClick={p.clear}>Clear history</button></div>
      <div className="panel"><h2>About FILEX</h2><p>Version 0.1.0. A local-first file analysis suite.</p></div>
    </section>
  );
}
