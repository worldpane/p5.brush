import * as brush from '../dist/brush.esm.js';
export { brush };

function makePaperGrain(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const d = img.data;
  let s = 1337;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const fine = (rand() - 0.5) * 18;
      const weave = Math.sin(x * 0.45 + Math.sin(y * 0.2)) * 3.5 + Math.cos(y * 0.48) * 3.5;
      const v = Math.max(225, Math.min(255, Math.round(247 + fine + weave)));
      d[i] = v; d[i + 1] = v - 2; d[i + 2] = v - 5; d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function createWatercolorScene(opts = {}) {
  const wp = window.wallpaper;
  const bleedPx = opts.parallaxBleed ?? 18;
  const bgColor = opts.bg || '#f6efe2';
  const paperAlpha = opts.paperGrain ?? 0.30;
  const brushScale = opts.brushScale ?? 1.5;

  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
  document.body.style.background = bgColor;

  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;overflow:hidden;background:' + bgColor + ';';
  document.body.appendChild(root);

  const stage = document.createElement('div');
  stage.style.cssText = 'position:absolute;inset:-' + bleedPx + 'px;will-change:transform;';
  root.appendChild(stage);

  let W = Math.max(320, Math.round(window.innerWidth || 1280)) + bleedPx * 2;
  let H = Math.max(240, Math.round(window.innerHeight || 720)) + bleedPx * 2;
  const maxDpr = Number(wp?.maxPixelRatio) || 1.5;
  let dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, maxDpr, 1.5));

  const paintCanvas = brush.createCanvas(W, H, { parent: stage, pixelDensity: dpr, id: 'wc-paint' });
  paintCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
  brush.angleMode(brush.DEGREES);
  brush.scaleBrushes(brushScale * (Math.min(W, H) / 720));

  const fxCanvas = document.createElement('canvas');
  fxCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
  fxCanvas.width = Math.round(W * dpr);
  fxCanvas.height = Math.round(H * dpr);
  stage.appendChild(fxCanvas);

  const grainCanvas = makePaperGrain(256);
  const grainEl = document.createElement('div');
  grainEl.style.cssText =
    'position:fixed;inset:0;pointer-events:none;mix-blend-mode:multiply;opacity:' +
    paperAlpha +
    ';background-image:url(' +
    grainCanvas.toDataURL('image/png') +
    ');background-size:256px 256px;';
  root.appendChild(grainEl);

  const fxCtx = fxCanvas.getContext('2d');
  let state = Object.assign({}, opts.initialState || {}, wp?.state || {});
  let params = Object.assign({}, opts.defaultParams || {}, wp?.parameters || {});
  let interactive = Boolean(wp?.interactive);
  let curX = 0.5, curY = 0.5, smoothX = 0.5, smoothY = 0.5;
  let dragging = false;
  let lastPaintX = 0, lastPaintY = 0;
  let elapsed = 0;

  const setState = (patch) => {
    state = Object.assign({}, state, patch);
    wp?.setState?.(state);
  };

  function getEnv() {
    return { W, H, dpr, state, setState, params, interactive, cursor: { x: smoothX, y: smoothY } };
  }

  function withCanvas(fn) {
    brush.load(paintCanvas);
    brush.push();
    brush.translate(-W / 2, -H / 2);
    try {
      fn(brush, getEnv());
    } finally {
      brush.pop();
      brush.render();
    }
  }

  function repaint(clearHex) {
    brush.load(paintCanvas);
    brush.clear(clearHex || opts.bg || '#f6efe2');
    brush.seed(opts.seed ?? 42);
    brush.noiseSeed(opts.seed ?? 42);
    if (typeof opts.onPaint === 'function') {
      withCanvas((b, env) => opts.onPaint(b, env));
    }
  }

  function paintOverlay(fn) {
    withCanvas((b, env) => fn(b, env));
  }

  function resize() {
    const nextW = Math.max(320, Math.round(window.innerWidth || 1280)) + bleedPx * 2;
    const nextH = Math.max(240, Math.round(window.innerHeight || 720)) + bleedPx * 2;
    if (nextW === W && nextH === H) return;
    W = nextW; H = nextH;
    paintCanvas.width = Math.round(W * dpr);
    paintCanvas.height = Math.round(H * dpr);
    fxCanvas.width = Math.round(W * dpr);
    fxCanvas.height = Math.round(H * dpr);
    brush.load(paintCanvas);
    repaint();
  }

  const toCanvasXY = (clientX, clientY) => {
    const rect = paintCanvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * W;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * H;
    return { x, y, nx: x / W, ny: y / H };
  };

  const fireTap = (clientX, clientY) => {
    const pt = toCanvasXY(clientX, clientY);
    if (typeof opts.onTap === 'function') {
      opts.onTap(Object.assign(pt, getEnv(), { repaint, paintOverlay, brush }));
    }
  };

  window.addEventListener('pointermove', (e) => {
    curX = Math.max(0, Math.min(1, e.clientX / Math.max(1, window.innerWidth)));
    curY = Math.max(0, Math.min(1, e.clientY / Math.max(1, window.innerHeight)));
    if (dragging && interactive && typeof opts.onDragPaint === 'function') {
      const pt = toCanvasXY(e.clientX, e.clientY);
      const dist = Math.hypot(pt.x - lastPaintX, pt.y - lastPaintY);
      if (dist >= 16) {
        opts.onDragPaint(Object.assign(pt, { prevX: lastPaintX, prevY: lastPaintY }, getEnv(), { paintOverlay, repaint, brush }));
        lastPaintX = pt.x; lastPaintY = pt.y;
      }
    }
  });
  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('[data-wallpaper-controls]')) return;
    const pt = toCanvasXY(e.clientX, e.clientY);
    lastPaintX = pt.x; lastPaintY = pt.y;
    dragging = true;
    fireTap(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointercancel', () => { dragging = false; });
  window.addEventListener('wallpaper:beforeinteractionend', () => { dragging = false; });

  wp?.onAmbientTap?.((tap) => {
    const cx = (tap?.x ?? 0.5) * window.innerWidth;
    const cy = (tap?.y ?? 0.5) * window.innerHeight;
    fireTap(cx, cy);
  });
  wp?.onParameters?.((next) => {
    params = Object.assign({}, params, next);
    if (typeof opts.onParameters === 'function') {
      opts.onParameters(params, Object.assign(getEnv(), { repaint, paintOverlay, brush }));
    }
  });
  wp?.onState?.((next) => {
    state = Object.assign({}, state, next || {});
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 160);
  });

  repaint();

  function tick(dt, frame) {
    elapsed += dt;
    interactive = Boolean(frame?.interactive ?? wp?.interactive);
    if (frame?.cursor && typeof frame.cursor.x === 'number') {
      curX = frame.cursor.x; curY = frame.cursor.y;
    }
    smoothX += (curX - smoothX) * Math.min(1, dt * 4.5);
    smoothY += (curY - smoothY) * Math.min(1, dt * 4.5);
    const px = (0.5 - smoothX) * bleedPx * 1.4;
    const py = (0.5 - smoothY) * bleedPx * 1.4;
    stage.style.transform = 'translate3d(' + px.toFixed(2) + 'px,' + py.toFixed(2) + 'px,0)';

    fxCtx.save();
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCtx.clearRect(0, 0, W, H);
    if (typeof opts.onAnimate === 'function') {
      opts.onAnimate(fxCtx, elapsed, dt, Object.assign(getEnv(), { repaint, paintOverlay, brush }));
    }
    fxCtx.restore();
  }

  tick(0.016, { interactive });
  wp?.contentReady?.();

  if (typeof wp?.loop === 'function') {
    wp.loop((frame) => {
      const dt = Math.min(0.05, Math.max(0.001, Number(frame?.dt) || 1 / 30));
      tick(dt, frame);
    });
  } else {
    let prev = performance.now();
    const raf = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      tick(dt, { interactive: true });
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }

  return { brush, repaint, paintOverlay, getEnv, setState };
}
