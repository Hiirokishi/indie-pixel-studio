(function (global) {
  const { PALETTE_LIST, hexToRgb, samplePalette } = global.PixelFX;

  function makeSample(kind) {
    const size = 24;
    const rgba = new Uint8ClampedArray(size * size * 4);
    const set = (x, y, hex) => {
      const ix = Math.round(x), iy = Math.round(y);
      if (ix < 0 || ix >= size || iy < 0 || iy >= size) return;
      const [r, g, b] = hexToRgb(hex);
      const p = (iy * size + ix) * 4;
      rgba[p] = r; rgba[p + 1] = g; rgba[p + 2] = b; rgba[p + 3] = 255;
    };
    const disc = (cx, cy, r, hex) => {
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) set(x, y, hex);
      }
    };
    const rect = (x0, y0, w, h, hex) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, hex);
    };

    if (kind === 'slime') {
      disc(11.5, 14, 6.2, '#22c55e');
      rect(6, 14, 12, 4, '#16a34a');
      disc(9.5, 12, 2.2, '#86efac');
      set(9, 14, '#0f172a'); set(14, 14, '#0f172a');
      set(9, 15, '#0f172a'); set(14, 15, '#0f172a');
    } else if (kind === 'potion') {
      rect(10, 4, 4, 3, '#b8763e');
      rect(9, 7, 6, 3, '#93c5fd');
      disc(11.5, 15, 5.5, '#e11d48');
      disc(10, 14, 2.0, '#fda4af');
    } else if (kind === 'crystal') {
      for (let y = 4; y <= 18; y++) {
        const hw = y < 10 ? Math.max(1, Math.floor((y - 3) / 1.5)) : 4;
        rect(12 - hw, y, hw, 1, '#38bdf8');
        rect(12, y, hw, 1, '#0284c7');
      }
      rect(10, 8, 1, 7, '#e0f2fe');
    } else {
      // Knight helm
      disc(11.5, 11, 6.2, '#94a3b8');
      rect(6, 11, 12, 8, '#64748b');
      rect(11, 5, 2, 14, '#eab308');
      rect(7, 12, 10, 2, '#0f172a');
      set(9, 13, '#38bdf8'); set(14, 13, '#38bdf8');
      disc(11, 5, 2.2, '#ef4444');
    }
    return { w: size, h: size, rgba };
  }

  const SAMPLES = [
    { id: 'knight', name: 'Knight Helm' },
    { id: 'slime', name: 'Forest Slime' },
    { id: 'potion', name: 'Ruby Potion' },
    { id: 'crystal', name: 'Arcane Crystal' },
  ];

  const state = {
    name: 'knight',
    srcW: 24,
    srcH: 24,
    srcRgba: makeSample('knight').rgba,
    outW: 24,
    outH: 24,
    outRgba: null,
    outlineMode: '4',
    outlineColMode: 'black',
    outlineHex: '#1e1b4b',
    paletteId: 'none',
    dither: true,
    trim: false,
    zoom: 7,
  };

  const el = {
    fileIn: document.getElementById('file-in'),
    samples: document.getElementById('samples'),
    outlineMode: document.getElementById('outline-mode'),
    outlineColMode: document.getElementById('outline-col-mode'),
    outlineHex: document.getElementById('outline-hex'),
    paletteSel: document.getElementById('palette-sel'),
    optDither: document.getElementById('opt-dither'),
    optTrim: document.getElementById('opt-trim'),
    bgMode: document.getElementById('bg-mode'),
    zoom: document.getElementById('zoom'),
    viewport: document.getElementById('viewport'),
    canvas: document.getElementById('canvas'),
    infoLbl: document.getElementById('info-lbl'),
    expScale: document.getElementById('exp-scale'),
    btnExport: document.getElementById('btn-export'),
  };

  function processSprite() {
    let { srcW: w, srcH: h, srcRgba: src } = state;

    // 1. Optional palette swap
    let work = new Uint8ClampedArray(src);
    if (state.paletteId !== 'none') {
      const pal = PALETTE_LIST.find((p) => p.id === state.paletteId);
      if (pal) {
        const ramp = pal.colors.map(hexToRgb);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const p = (y * w + x) * 4;
            if (work[p + 3] < 128) { work[p + 3] = 0; continue; }
            const luma = (0.299 * work[p] + 0.587 * work[p + 1] + 0.114 * work[p + 2]) / 255;
            const [r, g, b] = samplePalette(ramp, luma, x, y, state.dither);
            work[p] = r; work[p + 1] = g; work[p + 2] = b; work[p + 3] = 255;
          }
        }
      }
    }

    // 2. Optional outline (expands canvas by 2px if needed)
    if (state.outlineMode !== 'none') {
      const pad = state.outlineMode === 'thick' ? 2 : 1;
      const nw = w + pad * 2, nh = h + pad * 2;
      const padded = new Uint8ClampedArray(nw * nh * 4);
      const solid = new Uint8Array(nw * nh);
      let darkRgb = [11, 11, 16];
      let minLuma = 999;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const sp = (y * w + x) * 4;
          const dp = ((y + pad) * nw + (x + pad)) * 4;
          if (work[sp + 3] >= 128) {
            padded[dp] = work[sp]; padded[dp + 1] = work[sp + 1]; padded[dp + 2] = work[sp + 2]; padded[dp + 3] = 255;
            solid[(y + pad) * nw + (x + pad)] = 1;
            const lu = 0.299 * work[sp] + 0.587 * work[sp + 1] + 0.114 * work[sp + 2];
            if (lu < minLuma) {
              minLuma = lu;
              darkRgb = [Math.max(0, Math.round(work[sp] * 0.4)), Math.max(0, Math.round(work[sp + 1] * 0.4)), Math.max(0, Math.round(work[sp + 2] * 0.4))];
            }
          }
        }
      }
      const olRgb = state.outlineColMode === 'custom' ? hexToRgb(state.outlineHex) : (state.outlineColMode === 'auto' ? darkRgb : [11, 11, 16]);
      const passes = state.outlineMode === 'thick' ? 2 : 1;
      let curSolid = solid;
      for (let ps = 0; ps < passes; ps++) {
        const nextSolid = new Uint8Array(curSolid);
        for (let y = 0; y < nh; y++) {
          for (let x = 0; x < nw; x++) {
            const idx = y * nw + x;
            if (curSolid[idx]) continue;
            let hit =
              (x > 0 && curSolid[idx - 1]) || (x < nw - 1 && curSolid[idx + 1]) ||
              (y > 0 && curSolid[idx - nw]) || (y < nh - 1 && curSolid[idx + nw]);
            if (!hit && state.outlineMode === '8') {
              hit =
                (x > 0 && y > 0 && curSolid[idx - nw - 1]) || (x < nw - 1 && y > 0 && curSolid[idx - nw + 1]) ||
                (x > 0 && y < nh - 1 && curSolid[idx + nw - 1]) || (x < nw - 1 && y < nh - 1 && curSolid[idx + nw + 1]);
            }
            if (hit) {
              const dp = idx * 4;
              padded[dp] = olRgb[0]; padded[dp + 1] = olRgb[1]; padded[dp + 2] = olRgb[2]; padded[dp + 3] = 255;
              nextSolid[idx] = 1;
            }
          }
        }
        curSolid = nextSolid;
      }
      work = padded; w = nw; h = nh;
    }

    // 3. Optional auto-trim
    if (state.trim) {
      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (work[(y * w + x) * 4 + 3] >= 128) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
      if (maxX >= minX && maxY >= minY) {
        const tw = maxX - minX + 1, th = maxY - minY + 1;
        const trimmed = new Uint8ClampedArray(tw * th * 4);
        for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
          const sp = ((minY + y) * w + (minX + x)) * 4;
          const dp = (y * tw + x) * 4;
          trimmed[dp] = work[sp]; trimmed[dp + 1] = work[sp + 1]; trimmed[dp + 2] = work[sp + 2]; trimmed[dp + 3] = work[sp + 3];
        }
        work = trimmed; w = tw; h = th;
      }
    }

    state.outW = w; state.outH = h; state.outRgba = work;
    renderCanvas();
  }

  function renderCanvas() {
    const c = el.canvas;
    const dw = state.outW * state.zoom, dh = state.outH * state.zoom;
    c.width = dw; c.height = dh;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, dw, dh);
    const tmp = document.createElement('canvas');
    tmp.width = state.outW; tmp.height = state.outH;
    tmp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(state.outRgba), state.outW, state.outH), 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0, dw, dh);
    el.infoLbl.textContent = `${state.outW}×${state.outH} px`;
  }

  function initUI() {
    el.samples.innerHTML = '';
    for (const s of SAMPLES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn-samp' + (state.name === s.id ? ' active' : '');
      b.textContent = s.name;
      b.addEventListener('click', () => {
        const sp = makeSample(s.id);
        state.name = s.id; state.srcW = sp.w; state.srcH = sp.h; state.srcRgba = sp.rgba;
        initUI(); processSprite();
      });
      el.samples.appendChild(b);
    }

    if (!el.paletteSel.options.length) {
      el.paletteSel.add(new Option('Keep Original Colors', 'none'));
      for (const p of PALETTE_LIST) el.paletteSel.add(new Option(p.name, p.id));
    }
  }

  el.fileIn.addEventListener('change', (e) => {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 256;
        let w = img.width, h = img.height;
        if (w > max || h > max) { const k = Math.min(max / w, max / h); w = Math.max(4, Math.round(w * k)); h = Math.max(4, Math.round(h * k)); }
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0, w, h);
        state.name = file.name.replace(/\.[^.]+$/, '') || 'sprite';
        state.srcW = w; state.srcH = h; state.srcRgba = new Uint8ClampedArray(ctx.getImageData(0, 0, w, h).data);
        processSprite();
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });

  el.outlineMode.addEventListener('change', () => { state.outlineMode = el.outlineMode.value; processSprite(); });
  el.outlineColMode.addEventListener('change', () => { state.outlineColMode = el.outlineColMode.value; processSprite(); });
  el.outlineHex.addEventListener('input', () => { state.outlineHex = el.outlineHex.value; processSprite(); });
  el.paletteSel.addEventListener('change', () => { state.paletteId = el.paletteSel.value; processSprite(); });
  el.optDither.addEventListener('change', () => { state.dither = el.optDither.checked; processSprite(); });
  el.optTrim.addEventListener('change', () => { state.trim = el.optTrim.checked; processSprite(); });
  el.bgMode.addEventListener('change', () => { el.viewport.className = `viewport bg-${el.bgMode.value}`; });
  el.zoom.addEventListener('input', () => { state.zoom = Number(el.zoom.value); renderCanvas(); });

  el.btnExport.addEventListener('click', () => {
    const scale = Number(el.expScale.value) || 1;
    const c = document.createElement('canvas');
    c.width = state.outW * scale; c.height = state.outH * scale;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const tmp = document.createElement('canvas');
    tmp.width = state.outW; tmp.height = state.outH;
    tmp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(state.outRgba), state.outW, state.outH), 0, 0);
    ctx.drawImage(tmp, 0, 0, c.width, c.height);
    c.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${state.name}_${scale}x.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, 'image/png');
  });

  initUI();
  processSprite();
})(window);
