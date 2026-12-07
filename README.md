# FILEX
Local-first file analysis suite (React + TypeScript + Vite). Files never leave the browser.

## Run
    npm install
    npm run dev

## Deploy to GitHub Pages
1. Push to a repo's `main` branch. 2. Settings → Pages → Source: **GitHub Actions**.
The workflow builds with `VITE_BASE=/<repo-name>/` and copies `index.html` to `404.html`. Routing uses URL hashes, so deep links work without server rewrites.

## Status (phase 1)
Available: Overview, File Inspector, FileDNA (SHA-1/256/512 + compare), PNG ZIP Hider (external link), History, Settings.
Planned: BinaryForge, StegaLab, MetaHunter, Archive Explorer, FileMorph, CorruptLab, WatermarkX, ContainerX.
