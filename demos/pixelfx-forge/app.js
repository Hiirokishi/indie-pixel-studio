(function (global) {
  const {
    PALETTE_LIST,
    VFX_CATALOG,
    VFX_BY_ID,
    renderVfxFrames,
    exportCurrentFramePNG,
    exportSpriteSheetPNG,
    exportAnimatedGIF,
    exportFramesZIP,
    exportGodotTres,
    exportAtlasJSON,
    exportBatchPackZIP,
  } = global.PixelFX;

const IS_PRO = (window.PIXELFX_EDITION || 'pro') === 'pro';

const RESOLUTIONS = IS_PRO
  ? [16, 24, 32, 48, 64, 96, 128]
  : [16, 24, 32, 48];

const state = {
  vfx: 'explosion',
  size: 32,
  frames: 12,
  fps: 14,
  seed: 4201,
  scale: 1.0,
  intensity: 1.0,
  chaos: 1.0,
  paletteId: 'fireball',
  customHex: '#120d1d, #561d5e, #c93872, #ff8f66, #fff2b2',
  outline: 'black',
  dither: true,
  glow: true,
  sheetLayout: 'strip',

  // Playback / Viewport
  playing: true,
  frameIdx: 0,
  zoom: 7,
  bgMode: 'dark',
  onion: false,
  grid: false,
  renderedFrames: [],
  variationSeeds: [4201, 5519, 7307, 8923],
};

// DOM Refs
const el = {
  editionBadge: document.getElementById('edition-badge'),
  btnUpgradeTop: document.getElementById('btn-upgrade-top'),
  statusPill: document.getElementById('status-pill'),
  vfxCount: document.getElementById('vfx-count'),
  vfxList: document.getElementById('vfx-list'),
  btnPlay: document.getElementById('btn-play'),
  btnPrev: document.getElementById('btn-prev'),
  btnNext: document.getElementById('btn-next'),
  frameCounter: document.getElementById('frame-counter'),
  bgMode: document.getElementById('bg-mode'),
  zoomRange: document.getElementById('zoom-range'),
  zoomVal: document.getElementById('zoom-val'),
  optOnion: document.getElementById('opt-onion'),
  optGrid: document.getElementById('opt-grid'),
  stageViewport: document.getElementById('stage-viewport'),
  previewCanvas: document.getElementById('preview-canvas'),
  stageInfo: document.getElementById('stage-info'),
  btnRerollVars: document.getElementById('btn-reroll-vars'),
  variationsGrid: document.getElementById('variations-grid'),
  filmstrip: document.getElementById('filmstrip'),
  loopTag: document.getElementById('loop-tag'),
  cfgSize: document.getElementById('cfg-size'),
  cfgFrames: document.getElementById('cfg-frames'),
  cfgFps: document.getElementById('cfg-fps'),
  cfgSeed: document.getElementById('cfg-seed'),
  btnRandSeed: document.getElementById('btn-rand-seed'),
  cfgScale: document.getElementById('cfg-scale'),
  valScale: document.getElementById('val-scale'),
  cfgIntensity: document.getElementById('cfg-intensity'),
  valIntensity: document.getElementById('val-intensity'),
  cfgChaos: document.getElementById('cfg-chaos'),
  valChaos: document.getElementById('val-chaos'),
  btnMatchPalette: document.getElementById('btn-match-palette'),
  paletteGrid: document.getElementById('palette-grid'),
  customPaletteBox: document.getElementById('custom-palette-box'),
  cfgCustomHex: document.getElementById('cfg-custom-hex'),
  cfgOutline: document.getElementById('cfg-outline'),
  cfgSheetLayout: document.getElementById('cfg-sheet-layout'),
  cfgDither: document.getElementById('cfg-dither'),
  cfgGlow: document.getElementById('cfg-glow'),
  expFramePng: document.getElementById('exp-frame-png'),
  expSheetPng: document.getElementById('exp-sheet-png'),
  expGif: document.getElementById('exp-gif'),
  expFramesZip: document.getElementById('exp-frames-zip'),
  expGodot: document.getElementById('exp-godot'),
  expJson: document.getElementById('exp-json'),
  expBatchZip: document.getElementById('exp-batch-zip'),
  proModal: document.getElementById('pro-modal'),
  modalReason: document.getElementById('modal-reason'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  btnModalOk: document.getElementById('btn-modal-ok'),
};

function setStatus(msg) {
  el.statusPill.textContent = msg;
}

function showProModal(reason) {
  el.modalReason.textContent = reason;
  el.proModal.classList.remove('hidden');
}

function hideProModal() {
  el.proModal.classList.add('hidden');
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function initEditionUI() {
  if (IS_PRO) {
    el.editionBadge.textContent = 'PRO';
    el.editionBadge.className = 'badge badge-pro';
    el.btnUpgradeTop.classList.add('hidden');
    el.vfxCount.textContent = `${VFX_CATALOG.length} effects`;
  } else {
    el.editionBadge.textContent = 'FREE DEMO';
    el.editionBadge.className = 'badge badge-demo';
    el.btnUpgradeTop.classList.remove('hidden');
    el.vfxCount.textContent = '4 / 16 free';
    for (const b of [el.expSheetPng, el.expGif, el.expFramesZip, el.expGodot, el.expJson, el.expBatchZip]) {
      b.classList.add('locked-btn');
      b.textContent = b.textContent + ' [PRO]';
    }
  }

  el.cfgSize.innerHTML = '';
  for (const res of RESOLUTIONS) {
    const opt = document.createElement('option');
    opt.value = String(res);
    opt.textContent = `${res}x${res}`;
    if (res === state.size) opt.selected = true;
    el.cfgSize.appendChild(opt);
  }
  if (!IS_PRO) {
    const lockedOpt = document.createElement('option');
    lockedOpt.value = 'pro_res';
    lockedOpt.textContent = '64 / 96 / 128 [PRO]';
    el.cfgSize.appendChild(lockedOpt);
  }
}

function buildVfxList() {
  el.vfxList.innerHTML = '';
  const categories = ['Combat', 'Magic', 'Environment'];
  for (const cat of categories) {
    const catHeader = document.createElement('div');
    catHeader.className = 'vfx-category';
    catHeader.textContent = cat;
    el.vfxList.appendChild(catHeader);

    for (const item of VFX_CATALOG.filter((v) => v.category === cat)) {
      const unlocked = IS_PRO || item.demoFree;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vfx-item' + (item.id === state.vfx ? ' active' : '') + (!unlocked ? ' locked' : '');
      btn.dataset.vfx = item.id;

      const label = document.createElement('span');
      label.textContent = item.name;
      btn.appendChild(label);

      if (!unlocked) {
        const pill = document.createElement('span');
        pill.className = 'vfx-pill pill-lock';
        pill.textContent = 'PRO';
        btn.appendChild(pill);
      } else if (item.loop) {
        const pill = document.createElement('span');
        pill.className = 'vfx-pill pill-loop';
        pill.textContent = 'LOOP';
        btn.appendChild(pill);
      }

      btn.addEventListener('click', () => {
        if (!unlocked) {
          showProModal(`"${item.name}" is unlocked in PixelFX Forge Pro (all 16 VFX generators included).`);
          return;
        }
        selectVfx(item.id);
      });
      el.vfxList.appendChild(btn);
    }
  }
}

function selectVfx(vfxId) {
  const meta = VFX_BY_ID[vfxId];
  if (!meta) return;
  state.vfx = vfxId;
  state.paletteId = meta.defaultPalette;
  state.frames = meta.defaultFrames;
  state.fps = meta.defaultFps;
  state.frameIdx = 0;

  el.cfgFrames.value = String(state.frames);
  el.cfgFps.value = String(state.fps);
  buildVfxList();
  buildPaletteGrid();
  regenerateAll();
}

function buildPaletteGrid() {
  el.paletteGrid.innerHTML = '';
  for (const pal of PALETTE_LIST) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pal-btn' + (state.paletteId === pal.id ? ' active' : '');
    btn.dataset.pal = pal.id;

    const name = document.createElement('div');
    name.className = 'pal-name';
    name.textContent = pal.name;
    btn.appendChild(name);

    const strip = document.createElement('div');
    strip.className = 'pal-swatches';
    for (const c of pal.colors) {
      const sw = document.createElement('span');
      sw.style.background = c;
      strip.appendChild(sw);
    }
    btn.appendChild(strip);

    btn.addEventListener('click', () => {
      state.paletteId = pal.id;
      el.customPaletteBox.classList.add('hidden');
      buildPaletteGrid();
      regenerateAll();
    });
    el.paletteGrid.appendChild(btn);
  }

  // Custom Hex Palette Option
  const customBtn = document.createElement('button');
  customBtn.type = 'button';
  customBtn.className = 'pal-btn' + (state.paletteId === 'custom' ? ' active' : '');
  const cName = document.createElement('div');
  cName.className = 'pal-name';
  cName.textContent = IS_PRO ? 'Custom Hex' : 'Custom Hex [PRO]';
  customBtn.appendChild(cName);
  const cStrip = document.createElement('div');
  cStrip.className = 'pal-swatches';
  for (const hex of ['#120d1d', '#561d5e', '#c93872', '#ff8f66', '#fff2b2']) {
    const sw = document.createElement('span');
    sw.style.background = hex;
    cStrip.appendChild(sw);
  }
  customBtn.appendChild(cStrip);
  customBtn.addEventListener('click', () => {
    if (!IS_PRO) {
      showProModal('Custom Hex Palette ramps are unlocked in PixelFX Forge Pro.');
      return;
    }
    state.paletteId = 'custom';
    el.customPaletteBox.classList.remove('hidden');
    buildPaletteGrid();
    regenerateAll();
  });
  el.paletteGrid.appendChild(customBtn);
}

function drawRgbaToCanvas(canvas, rgba, size, clear = true) {
  const ctx = canvas.getContext('2d');
  if (clear) ctx.clearRect(0, 0, canvas.width, canvas.height);
  const tmp = document.createElement('canvas');
  tmp.width = size;
  tmp.height = size;
  tmp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), size, size), 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height);
}

function renderStageFrame() {
  if (!state.renderedFrames.length) return;
  const idx = Math.max(0, Math.min(state.renderedFrames.length - 1, state.frameIdx));
  const size = state.size;
  const targetPx = Math.min(440, size * state.zoom);

  if (el.previewCanvas.width !== targetPx || el.previewCanvas.height !== targetPx) {
    el.previewCanvas.width = targetPx;
    el.previewCanvas.height = targetPx;
  }

  const ctx = el.previewCanvas.getContext('2d');
  ctx.clearRect(0, 0, targetPx, targetPx);

  if (state.onion && idx > 0) {
    ctx.save();
    ctx.globalAlpha = 0.25;
    drawRgbaToCanvas(el.previewCanvas, state.renderedFrames[idx - 1], size, false);
    ctx.restore();
  }

  drawRgbaToCanvas(el.previewCanvas, state.renderedFrames[idx], size, false);

  if (state.grid && targetPx / size >= 4) {
    const step = targetPx / size;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < size; i++) {
      const p = Math.round(i * step) + 0.5;
      ctx.moveTo(p, 0);
      ctx.lineTo(p, targetPx);
      ctx.moveTo(0, p);
      ctx.lineTo(targetPx, p);
    }
    ctx.stroke();
    ctx.restore();
  }

  el.frameCounter.textContent = `${idx + 1} / ${state.renderedFrames.length}`;
  const thumbs = el.filmstrip.querySelectorAll('.thumb-btn');
  thumbs.forEach((b, i) => b.classList.toggle('active', i === idx));
}

function buildFilmstrip() {
  el.filmstrip.innerHTML = '';
  state.renderedFrames.forEach((rgba, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'thumb-btn' + (i === state.frameIdx ? ' active' : '');
    const c = document.createElement('canvas');
    c.width = state.size;
    c.height = state.size;
    drawRgbaToCanvas(c, rgba, state.size);
    const lbl = document.createElement('span');
    lbl.className = 'thumb-idx';
    lbl.textContent = String(i + 1).padStart(2, '0');
    btn.appendChild(c);
    btn.appendChild(lbl);
    btn.addEventListener('click', () => {
      state.playing = false;
      el.btnPlay.textContent = 'Play';
      state.frameIdx = i;
      renderStageFrame();
    });
    el.filmstrip.appendChild(btn);
  });
}

function buildVariations() {
  el.variationsGrid.innerHTML = '';
  const peakIdx = Math.min(state.frames - 1, Math.max(0, Math.floor(state.frames * 0.3)));
  state.variationSeeds.forEach((vSeed, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'var-card' + (vSeed === state.seed ? ' active' : '');
    const c = document.createElement('canvas');
    c.width = state.size;
    c.height = state.size;
    const vFrames = renderVfxFrames({ ...state, seed: vSeed });
    drawRgbaToCanvas(c, vFrames[peakIdx], state.size);

    const meta = document.createElement('div');
    meta.className = 'var-meta';
    meta.innerHTML = `<div>Var ${i + 1}</div><div>#${vSeed}</div>`;

    card.appendChild(c);
    card.appendChild(meta);
    card.addEventListener('click', () => {
      state.seed = vSeed;
      el.cfgSeed.value = String(vSeed);
      regenerateAll(false);
    });
    el.variationsGrid.appendChild(card);
  });
}

function regenerateAll(rerollVariations = false) {
  const t0 = performance.now();
  if (rerollVariations) {
    state.variationSeeds = [
      state.seed,
      Math.floor(1000 + Math.random() * 8999),
      Math.floor(1000 + Math.random() * 8999),
      Math.floor(1000 + Math.random() * 8999),
    ];
  } else {
    state.variationSeeds[0] = state.seed;
  }

  state.renderedFrames = renderVfxFrames(state);
  if (state.frameIdx >= state.renderedFrames.length) {
    state.frameIdx = 0;
  }

  const meta = VFX_BY_ID[state.vfx];
  el.loopTag.textContent = meta.loop ? 'Seamless Loop' : 'One-Shot';
  el.stageInfo.textContent = `${state.size}x${state.size} px • ${state.frames} frames • ${state.fps} FPS`;

  buildFilmstrip();
  buildVariations();
  renderStageFrame();

  const dt = Math.max(1, Math.round(performance.now() - t0));
  setStatus(`${meta.name} (${dt}ms)`);
}

function bindEvents() {
  el.btnPlay.addEventListener('click', () => {
    state.playing = !state.playing;
    el.btnPlay.textContent = state.playing ? 'Pause' : 'Play';
  });

  el.btnPrev.addEventListener('click', () => {
    state.playing = false;
    el.btnPlay.textContent = 'Play';
    state.frameIdx = (state.frameIdx - 1 + state.renderedFrames.length) % state.renderedFrames.length;
    renderStageFrame();
  });

  el.btnNext.addEventListener('click', () => {
    state.playing = false;
    el.btnPlay.textContent = 'Play';
    state.frameIdx = (state.frameIdx + 1) % state.renderedFrames.length;
    renderStageFrame();
  });

  el.bgMode.addEventListener('change', () => {
    state.bgMode = el.bgMode.value;
    el.stageViewport.className = `stage-viewport bg-${state.bgMode}`;
  });

  el.zoomRange.addEventListener('input', () => {
    state.zoom = Number(el.zoomRange.value);
    el.zoomVal.textContent = `${state.zoom}x`;
    renderStageFrame();
  });

  el.optOnion.addEventListener('change', () => {
    state.onion = el.optOnion.checked;
    renderStageFrame();
  });

  el.optGrid.addEventListener('change', () => {
    state.grid = el.optGrid.checked;
    renderStageFrame();
  });

  el.cfgSize.addEventListener('change', () => {
    if (el.cfgSize.value === 'pro_res') {
      el.cfgSize.value = String(state.size);
      showProModal('64x64, 96x96, and 128x128 resolutions are unlocked in PixelFX Forge Pro.');
      return;
    }
    state.size = Number(el.cfgSize.value);
    regenerateAll();
  });

  el.cfgFrames.addEventListener('change', () => {
    state.frames = Math.max(4, Math.min(32, Number(el.cfgFrames.value) || 12));
    el.cfgFrames.value = String(state.frames);
    regenerateAll();
  });

  el.cfgFps.addEventListener('change', () => {
    state.fps = Math.max(4, Math.min(30, Number(el.cfgFps.value) || 12));
    el.cfgFps.value = String(state.fps);
    el.stageInfo.textContent = `${state.size}x${state.size} px • ${state.frames} frames • ${state.fps} FPS`;
  });

  el.cfgSeed.addEventListener('change', () => {
    state.seed = Math.max(1, Math.min(999999, Number(el.cfgSeed.value) || 1));
    el.cfgSeed.value = String(state.seed);
    regenerateAll();
  });

  el.btnRandSeed.addEventListener('click', () => {
    state.seed = Math.floor(1000 + Math.random() * 8999);
    el.cfgSeed.value = String(state.seed);
    regenerateAll(true);
  });

  el.btnRerollVars.addEventListener('click', () => {
    state.variationSeeds = [
      state.seed,
      Math.floor(1000 + Math.random() * 8999),
      Math.floor(1000 + Math.random() * 8999),
      Math.floor(1000 + Math.random() * 8999),
    ];
    buildVariations();
  });

  el.cfgScale.addEventListener('input', () => {
    state.scale = Number(el.cfgScale.value);
    el.valScale.textContent = state.scale.toFixed(2);
    regenerateAll();
  });

  el.cfgIntensity.addEventListener('input', () => {
    state.intensity = Number(el.cfgIntensity.value);
    el.valIntensity.textContent = state.intensity.toFixed(2);
    regenerateAll();
  });

  el.cfgChaos.addEventListener('input', () => {
    state.chaos = Number(el.cfgChaos.value);
    el.valChaos.textContent = state.chaos.toFixed(2);
    regenerateAll();
  });

  el.btnMatchPalette.addEventListener('click', () => {
    const meta = VFX_BY_ID[state.vfx];
    state.paletteId = meta.defaultPalette;
    el.customPaletteBox.classList.add('hidden');
    buildPaletteGrid();
    regenerateAll();
  });

  el.cfgCustomHex.addEventListener('input', () => {
    state.customHex = el.cfgCustomHex.value;
    if (state.paletteId === 'custom') regenerateAll();
  });

  el.cfgOutline.addEventListener('change', () => {
    state.outline = el.cfgOutline.value;
    regenerateAll();
  });

  el.cfgSheetLayout.addEventListener('change', () => {
    state.sheetLayout = el.cfgSheetLayout.value;
  });

  el.cfgDither.addEventListener('change', () => {
    state.dither = el.cfgDither.checked;
    regenerateAll();
  });

  el.cfgGlow.addEventListener('change', () => {
    state.glow = el.cfgGlow.checked;
    regenerateAll();
  });

  // Exporters
  const baseName = () => `${state.vfx}_${state.size}px_s${state.seed}`;

  el.expFramePng.addEventListener('click', async () => {
    const blob = await exportCurrentFramePNG(state.renderedFrames[state.frameIdx], state.size);
    downloadBlob(blob, `${baseName()}_frame_${String(state.frameIdx).padStart(2, '0')}.png`);
    setStatus('Exported Frame PNG');
  });

  el.expSheetPng.addEventListener('click', async () => {
    if (!IS_PRO) return showProModal('Full Sprite Sheet PNG export (Horizontal Strip & Compact Grid) is in PixelFX Forge Pro.');
    const blob = await exportSpriteSheetPNG(state.renderedFrames, state.size, state.sheetLayout);
    downloadBlob(blob, `${baseName()}_sheet.png`);
    setStatus('Exported Sprite Sheet PNG');
  });

  el.expGif.addEventListener('click', () => {
    if (!IS_PRO) return showProModal('Transparent Animated GIF89a export is in PixelFX Forge Pro.');
    const blob = exportAnimatedGIF(state.renderedFrames, state.size, state.fps);
    downloadBlob(blob, `${baseName()}.gif`);
    setStatus('Exported Animated GIF');
  });

  el.expFramesZip.addEventListener('click', async () => {
    if (!IS_PRO) return showProModal('Individual Frames ZIP export is in PixelFX Forge Pro.');
    const blob = await exportFramesZIP(state.renderedFrames, state.size, baseName());
    downloadBlob(blob, `${baseName()}_frames.zip`);
    setStatus('Exported Frames ZIP');
  });

  el.expGodot.addEventListener('click', () => {
    if (!IS_PRO) return showProModal('Godot 4 SpriteFrames (.tres) export is in PixelFX Forge Pro.');
    const meta = VFX_BY_ID[state.vfx];
    const blob = exportGodotTres(baseName(), state.frames, state.size, state.fps, meta.loop, state.sheetLayout);
    downloadBlob(blob, `${baseName()}.tres`);
    setStatus('Exported Godot 4 .tres');
  });

  el.expJson.addEventListener('click', () => {
    if (!IS_PRO) return showProModal('Aseprite / Unity Atlas JSON export is in PixelFX Forge Pro.');
    const meta = VFX_BY_ID[state.vfx];
    const blob = exportAtlasJSON(baseName(), state.frames, state.size, state.fps, meta.loop, state.sheetLayout);
    downloadBlob(blob, `${baseName()}.json`);
    setStatus('Exported Atlas JSON');
  });

  el.expBatchZip.addEventListener('click', async () => {
    if (!IS_PRO) return showProModal('4-Seed Batch Pack ZIP (PNG + GIF + Godot .tres + JSON for 4 seeds) is in PixelFX Forge Pro.');
    setStatus('Building Batch ZIP...');
    const meta = VFX_BY_ID[state.vfx];
    const blob = await exportBatchPackZIP(renderVfxFrames, state, `${state.vfx}_${state.size}px`, meta.loop);
    downloadBlob(blob, `${state.vfx}_batch_pack.zip`);
    setStatus('Exported 4-Seed Batch Pack');
  });

  el.btnUpgradeTop.addEventListener('click', () => {
    showProModal('Get the offline HTML5 Pro app + all 16 VFX generators + GIF, Sheet PNG, Frames ZIP, Godot 4 .tres, JSON, and 4-Seed Batch Pack!');
  });
  el.btnCloseModal.addEventListener('click', hideProModal);
  el.btnModalOk.addEventListener('click', hideProModal);
  el.proModal.addEventListener('click', (e) => {
    if (e.target === el.proModal) hideProModal();
  });

  // Spacebar toggles play/pause when not typing in an input
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      state.playing = !state.playing;
      el.btnPlay.textContent = state.playing ? 'Pause' : 'Play';
    }
  });
}

// Animation Loop
let lastTick = 0;
function tick(now) {
  if (state.playing && state.renderedFrames.length > 0) {
    const interval = 1000 / Math.max(1, state.fps);
    if (now - lastTick >= interval) {
      lastTick = now;
      state.frameIdx = (state.frameIdx + 1) % state.renderedFrames.length;
      renderStageFrame();
    }
  }
  requestAnimationFrame(tick);
}

// Expose test/debug API for automated verification & promo frame capture
window.__PIXELFX_API__ = {
  getState: () => ({ ...state, frameCountRendered: state.renderedFrames.length }),
  selectVfx,
  renderGifFor: (vfxId, overrides = {}) => {
    const meta = VFX_BY_ID[vfxId];
    const cfg = {
      ...state,
      vfx: vfxId,
      paletteId: meta.defaultPalette,
      frames: meta.defaultFrames,
      fps: meta.defaultFps,
      ...overrides,
    };
    const frames = renderVfxFrames(cfg);
    return {
      frames: frames.map((u8) => Array.from(u8)),
      size: cfg.size,
      fps: cfg.fps,
      gifBlob: exportAnimatedGIF(frames, cfg.size, cfg.fps),
    };
  },
  testExports: async () => {
    const baseName = `${state.vfx}_${state.size}px_s${state.seed}`;
    const meta = VFX_BY_ID[state.vfx];
    const fPng = await exportCurrentFramePNG(state.renderedFrames[0], state.size);
    const sPng = await exportSpriteSheetPNG(state.renderedFrames, state.size, 'strip');
    const gif = exportAnimatedGIF(state.renderedFrames, state.size, state.fps);
    const fZip = await exportFramesZIP(state.renderedFrames, state.size, baseName);
    const tres = exportGodotTres(baseName, state.frames, state.size, state.fps, meta.loop, 'strip');
    const json = exportAtlasJSON(baseName, state.frames, state.size, state.fps, meta.loop, 'strip');
    const batch = await exportBatchPackZIP(renderVfxFrames, state, baseName, meta.loop);
    return {
      framePngSize: fPng.size,
      sheetPngSize: sPng.size,
      gifSize: gif.size,
      framesZipSize: fZip.size,
      tresText: await tres.text(),
      jsonText: await json.text(),
      batchZipSize: batch.size,
    };
  },
};

// Boot
initEditionUI();
buildVfxList();
buildPaletteGrid();
bindEvents();
el.stageViewport.className = `stage-viewport bg-${state.bgMode}`;
regenerateAll(true);
requestAnimationFrame(tick);
})(window);
