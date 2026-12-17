(function (global) {
  const {
    BIOMES,
    renderAtlas47,
    renderAtlas16,
    renderTileMap,
    exportPNG,
    exportGodotTileSetTres,
    exportTiledTsx,
    exportCompletePackZIP,
  } = global.AutoTileForge;

  const IS_PRO = (global.AUTOTILE_EDITION || 'pro') === 'pro';
  const SIZES = IS_PRO ? [16, 24, 32] : [16];

  const MAP_COLS = 16;
  const MAP_ROWS = 10;

  function makePresetGrid(name) {
    const g = new Uint8Array(MAP_COLS * MAP_ROWS);
    const fill = (x0, y0, w, h) => {
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) {
          if (x >= 0 && x < MAP_COLS && y >= 0 && y < MAP_ROWS) g[y * MAP_COLS + x] = 1;
        }
      }
    };
    if (name === 'platformer') {
      fill(0, 8, 16, 2);
      fill(0, 6, 4, 2);
      fill(2, 5, 2, 1);
      fill(5, 3, 5, 2);
      fill(11, 5, 4, 1);
      fill(12, 6, 4, 2);
      fill(6, 7, 3, 1);
    } else if (name === 'dungeon') {
      fill(0, 0, 16, 2);
      fill(0, 8, 16, 2);
      fill(0, 2, 2, 6);
      fill(14, 2, 2, 6);
      fill(5, 4, 3, 2);
      fill(9, 2, 2, 3);
      fill(10, 6, 4, 2);
    } else if (name === 'islands') {
      fill(1, 2, 4, 2);
      fill(6, 4, 5, 3);
      fill(11, 1, 4, 2);
      fill(2, 6, 3, 3);
      fill(12, 6, 3, 3);
    }
    return g;
  }

  const state = {
    biomeId: 'grass',
    customColors: ['#14131c', '#3d3852', '#665d85', '#9f93bf', '#38bdf8'],
    size: 16,
    seed: 1042,
    cornerRadius: 3,
    capThickness: 3,
    detail: 1.0,
    outline: true,
    dither: true,
    viewMode: 'map',
    tool: 'paint',
    showGrid: true,
    zoom: 2,
    grid: makePresetGrid('platformer'),
    atlas47: null,
    atlas16: null,
    mapImg: null,
    painting: false,
    paintVal: 1,
  };

  const el = {
    editionBadge: document.getElementById('edition-badge'),
    btnUpgradeTop: document.getElementById('btn-upgrade-top'),
    statusPill: document.getElementById('status-pill'),
    biomeCount: document.getElementById('biome-count'),
    biomeList: document.getElementById('biome-list'),
    customColorsBox: document.getElementById('custom-colors-box'),
    viewMode: document.getElementById('view-mode'),
    toolPaint: document.getElementById('tool-paint'),
    toolErase: document.getElementById('tool-erase'),
    presetPlat: document.getElementById('preset-plat'),
    presetDung: document.getElementById('preset-dung'),
    presetIsl: document.getElementById('preset-isl'),
    presetClr: document.getElementById('preset-clr'),
    optGrid: document.getElementById('opt-grid'),
    zoomRange: document.getElementById('zoom-range'),
    zoomVal: document.getElementById('zoom-val'),
    stageCanvas: document.getElementById('stage-canvas'),
    stageHint: document.getElementById('stage-hint'),
    cfgSize: document.getElementById('cfg-size'),
    cfgSeed: document.getElementById('cfg-seed'),
    btnRandSeed: document.getElementById('btn-rand-seed'),
    cfgCorner: document.getElementById('cfg-corner'),
    valCorner: document.getElementById('val-corner'),
    cfgCap: document.getElementById('cfg-cap'),
    valCap: document.getElementById('val-cap'),
    cfgDetail: document.getElementById('cfg-detail'),
    valDetail: document.getElementById('val-detail'),
    cfgOutline: document.getElementById('cfg-outline'),
    cfgDither: document.getElementById('cfg-dither'),
    expWang16: document.getElementById('exp-wang16'),
    expBlob47: document.getElementById('exp-blob47'),
    expMap: document.getElementById('exp-map'),
    expGodot: document.getElementById('exp-godot'),
    expTiled: document.getElementById('exp-tiled'),
    expPack: document.getElementById('exp-pack'),
    proModal: document.getElementById('pro-modal'),
    modalReason: document.getElementById('modal-reason'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    btnModalOk: document.getElementById('btn-modal-ok'),
  };

  function showProModal(reason) {
    el.modalReason.textContent = reason;
    el.proModal.classList.remove('hidden');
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

  function initEdition() {
    if (IS_PRO) {
      el.editionBadge.textContent = 'PRO';
      el.editionBadge.className = 'badge badge-pro';
      el.btnUpgradeTop.classList.add('hidden');
      el.biomeCount.textContent = `${BIOMES.length} biomes`;
    } else {
      el.editionBadge.textContent = 'FREE DEMO';
      el.editionBadge.className = 'badge badge-demo';
      el.btnUpgradeTop.classList.remove('hidden');
      el.biomeCount.textContent = '3 / 8 free';
      for (const b of [el.expBlob47, el.expMap, el.expGodot, el.expTiled, el.expPack]) {
        b.classList.add('locked-btn');
        b.textContent = b.textContent + ' [PRO]';
      }
    }

    el.cfgSize.innerHTML = '';
    for (const s of SIZES) {
      const opt = document.createElement('option');
      opt.value = String(s);
      opt.textContent = `${s}x${s} px`;
      if (s === state.size) opt.selected = true;
      el.cfgSize.appendChild(opt);
    }
    if (!IS_PRO) {
      const opt = document.createElement('option');
      opt.value = 'pro_size';
      opt.textContent = '24x24 / 32x32 [PRO]';
      el.cfgSize.appendChild(opt);
    }
  }

  function buildBiomeList() {
    el.biomeList.innerHTML = '';
    for (const b of BIOMES) {
      const unlocked = IS_PRO || b.demoFree;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'biome-btn' + (state.biomeId === b.id ? ' active' : '') + (!unlocked ? ' locked' : '');
      const top = document.createElement('div');
      top.className = 'biome-top';
      top.innerHTML = `<span>${b.name}</span>` + (!unlocked ? '<span class="biome-pill">PRO</span>' : '');
      const strip = document.createElement('div');
      strip.className = 'biome-swatches';
      for (const c of b.colors) {
        const sw = document.createElement('span');
        sw.style.background = c;
        strip.appendChild(sw);
      }
      btn.append(top, strip);
      btn.addEventListener('click', () => {
        if (!unlocked) return showProModal(`"${b.name}" biome is unlocked in AutoTile Forge Pro.`);
        state.biomeId = b.id;
        el.customColorsBox.classList.add('hidden');
        buildBiomeList();
        regenerateAll();
      });
      el.biomeList.appendChild(btn);
    }

    const customBtn = document.createElement('button');
    customBtn.type = 'button';
    customBtn.className = 'biome-btn' + (state.biomeId === 'custom' ? ' active' : '') + (!IS_PRO ? ' locked' : '');
    customBtn.innerHTML = `<div class="biome-top"><span>Custom 5-Color</span>${!IS_PRO ? '<span class="biome-pill">PRO</span>' : ''}</div>`;
    const strip = document.createElement('div');
    strip.className = 'biome-swatches';
    for (const c of state.customColors) {
      const sw = document.createElement('span');
      sw.style.background = c;
      strip.appendChild(sw);
    }
    customBtn.appendChild(strip);
    customBtn.addEventListener('click', () => {
      if (!IS_PRO) return showProModal('Custom 5-Color Biome Ramp is unlocked in AutoTile Forge Pro.');
      state.biomeId = 'custom';
      el.customColorsBox.classList.remove('hidden');
      buildBiomeList();
      regenerateAll();
    });
    el.biomeList.appendChild(customBtn);
  }

  function drawStage() {
    const canvas = el.stageCanvas;
    let srcImg = state.mapImg;
    let cols = MAP_COLS;
    let rows = MAP_ROWS;
    if (state.viewMode === 'blob47') {
      srcImg = state.atlas47;
      cols = 12;
      rows = 4;
    } else if (state.viewMode === 'wang16') {
      srcImg = state.atlas16;
      cols = 4;
      rows = 4;
    }

    const scale = state.zoom * (state.size === 16 ? 1.5 : 1.0);
    const dw = Math.round(srcImg.w * scale);
    const dh = Math.round(srcImg.h * scale);
    canvas.width = dw;
    canvas.height = dh;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, dw, dh);
    const tmp = document.createElement('canvas');
    tmp.width = srcImg.w;
    tmp.height = srcImg.h;
    tmp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(srcImg.rgba), srcImg.w, srcImg.h), 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0, dw, dh);

    if (state.showGrid) {
      const stepX = dw / cols;
      const stepY = dh / rows;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < cols; x++) {
        const px = Math.round(x * stepX) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, dh);
      }
      for (let y = 1; y < rows; y++) {
        const py = Math.round(y * stepY) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(dw, py);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function refreshMapOnly() {
    state.mapImg = renderTileMap(state.grid, MAP_COLS, MAP_ROWS, state.atlas47.tiles, state.size);
    drawStage();
  }

  function regenerateAll() {
    const t0 = performance.now();
    state.atlas47 = renderAtlas47(state);
    state.atlas16 = renderAtlas16(state);
    state.mapImg = renderTileMap(state.grid, MAP_COLS, MAP_ROWS, state.atlas47.tiles, state.size);
    drawStage();
    const dt = Math.max(1, Math.round(performance.now() - t0));
    el.statusPill.textContent = `${state.biomeId} ${state.size}px (${dt}ms)`;
  }

  function bindEvents() {
    el.viewMode.addEventListener('change', () => {
      state.viewMode = el.viewMode.value;
      el.stageHint.textContent =
        state.viewMode === 'map'
          ? 'Left-drag to paint terrain • Right-drag or Erase button to clear • 47 tiles update live'
          : state.viewMode === 'blob47'
          ? '47-Tile Blob Atlas (12x4 grid) — ready for Godot 4 & Tiled'
          : '16-Tile Cardinal Wang Atlas (4x4 grid)';
      drawStage();
    });

    const setTool = (t) => {
      state.tool = t;
      el.toolPaint.classList.toggle('active-toggle', t === 'paint');
      el.toolErase.classList.toggle('active-toggle', t === 'erase');
    };
    el.toolPaint.addEventListener('click', () => setTool('paint'));
    el.toolErase.addEventListener('click', () => setTool('erase'));

    el.presetPlat.addEventListener('click', () => { state.grid = makePresetGrid('platformer'); refreshMapOnly(); });
    el.presetDung.addEventListener('click', () => { state.grid = makePresetGrid('dungeon'); refreshMapOnly(); });
    el.presetIsl.addEventListener('click', () => { state.grid = makePresetGrid('islands'); refreshMapOnly(); });
    el.presetClr.addEventListener('click', () => { state.grid = makePresetGrid('clear'); refreshMapOnly(); });

    el.optGrid.addEventListener('change', () => { state.showGrid = el.optGrid.checked; drawStage(); });
    el.zoomRange.addEventListener('input', () => {
      state.zoom = Number(el.zoomRange.value);
      el.zoomVal.textContent = `${state.zoom}x`;
      drawStage();
    });

    // Interactive map painting
    const paintAtPointer = (e) => {
      if (state.viewMode !== 'map') return;
      const rect = el.stageCanvas.getBoundingClientRect();
      const tx = Math.floor(((e.clientX - rect.left) / rect.width) * MAP_COLS);
      const ty = Math.floor(((e.clientY - rect.top) / rect.height) * MAP_ROWS);
      if (tx < 0 || tx >= MAP_COLS || ty < 0 || ty >= MAP_ROWS) return;
      const idx = ty * MAP_COLS + tx;
      if (state.grid[idx] !== state.paintVal) {
        state.grid[idx] = state.paintVal;
        refreshMapOnly();
      }
    };

    el.stageCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
    el.stageCanvas.addEventListener('pointerdown', (e) => {
      if (state.viewMode !== 'map') return;
      state.painting = true;
      state.paintVal = e.button === 2 || state.tool === 'erase' ? 0 : 1;
      el.stageCanvas.setPointerCapture(e.pointerId);
      paintAtPointer(e);
    });
    el.stageCanvas.addEventListener('pointermove', (e) => {
      if (state.painting) paintAtPointer(e);
    });
    el.stageCanvas.addEventListener('pointerup', () => { state.painting = false; });

    el.cfgSize.addEventListener('change', () => {
      if (el.cfgSize.value === 'pro_size') {
        el.cfgSize.value = String(state.size);
        return showProModal('24x24 and 32x32 tile sizes are unlocked in AutoTile Forge Pro.');
      }
      state.size = Number(el.cfgSize.value);
      regenerateAll();
    });
    el.cfgSeed.addEventListener('change', () => {
      state.seed = Math.max(1, Number(el.cfgSeed.value) || 1);
      regenerateAll();
    });
    el.btnRandSeed.addEventListener('click', () => {
      state.seed = Math.floor(100 + Math.random() * 9899);
      el.cfgSeed.value = String(state.seed);
      regenerateAll();
    });

    el.cfgCorner.addEventListener('input', () => {
      state.cornerRadius = Number(el.cfgCorner.value);
      el.valCorner.textContent = String(state.cornerRadius);
      regenerateAll();
    });
    el.cfgCap.addEventListener('input', () => {
      state.capThickness = Number(el.cfgCap.value);
      el.valCap.textContent = String(state.capThickness);
      regenerateAll();
    });
    el.cfgDetail.addEventListener('input', () => {
      state.detail = Number(el.cfgDetail.value);
      el.valDetail.textContent = state.detail.toFixed(2);
      regenerateAll();
    });
    el.cfgOutline.addEventListener('change', () => { state.outline = el.cfgOutline.checked; regenerateAll(); });
    el.cfgDither.addEventListener('change', () => { state.dither = el.cfgDither.checked; regenerateAll(); });

    for (let i = 0; i < 5; i++) {
      document.getElementById(`col-${i}`).addEventListener('input', (e) => {
        state.customColors[i] = e.target.value;
        if (state.biomeId === 'custom') regenerateAll();
      });
    }

    const baseName = () => `${state.biomeId}_${state.size}px_s${state.seed}`;
    el.expWang16.addEventListener('click', async () => {
      downloadBlob(await exportPNG(state.atlas16.rgba, state.atlas16.w, state.atlas16.h), `${baseName()}_wang16.png`);
      el.statusPill.textContent = 'Exported Wang 16 PNG';
    });
    el.expBlob47.addEventListener('click', async () => {
      if (!IS_PRO) return showProModal('47-Tile Blob Atlas PNG export is unlocked in AutoTile Forge Pro.');
      downloadBlob(await exportPNG(state.atlas47.rgba, state.atlas47.w, state.atlas47.h), `${baseName()}_blob47.png`);
      el.statusPill.textContent = 'Exported Blob 47 PNG';
    });
    el.expMap.addEventListener('click', async () => {
      if (!IS_PRO) return showProModal('Painted Test Map PNG export is unlocked in AutoTile Forge Pro.');
      downloadBlob(await exportPNG(state.mapImg.rgba, state.mapImg.w, state.mapImg.h), `${baseName()}_map.png`);
      el.statusPill.textContent = 'Exported Test Map PNG';
    });
    el.expGodot.addEventListener('click', () => {
      if (!IS_PRO) return showProModal('Godot 4 TileSet (.tres) export is unlocked in AutoTile Forge Pro.');
      downloadBlob(exportGodotTileSetTres(baseName(), state.size), `${baseName()}_godot4.tres`);
      el.statusPill.textContent = 'Exported Godot 4 .tres';
    });
    el.expTiled.addEventListener('click', () => {
      if (!IS_PRO) return showProModal('Tiled (.tsx) WangSet XML export is unlocked in AutoTile Forge Pro.');
      downloadBlob(exportTiledTsx(baseName(), state.size), `${baseName()}_tiled.tsx`);
      el.statusPill.textContent = 'Exported Tiled .tsx';
    });
    el.expPack.addEventListener('click', async () => {
      if (!IS_PRO) return showProModal('Complete AutoTile Pack (.zip) is unlocked in AutoTile Forge Pro.');
      const blob = await exportCompletePackZIP(baseName(), state.atlas47, state.atlas16, state.mapImg, state.size);
      downloadBlob(blob, `${baseName()}_pack.zip`);
      el.statusPill.textContent = 'Exported Pack ZIP';
    });

    el.btnUpgradeTop.addEventListener('click', () => showProModal('Unlock all 8 biomes, 32px tiles, 47-tile Blob Atlas, Godot 4 TileSet .tres, Tiled .tsx & Complete Pack ZIP.'));
    el.btnCloseModal.addEventListener('click', () => el.proModal.classList.add('hidden'));
    el.btnModalOk.addEventListener('click', () => el.proModal.classList.add('hidden'));
  }

  initEdition();
  buildBiomeList();
  bindEvents();
  regenerateAll();
})(window);
