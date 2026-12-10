# Worldpane Adaptation (`worldpane` branch)

This branch maintains the offline **AI Live Wallpaper (Worldpane)** adaptation of [acamposuribe/p5.brush](https://github.com/acamposuribe/p5.brush) (MIT).

## Branch Model
- `main`: Clean upstream mirror of `acamposuribe/p5.brush`. Never commit Worldpane changes here.
- `worldpane`: Additive adaptation under `worldpane/` only (zero edits to upstream files for conflict-free `git merge main`).

## What Is Adapted
- Hybrid two-layer Wallpaper SDK v2 runtime (`worldpane/entry.js`):
  - Bottom WebGL2 layer (`p5.brush` standalone, zero p5.js, zero Three.js) renders spectral wet-in-wet watercolor washes, cold-press granulation, and natural pen/charcoal/pastel hatching once per composition/chapter and supports instant incremental `paintOverlay()` brush blooms on tap/drag.
  - Top transparent Canvas2D layer drives smooth 30fps ambient life (petals, ripples, mist, glowing halos) + oversized-bleed cursor parallax via `window.wallpaper.loop`.
- Native `window.wallpaper.state` / `setState` / `parameters` / `maxPixelRatio` / `contentReady()` lifecycle.

## Build Offline Artifact
```bash
node worldpane/build-engine.mjs --out dist
```
Outputs:
- `dist/watercolor-brush-engine.js` (~134 KB minified ESM, zero remote URLs, zero Web Workers)
- `dist/WATERCOLOR-BRUSH-LICENSE.txt` (verbatim upstream MIT license)
- `dist/watercolor-brush.md` (concise API playbook for AI Creation Workbench)
