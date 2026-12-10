# Style Engine Playbook: WebGL2 Spectral Watercolor & Natural Ink (`watercolor-brush`)

Use this playbook when building **authentic wet-in-wet watercolor & pen/ink illustrated wallpapers** powered by the pre-bundled offline `./watercolor-brush-engine.js` engine (adapted from `acamposuribe/p5.brush`, MIT, WebGL2 spectral pigment mixing + granulation + natural pencils/charcoal/pens + Wallpaper SDK v2 built-in).

> **CRITICAL**: `./watercolor-brush-engine.js` and `./WATERCOLOR-BRUSH-LICENSE.txt` are ALREADY pre-bundled beside `index.html`!
> - **Do NOT read `./watercolor-brush-engine.js` source** — use this API reference directly.
> - **Do NOT import Three.js (`vendor/three.module.js`)** — delete unused `vendor/` before final audit (`delete_file({"path":"vendor"})`), preserve `WATERCOLOR-BRUSH-LICENSE.txt`, and credit `acamposuribe/p5.brush (MIT)` in `wallpaper.json` `source`.

---

## 1. Exact Offline HTML Shell & Working Pattern (`index.html`)

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#f5ede0;}</style>
</head>
<body>
<script type="module">
import { createWatercolorScene } from './watercolor-brush-engine.js';

const PALETTES = {
  morning: { bg: '#f6efe3', skyA: '#b8d0de', skyB: '#f2d3be', hillA: '#7a959e', hillB: '#4f6b75', water: '#588296', blossom: '#e895a8', ink: '#2c2520', glow: '#ffd67a' },
  dusk:    { bg: '#efe2d6', skyA: '#d98f7c', skyB: '#6a5b88', hillA: '#5c4d6e', hillB: '#3a3452', water: '#465070', blossom: '#f0a6b8', ink: '#241c1d', glow: '#ffbe55' },
  night:   { bg: '#161b2a', skyA: '#1d2b47', skyB: '#2b3f63', hillA: '#24324d', hillB: '#162033', water: '#1e3352', blossom: '#d98ba6', ink: '#0d1018', glow: '#ffd275' },
};

const petals = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 97) % 1280, y: (i * 53) % 720, r: 3 + (i % 4), sp: 18 + (i % 5) * 6, ph: i * 1.1,
}));
const ripples = [];

const scene = createWatercolorScene({
  bg: '#f6efe3',
  paperGrain: 0.30,
  brushScale: 1.5,
  seed: 42,
  initialState: { chapter: 'morning', lanternsLit: true, blooms: [] },
  defaultParams: { chapter: 'morning', wind: 1.0 },

  // 1. Runs ONCE on boot and whenever repaint() is called (top-left coordinates 0..W, 0..H!)
  onPaint(brush, { W, H, state }) {
    const P = PALETTES[state.chapter] || PALETTES.morning;
    brush.clear(P.bg);

    // Sky wet-in-wet watercolor washes (opacity 0..255, bleed 0..1)
    brush.noStroke();
    brush.fill(P.skyA, 115);
    brush.fillBleed(0.45, 'out', 20, 0.7);
    brush.fillTexture(0.55, 0.35, true, 0.22);
    brush.rect(0, 0, W, H * 0.56);

    brush.fill(P.skyB, 95);
    brush.fillBleed(0.55, 'out', 10, 0.8);
    brush.circle(W * 0.72, H * 0.22, H * 0.26, 0.4);

    // Layered watercolor mountains (polygon washes)
    brush.fill(P.hillA, 145);
    brush.fillBleed(0.32, 'out', null, 0.55);
    brush.fillTexture(0.65, 0.45);
    brush.polygon([[0, H * 0.58], [W * 0.22, H * 0.36], [W * 0.48, H * 0.46], [W * 0.74, H * 0.31], [W, H * 0.48], [W, H * 0.68], [0, H * 0.68]]);

    // Water band with wet granulation
    brush.fill(P.water, 130);
    brush.fillBleed(0.28, 'out', 0, 0.5);
    brush.rect(0, H * 0.62, W, H * 0.38);

    // Pen & ink architecture with procedural hatching!
    brush.noFill();
    brush.hatch(7, 42, { rand: 0.25, continuous: true });
    brush.hatchStyle('HB', P.ink, 0.8);
    brush.set('rotring', P.ink, 1.1);
    brush.rect(W * 0.56, H * 0.43, W * 0.14, H * 0.16);
    brush.noHatch();

    // Repaint saved user watercolor blooms persisted in wallpaper.state!
    brush.noStroke();
    for (const b of (state.blooms || []).slice(-18)) {
      brush.fill(b.c || P.blossom, 145);
      brush.fillBleed(0.48, 'out', null, 0.65);
      brush.fillTexture(0.5, 0.45);
      brush.circle(b.nx * W, b.ny * H, b.r || 28, 0.35);
    }
  },

  // 2. Runs smoothly every frame on the lightweight transparent Canvas2D overlay!
  onAnimate(ctx, t, dt, { W, H, state, params }) {
    const P = PALETTES[state.chapter] || PALETTES.morning;
    const wind = Number(params.wind ?? 1);
    // Warm lantern halos when lit
    if (state.lanternsLit) {
      const pulse = 0.88 + 0.12 * Math.sin(t * 2.6);
      const g = ctx.createRadialGradient(W * 0.63, H * 0.52, 2, W * 0.63, H * 0.52, 68 * pulse);
      g.addColorStop(0, P.glow);
      g.addColorStop(1, 'rgba(255,214,122,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(W * 0.63, H * 0.52, 68 * pulse, 0, Math.PI * 2); ctx.fill();
    }
    // Drifting watercolor petals
    ctx.fillStyle = P.blossom;
    for (const p of petals) {
      p.x = (p.x + (p.sp * wind + Math.sin(t + p.ph) * 10) * dt + W) % W;
      p.y = (p.y + (12 + Math.cos(t * 0.8 + p.ph) * 4) * dt + H) % H;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t + p.ph);
      ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.6, p.r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Expanding water ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i]; rp.age += dt;
      if (rp.age > 2.4) { ripples.splice(i, 1); continue; }
      const k = rp.age / 2.4;
      ctx.strokeStyle = P.glow; ctx.globalAlpha = (1 - k) * 0.55; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.y, 12 + k * 70, 5 + k * 24, 0, 0, Math.PI * 2); ctx.stroke();
    }
  },

  // 3. Ordinary desktop tap & interactive click: paint a real wet watercolor bloom directly onto the canvas!
  onTap({ x, y, nx, ny, state, setState, paintOverlay }) {
    const P = PALETTES[state.chapter] || PALETTES.morning;
    const bloom = { nx: +nx.toFixed(3), ny: +ny.toFixed(3), r: 24 + (state.blooms?.length || 0) % 14, c: P.blossom };
    const blooms = [...(state.blooms || []).slice(-17), bloom];
    setState({ lanternsLit: !state.lanternsLit, blooms });
    ripples.push({ x, y, age: 0 });
    paintOverlay((brush) => {
      brush.noStroke();
      brush.fill(bloom.c, 150);
      brush.fillBleed(0.5, 'out', null, 0.7);
      brush.fillTexture(0.55, 0.45);
      brush.circle(x, y, bloom.r, 0.4);
    });
  },

  // 4. Interactive mode drag: paint live brush strokes onto the watercolor sheet!
  onDragPaint({ x, y, prevX, prevY, state, paintOverlay }) {
    const P = PALETTES[state.chapter] || PALETTES.morning;
    paintOverlay((brush) => {
      brush.noFill();
      brush.set('2B', P.blossom, 1.4);
      brush.line(prevX, prevY, x, y);
    });
  },

  onParameters(p, { state, setState, repaint }) {
    if (p.chapter && PALETTES[p.chapter] && p.chapter !== state.chapter) {
      setState({ chapter: p.chapter });
      repaint(PALETTES[p.chapter].bg);
    }
  },
});
</script>
</body>
</html>
```

---

## 2. `p5.brush` API Quick Reference (`brush` inside `onPaint` / `paintOverlay`)

Coordinates are **top-left `(0..W, 0..H)`** and angles are in **DEGREES** (`brush.translate(-W/2, -H/2)` and `brush.render()` are handled automatically by `onPaint` & `paintOverlay`!).

- **Built-in Brushes (`brush.set(name, hexColor, weight)`)**:
  - Natural dry/ink: `'HB'`, `'2B'`, `'cpencil'`, `'pen'`, `'rotring'`, `'charcoal'`, `'marker'`, `'spray'`, `'2H'`
  - Keep `weight` near `0.6–2.0`; call `brush.noStroke()` when drawing pure watercolor washes.
- **Watercolor Fills (Wet-in-Wet Spectral Pigment)**:
  - `brush.fill(hexColor, opacity0to255)` (use `85–175` for translucent layered glazes!)
  - `brush.fillBleed(strength0to1, 'out' | 'in', angleDegOrNull, softness0to1)` — organic feathered pigment edges!
  - `brush.fillTexture(granulation0to1, pigmentRing0to1, scatterBool, pigmentSplit0to1)` — granulation + dried water-edge rings + warm/cool pigment separation!
  - `brush.wash(hexColor, opacity0to255)` — fast flat wash without wet simulation. `brush.noFill()` / `brush.noWash()`.
- **Hatching & Dry Mass**:
  - `brush.hatch(spacingPx, angleDeg, { rand: 0..1, continuous: true, gradient: 0..1 })` + `brush.hatchStyle(brushName, color, weight)` + `brush.noHatch()`
  - `brush.mass('charcoal' | 'cpencil', color, { precision, strength, gradient, outline })` + `brush.noMass()`
- **Vector Flow Fields** (organic wind-blown clouds, water currents, branches):
  - `brush.field('waves' | 'curved' | 'hand' | 'seabed' | 'spiral')`, `brush.flowLine(x, y, length, angleDeg)`, `brush.noField()`
- **Primitives**:
  - `brush.line(x1, y1, x2, y2)`, `brush.spline([[x,y,pressure?], ...], curvature0to1)`, `brush.rect(x, y, w, h, 'corner'|'center')`, `brush.circle(x, y, r, irregularity0to1)`, `brush.polygon([[x,y], ...])`, `brush.arc(x, y, r, startDeg, endDeg)`.

---

## 3. Watercolor Craft & Performance Rules

1. **Paint in real watercolor order inside `onPaint`**: light translucent washes first (sky, misty distance, water reflection) → mid-tone washes (foliage clusters, roofs, bridges, reflections) → crisp `rotring`/`pen`/`HB` architectural linework & `hatch` shadows last → warm glowing highlights on top!
2. **Never call `repaint()` inside `onAnimate`**: `onPaint` runs ONCE per static composition/chapter change; put all continuous motion (petals, ripples, mist, swaying lantern halos, drifting boats, fireflies) on the fast 2D `onAnimate(ctx, t, dt, env)` overlay!
3. **Interactive painting persists**: Store user tap blooms/marks in `state` (capped to ~20 items) so `onTap` paints immediately via `paintOverlay(...)` AND survives `repaint()` / wallpaper reloads via `window.wallpaper.state`.
4. **Short-prompt depth & crisp ink balance**: Even for a 4–8 word prompt, proactively compose 4 rich depth bands (wet-bleed sky & sun/moon wash → layered distant hills → detailed pen-and-ink hero architecture/bridge/foliage with hatching & warm glowing windows → reflective water/foreground framing branches) rather than a sparse sketch on blank paper. Keep `fillBleed` tighter (`0.12–0.22`) on focal architecture so washes stay legible inside ink lines, and lush `0.35–0.55` for skies, blossoms, and water. Never draw hint text on passive frames.
5. **Critical visual review**: Delete unused `vendor/` before final `audit_package`, keep `WATERCOLOR-BRUSH-LICENSE.txt`, inspect every `render_preview` critically for muddy washes or empty areas, then run `test_interaction` + `complete_task`.
