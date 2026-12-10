# Framer Next.js Exporter

A Framer Plugin that exports your Framer site into a runnable **Next.js 15 App Router** project with all CMS collections stored as local JSON files (`data/cms/*.json`).

## Features

- **CMS to JSON**: Exports every Framer CMS collection to `data/cms/*.json`, generates `data/cms/collections.json`, `/cms` explorer pages, and `/api/cms/[collection]` API routes.
- **Dual-Engine Rendering**:
  - **Published Framer Snapshot**: Captures compiled SSR HTML, per-page CSS, fonts, animations, counters, slideshows, tickers, FAQ accordions, and downloads media assets locally.
  - **Canvas Node Fallback**: Exports Framer design tokens (`tokens.css`), pages, breakpoints, and responsive React components (`FramerNodeRenderer`).
- **One-Click Local Export or ZIP Download**: Write directly to a local Next.js folder during dev (`vite dev`) or download a complete `.zip` archive.

## Development

```bash
npm install
npm run dev
```

Then open the plugin inside Framer (`Plugins -> Open Development Plugin`) using the local HTTPS URL printed by Vite.

## Build & Verify

```bash
npx tsc --noEmit
npm run lint
npm run build
```
