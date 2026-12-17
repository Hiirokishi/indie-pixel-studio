(function (global) {
  const {
    SAMPLES,
    generateSurfaceMaps,
    renderLitSprite,
    exportPNG,
    exportAnimatedGIF,
    exportGodotCanvasTextureTres,
    exportFullPackZIP,
  } = global.SpriteLume;

  const IS_PRO = (global.SPRITELUME_EDITION || 'pro') === 'pro';

  const state = {
    sourceName: 'knight',
    fullW: 32,
    fullH: 32,
    fullRgba: null,
    cols: 1,
    rows: 1,
    frameIdx: 0,
    w: 32,
    h: 32,
    diffuseRgba: null,
    normalRgba: null,
    heightRgba: null,
    specularRgba: null,
    litRgba: null,

    // Normal synthesis params
    strength: 3.2,
    bevelWidth: 7,
    detailWeight: 0.45,
    bevelCurve: 'smooth',
    smoothness: 1,
    normalSteps: 0,
    invertX: false,
    invertY: false,
    specThreshold: 0.35,
    specIntensity: 0.85,

    // Lighting
    ambientStrength: 0.26,
    ambientColor: '#36446b',
    rimStrength: 0.25,
    shininess: 26,
    celBands: 0,
    orbiting: true,
    orbitAngle: 0.8,
    showHandles: true,
    draggingLightIdx: -1,
    lights: [
      { name: 'Key', enabled: true, x: 0.22, y: 0.2, z: 0.32, color: '#fff0c2', intensity: 1.55, radius: 1.8 },
      { name: 'Rim', enabled: true, x: 0.85, y: 0.78, z: 0.26, color: '#38bdf8', intensity: 1.15, radius: 1.6 },
      { name: 'Fill', enabled: false, x: 0.5, y: 0.12, z: 0.36, color: '#f472b6', intensity: 1.0, radius: 1.6 },
    ],

    viewMode: 'lit',
    bgMode: 'dark',
    zoom: 8,
  };

  const el = {
    editionBadge: document.getElementById('edition-badge'),
    btnUpgradeTop: document.getElementById('btn-upgrade-top'),
    statusPill: document.getElementById('status-pill'),
    spriteDims: document.getElementById('sprite-dims'),
    dropzone: document.getElementById('dropzone'),
    fileInput: document.getElementById('file-input'),
    dzSub: document.getElementById('dz-sub'),
    sampleList: document.getElementById('sample-list'),
    sheetCols: document.getElementById('sheet-cols'),
    sheetRows: document.getElementById('sheet-rows'),
    btnSheetPrev: document.getElementById('btn-sheet-prev'),
    btnSheetNext: document.getElementById('btn-sheet-next'),
    sheetFrameLbl: document.getElementById('sheet-frame-lbl'),
    viewMode: document.getElementById('view-mode'),
    btnOrbit: document.getElementById('btn-orbit'),
    optHandles: document.getElementById('opt-handles'),
    bgMode: document.getElementById('bg-mode'),
    zoomRange: document.getElementById('zoom-range'),
    zoomVal: document.getElementById('zoom-val'),
    stageViewport: document.getElementById('stage-viewport'),
    stageCanvas: document.getElementById('stage-canvas'),
    cfgStrength: document.getElementById('cfg-strength'),
    valStrength: document.getElementById('val-strength'),
    cfgBevel: document.getElementById('cfg-bevel'),
    valBevel: document.getElementById('val-bevel'),
    cfgDetail: document.getElementById('cfg-detail'),
    valDetail: document.getElementById('val-detail'),
    cfgCurve: document.getElementById('cfg-curve'),
    cfgSmooth: document.getElementById('cfg-smooth'),
    cfgNsteps: document.getElementById('cfg-nsteps'),
    cfgTangent: document.getElementById('cfg-tangent'),
    lightsList: document.getElementById('lights-list'),
    cfgAmbient: document.getElementById('cfg-ambient'),
    cfgRim: document.getElementById('cfg-rim'),
    cfgSpecInt: document.getElementById('cfg-spec-int'),
    cfgCel: document.getElementById('cfg-cel'),
    expLit: document.getElementById('exp-lit'),
    expNormal: document.getElementById('exp-normal'),
    expHeight: document.getElementById('exp-height'),
    expSpec: document.getElementById('exp-spec'),
    expGif: document.getElementById('exp-gif'),
    expGodot: document.getElementById('exp-godot'),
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

  function extractActiveFrame() {
    const fw = Math.max(1, Math.floor(state.fullW / state.cols));
    const fh = Math.max(1, Math.floor(state.fullH / state.rows));
    const total = state.cols * state.rows;
    state.frameIdx = Math.max(0, Math.min(total - 1, state.frameIdx));
    const col = state.frameIdx % state.cols;
    const row = Math.floor(state.frameIdx / state.cols);

    const out = new Uint8ClampedArray(fw * fh * 4);
    for (let y = 0; y < fh; y++) {
      for (let x = 0; x < fw; x++) {
        const srcIdx = ((row * fh + y) * state.fullW + (col * fw + x)) * 4;
        const dstIdx = (y * fw + x) * 4;
        out[dstIdx] = state.fullRgba[srcIdx];
        out[dstIdx + 1] = state.fullRgba[srcIdx + 1];
        out[dstIdx + 2] = state.fullRgba[srcIdx + 2];
        out[dstIdx + 3] = state.fullRgba[srcIdx + 3];
      }
    }
    state.w = fw;
    state.h = fh;
    state.diffuseRgba = out;
    el.spriteDims.textContent = `${fw}x${fh}`;
    el.sheetFrameLbl.textContent = `Frame ${state.frameIdx + 1}/${total}`;
  }

  function rebuildMaps() {
    const t0 = performance.now();
    const maps = generateSurfaceMaps(state.diffuseRgba, state.w, state.h, state);
    state.normalRgba = maps.normalRgba;
    state.heightRgba = maps.heightRgba;
    state.specularRgba = maps.specularRgba;
    relightAndDraw();
    const dt = Math.max(1, Math.round(performance.now() - t0));
    el.statusPill.textContent = `${state.sourceName} (${dt}ms)`;
  }

  function drawRgbaScaled(ctx, rgba, sw, sh, dx, dy, dw, dh) {
    const tmp = document.createElement('canvas');
    tmp.width = sw;
    tmp.height = sh;
    tmp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), sw, sh), 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, dx, dy, dw, dh);
  }

  function relightAndDraw() {
    state.litRgba = renderLitSprite(
      state.diffuseRgba,
      state.normalRgba,
      state.specularRgba,
      state.w,
      state.h,
      state
    );

    const scale = state.zoom;
    const baseW = Math.min(480, state.w * scale);
    const baseH = Math.min(480, state.h * scale);
    const canvas = el.stageCanvas;

    if (state.viewMode === 'quad') {
      const qw = Math.min(220, state.w * Math.max(3, Math.floor(scale * 0.7)));
      const qh = Math.min(220, state.h * Math.max(3, Math.floor(scale * 0.7)));
      canvas.width = qw * 2 + 12;
      canvas.height = qh * 2 + 12;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawRgbaScaled(ctx, state.diffuseRgba, state.w, state.h, 0, 0, qw, qh);
      drawRgbaScaled(ctx, state.normalRgba, state.w, state.h, qw + 12, 0, qw, qh);
      drawRgbaScaled(ctx, state.litRgba, state.w, state.h, 0, qh + 12, qw, qh);
      drawRgbaScaled(ctx, state.specularRgba, state.w, state.h, qw + 12, qh + 12, qw, qh);
      ctx.fillStyle = 'rgba(12,15,22,0.8)';
      ctx.font = 'bold 11px monospace';
      for (const [lx, ly, txt] of [
        [6, 14, 'DIFFUSE'],
        [qw + 18, 14, 'NORMAL'],
        [6, qh + 26, 'LIT'],
        [qw + 18, qh + 26, 'SPECULAR'],
      ]) {
        ctx.fillStyle = 'rgba(12,15,22,0.75)';
        ctx.fillRect(lx - 3, ly - 11, ctx.measureText(txt).width + 6, 14);
        ctx.fillStyle = '#e6ebf5';
        ctx.fillText(txt, lx, ly);
      }
      return;
    }

    canvas.width = baseW;
    canvas.height = baseH;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, baseW, baseH);

    if (state.viewMode === 'split') {
      drawRgbaScaled(ctx, state.litRgba, state.w, state.h, 0, 0, baseW, baseH);
      ctx.save();
      ctx.beginPath();
      ctx.rect(baseW / 2, 0, baseW / 2, baseH);
      ctx.clip();
      drawRgbaScaled(ctx, state.normalRgba, state.w, state.h, 0, 0, baseW, baseH);
      ctx.restore();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(Math.floor(baseW / 2) - 1, 0, 2, baseH);
    } else {
      const mapByMode = {
        lit: state.litRgba,
        normal: state.normalRgba,
        height: state.heightRgba,
        specular: state.specularRgba,
      };
      drawRgbaScaled(ctx, mapByMode[state.viewMode] || state.litRgba, state.w, state.h, 0, 0, baseW, baseH);
    }

    if (state.showHandles && (state.viewMode === 'lit' || state.viewMode === 'split')) {
      state.lights.forEach((l, idx) => {
        if (!l.enabled) return;
        const hx = l.x * baseW;
        const hy = l.y * baseH;
        ctx.save();
        ctx.beginPath();
        ctx.arc(hx, hy, 8, 0, Math.PI * 2);
        ctx.fillStyle = l.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#0c0f16';
        ctx.stroke();
        ctx.fillStyle = '#0c0f16';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(idx + 1), hx, hy + 0.5);
        ctx.restore();
      });
    }
  }

  function selectSample(sampleId) {
    const s = SAMPLES.find((x) => x.id === sampleId);
    if (!s) return;
    const built = s.build();
    state.sourceName = s.id;
    state.fullW = built.w;
    state.fullH = built.h;
    state.fullRgba = built.rgba;
    state.cols = 1;
    state.rows = 1;
    state.frameIdx = 0;
    el.sheetCols.value = '1';
    el.sheetRows.value = '1';
    buildSampleList();
    extractActiveFrame();
    rebuildMaps();
  }

  function buildSampleList() {
    el.sampleList.innerHTML = '';
    for (const s of SAMPLES) {
      const unlocked = IS_PRO || s.demoFree;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sample-btn' + (state.sourceName === s.id ? ' active' : '') + (!unlocked ? ' locked' : '');
      const preview = s.build();
      const c = document.createElement('canvas');
      c.width = preview.w;
      c.height = preview.h;
      c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(preview.rgba), preview.w, preview.h), 0, 0);
      const span = document.createElement('span');
      span.textContent = s.name;
      btn.appendChild(c);
      btn.appendChild(span);
      if (!unlocked) {
        const pill = document.createElement('span');
        pill.className = 'sample-pill';
        pill.textContent = 'PRO';
        btn.appendChild(pill);
      }
      btn.addEventListener('click', () => {
        if (!unlocked) {
          showProModal(`"${s.name}" sample sprite is unlocked in SpriteLume Pro.`);
          return;
        }
        selectSample(s.id);
      });
      el.sampleList.appendChild(btn);
    }
  }

  function buildLightsUI() {
    el.lightsList.innerHTML = '';
    state.lights.forEach((l, idx) => {
      const row = document.createElement('div');
      row.className = 'light-row';

      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = l.enabled;
      chk.addEventListener('change', () => {
        l.enabled = chk.checked;
        relightAndDraw();
      });

      const col = document.createElement('input');
      col.type = 'color';
      col.value = l.color;
      col.addEventListener('input', () => {
        l.color = col.value;
        relightAndDraw();
      });

      const lbl = document.createElement('span');
      lbl.textContent = `Light ${idx + 1} (${l.name})`;
      lbl.style.fontSize = '11.5px';

      const inten = document.createElement('input');
      inten.type = 'number';
      inten.min = '0.2';
      inten.max = '3.0';
      inten.step = '0.1';
      inten.value = String(l.intensity);
      inten.addEventListener('change', () => {
        l.intensity = Math.max(0.1, Math.min(4, Number(inten.value) || 1));
        relightAndDraw();
      });

      row.append(chk, col, lbl, inten);
      el.lightsList.appendChild(row);
    });
  }

  function loadCustomFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        const maxDim = IS_PRO ? 512 : 64;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(4, Math.round(w * ratio));
          h = Math.max(4, Math.round(h * ratio));
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        state.sourceName = file.name.replace(/\.[^.]+$/, '') || 'sprite';
        state.fullW = w;
        state.fullH = h;
        state.fullRgba = new Uint8ClampedArray(data);
        state.cols = 1;
        state.rows = 1;
        state.frameIdx = 0;
        el.sheetCols.value = '1';
        el.sheetRows.value = '1';
        buildSampleList();
        extractActiveFrame();
        rebuildMaps();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function initEdition() {
    if (IS_PRO) {
      el.editionBadge.textContent = 'PRO';
      el.editionBadge.className = 'badge badge-pro';
      el.btnUpgradeTop.classList.add('hidden');
      el.dzSub.textContent = 'PNG / WebP / Sheet up to 512x512';
    } else {
      el.editionBadge.textContent = 'FREE DEMO';
      el.editionBadge.className = 'badge badge-demo';
      el.btnUpgradeTop.classList.remove('hidden');
      el.dzSub.textContent = 'Up to 64x64 in Demo (512x512 in Pro)';
      for (const b of [el.expNormal, el.expHeight, el.expSpec, el.expGif, el.expGodot, el.expPack]) {
        b.classList.add('locked-btn');
        b.textContent = b.textContent + ' [PRO]';
      }
    }
  }

  function bindEvents() {
    el.fileInput.addEventListener('change', (e) => loadCustomFile(e.target.files[0]));
    el.dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      el.dropzone.classList.add('dragover');
    });
    el.dropzone.addEventListener('dragleave', () => el.dropzone.classList.remove('dragover'));
    el.dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      el.dropzone.classList.remove('dragover');
      if (e.dataTransfer.files[0]) loadCustomFile(e.dataTransfer.files[0]);
    });

    const onSheetChange = () => {
      if (!IS_PRO && (Number(el.sheetCols.value) > 1 || Number(el.sheetRows.value) > 1)) {
        el.sheetCols.value = '1';
        el.sheetRows.value = '1';
        showProModal('Sprite Sheet Grid Slicing is unlocked in SpriteLume Pro.');
        return;
      }
      state.cols = Math.max(1, Math.min(32, Number(el.sheetCols.value) || 1));
      state.rows = Math.max(1, Math.min(32, Number(el.sheetRows.value) || 1));
      state.frameIdx = 0;
      extractActiveFrame();
      rebuildMaps();
    };
    el.sheetCols.addEventListener('change', onSheetChange);
    el.sheetRows.addEventListener('change', onSheetChange);

    el.btnSheetPrev.addEventListener('click', () => {
      const total = state.cols * state.rows;
      state.frameIdx = (state.frameIdx - 1 + total) % total;
      extractActiveFrame();
      rebuildMaps();
    });
    el.btnSheetNext.addEventListener('click', () => {
      const total = state.cols * state.rows;
      state.frameIdx = (state.frameIdx + 1) % total;
      extractActiveFrame();
      rebuildMaps();
    });

    el.viewMode.addEventListener('change', () => {
      state.viewMode = el.viewMode.value;
      relightAndDraw();
    });
    el.btnOrbit.addEventListener('click', () => {
      state.orbiting = !state.orbiting;
      el.btnOrbit.textContent = state.orbiting ? 'Orbit Light: ON' : 'Orbit Light: OFF';
      el.btnOrbit.classList.toggle('active-toggle', state.orbiting);
    });
    el.optHandles.addEventListener('change', () => {
      state.showHandles = el.optHandles.checked;
      relightAndDraw();
    });
    el.bgMode.addEventListener('change', () => {
      state.bgMode = el.bgMode.value;
      el.stageViewport.className = `stage-viewport bg-${state.bgMode}`;
    });
    el.zoomRange.addEventListener('input', () => {
      state.zoom = Number(el.zoomRange.value);
      el.zoomVal.textContent = `${state.zoom}x`;
      relightAndDraw();
    });

    // Dragging lights on canvas
    const updateDragLight = (e) => {
      if (state.draggingLightIdx < 0) return;
      const rect = el.stageCanvas.getBoundingClientRect();
      const nx = Math.max(-0.2, Math.min(1.2, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(-0.2, Math.min(1.2, (e.clientY - rect.top) / rect.height));
      state.lights[state.draggingLightIdx].x = nx;
      state.lights[state.draggingLightIdx].y = ny;
      relightAndDraw();
    };
    el.stageCanvas.addEventListener('pointerdown', (e) => {
      if (state.viewMode !== 'lit' && state.viewMode !== 'split') return;
      const rect = el.stageCanvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      let bestIdx = 0;
      let bestD = Infinity;
      state.lights.forEach((l, i) => {
        if (!l.enabled) return;
        const d = Math.hypot(l.x - nx, l.y - ny);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      });
      state.orbiting = false;
      el.btnOrbit.textContent = 'Orbit Light: OFF';
      el.btnOrbit.classList.remove('active-toggle');
      state.draggingLightIdx = bestIdx;
      el.stageCanvas.setPointerCapture(e.pointerId);
      updateDragLight(e);
    });
    el.stageCanvas.addEventListener('pointermove', updateDragLight);
    el.stageCanvas.addEventListener('pointerup', () => {
      state.draggingLightIdx = -1;
    });

    // Sliders
    el.cfgStrength.addEventListener('input', () => {
      state.strength = Number(el.cfgStrength.value);
      el.valStrength.textContent = state.strength.toFixed(1);
      rebuildMaps();
    });
    el.cfgBevel.addEventListener('input', () => {
      state.bevelWidth = Number(el.cfgBevel.value);
      el.valBevel.textContent = String(state.bevelWidth);
      rebuildMaps();
    });
    el.cfgDetail.addEventListener('input', () => {
      state.detailWeight = Number(el.cfgDetail.value);
      el.valDetail.textContent = state.detailWeight.toFixed(2);
      rebuildMaps();
    });
    el.cfgCurve.addEventListener('change', () => {
      state.bevelCurve = el.cfgCurve.value;
      rebuildMaps();
    });
    el.cfgSmooth.addEventListener('change', () => {
      state.smoothness = Number(el.cfgSmooth.value);
      rebuildMaps();
    });
    el.cfgNsteps.addEventListener('change', () => {
      state.normalSteps = Number(el.cfgNsteps.value);
      rebuildMaps();
    });
    el.cfgTangent.addEventListener('change', () => {
      state.invertY = el.cfgTangent.value === 'dx';
      rebuildMaps();
    });

    el.cfgAmbient.addEventListener('input', () => {
      state.ambientStrength = Number(el.cfgAmbient.value);
      relightAndDraw();
    });
    el.cfgRim.addEventListener('input', () => {
      state.rimStrength = Number(el.cfgRim.value);
      relightAndDraw();
    });
    el.cfgSpecInt.addEventListener('input', () => {
      state.specIntensity = Number(el.cfgSpecInt.value);
      rebuildMaps();
    });
    el.cfgCel.addEventListener('change', () => {
      state.celBands = Number(el.cfgCel.value);
      relightAndDraw();
    });

    // Exports
    el.expLit.addEventListener('click', async () => {
      downloadBlob(await exportPNG(state.litRgba, state.w, state.h), `${state.sourceName}_lit.png`);
      el.statusPill.textContent = 'Exported Lit PNG';
    });
    el.expNormal.addEventListener('click', async () => {
      if (!IS_PRO) return showProModal('Normal Map (_n.png) export is unlocked in SpriteLume Pro.');
      downloadBlob(await exportPNG(state.normalRgba, state.w, state.h), `${state.sourceName}_n.png`);
      el.statusPill.textContent = 'Exported Normal Map';
    });
    el.expHeight.addEventListener('click', async () => {
      if (!IS_PRO) return showProModal('Height Map (_h.png) export is unlocked in SpriteLume Pro.');
      downloadBlob(await exportPNG(state.heightRgba, state.w, state.h), `${state.sourceName}_h.png`);
      el.statusPill.textContent = 'Exported Height Map';
    });
    el.expSpec.addEventListener('click', async () => {
      if (!IS_PRO) return showProModal('Specular Mask (_s.png) export is unlocked in SpriteLume Pro.');
      downloadBlob(await exportPNG(state.specularRgba, state.w, state.h), `${state.sourceName}_s.png`);
      el.statusPill.textContent = 'Exported Specular Map';
    });
    el.expGif.addEventListener('click', () => {
      if (!IS_PRO) return showProModal('Orbiting Light GIF export is unlocked in SpriteLume Pro.');
      const frames = [];
      const savedX = state.lights[0].x;
      const savedY = state.lights[0].y;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        state.lights[0].x = 0.5 + Math.cos(ang) * 0.42;
        state.lights[0].y = 0.5 + Math.sin(ang) * 0.42;
        frames.push(renderLitSprite(state.diffuseRgba, state.normalRgba, state.specularRgba, state.w, state.h, state));
      }
      state.lights[0].x = savedX;
      state.lights[0].y = savedY;
      downloadBlob(exportAnimatedGIF(frames, state.w, state.h, 12), `${state.sourceName}_orbit.gif`);
      el.statusPill.textContent = 'Exported Orbit GIF';
    });
    el.expGodot.addEventListener('click', () => {
      if (!IS_PRO) return showProModal('Godot 4 CanvasTexture (.tres) export is unlocked in SpriteLume Pro.');
      downloadBlob(exportGodotCanvasTextureTres(state.sourceName), `${state.sourceName}.tres`);
      el.statusPill.textContent = 'Exported Godot 4 .tres';
    });
    el.expPack.addEventListener('click', async () => {
      if (!IS_PRO) return showProModal('Full PBR Pack (.zip) export is unlocked in SpriteLume Pro.');
      const blob = await exportFullPackZIP(
        state.sourceName,
        state.diffuseRgba,
        state.normalRgba,
        state.heightRgba,
        state.specularRgba,
        state.litRgba,
        state.w,
        state.h
      );
      downloadBlob(blob, `${state.sourceName}_pbr_pack.zip`);
      el.statusPill.textContent = 'Exported PBR Pack ZIP';
    });

    el.btnUpgradeTop.addEventListener('click', () => showProModal('Unlock full SpriteLume Pro with Normal/Height/Specular/GIF/Godot 4 exports and 512x512 sheet support.'));
    el.btnCloseModal.addEventListener('click', () => el.proModal.classList.add('hidden'));
    el.btnModalOk.addEventListener('click', () => el.proModal.classList.add('hidden'));
  }

  let lastFrameTime = 0;
  function animate(now) {
    if (state.orbiting && state.diffuseRgba && now - lastFrameTime > 33) {
      lastFrameTime = now;
      state.orbitAngle = (state.orbitAngle + 0.05) % (Math.PI * 2);
      state.lights[0].x = 0.5 + Math.cos(state.orbitAngle) * 0.4;
      state.lights[0].y = 0.5 + Math.sin(state.orbitAngle) * 0.4;
      relightAndDraw();
    }
    requestAnimationFrame(animate);
  }

  initEdition();
  bindEvents();
  selectSample('knight');
  requestAnimationFrame(animate);
})(window);
