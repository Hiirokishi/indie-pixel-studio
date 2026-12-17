(function (global) {
  const AutoTileForge = (global.AutoTileForge = global.AutoTileForge || {});
  const { BIOME_BY_ID, BAYER_4X4, hexToRgb } = AutoTileForge;

  // 8-bit neighbor bitmask: N=1, E=2, S=4, W=8, NE=16, SE=32, SW=64, NW=128
  const N = 1, E = 2, S = 4, W = 8, NE = 16, SE = 32, SW = 64, NW = 128;

  function sanitizeBlobMask(raw) {
    let m = raw & 15;
    if ((m & N) && (m & E) && (raw & NE)) m |= NE;
    if ((m & S) && (m & E) && (raw & SE)) m |= SE;
    if ((m & S) && (m & W) && (raw & SW)) m |= SW;
    if ((m & N) && (m & W) && (raw & NW)) m |= NW;
    return m;
  }

  // Build canonical 47-tile Blob mask list and lookup table
  const BLOB47_MASKS = [];
  const MASK_TO_BLOB_IDX = new Map();
  for (let m = 0; m < 256; m++) {
    if (sanitizeBlobMask(m) === m) {
      MASK_TO_BLOB_IDX.set(m, BLOB47_MASKS.length);
      BLOB47_MASKS.push(m);
    }
  }

  // 16-tile cardinal-only Wang masks
  const WANG16_MASKS = [];
  for (let m = 0; m < 16; m++) {
    // Fill corners whenever both adjacent cardinals are filled so 16-tile joins solidly
    let full = m;
    if ((m & N) && (m & E)) full |= NE;
    if ((m & S) && (m & E)) full |= SE;
    if ((m & S) && (m & W)) full |= SW;
    if ((m & N) && (m & W)) full |= NW;
    WANG16_MASKS.push(full);
  }

  function hash2i(x, y, seed) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function computeMask(grid, cols, rows, x, y) {
    const at = (cx, cy) => {
      if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return true; // treat map border as solid
      return Boolean(grid[cy * cols + cx]);
    };
    let m = 0;
    if (at(x, y - 1)) m |= N;
    if (at(x + 1, y)) m |= E;
    if (at(x, y + 1)) m |= S;
    if (at(x - 1, y)) m |= W;
    if ((m & N) && (m & E) && at(x + 1, y - 1)) m |= NE;
    if ((m & S) && (m & E) && at(x + 1, y + 1)) m |= SE;
    if ((m & S) && (m & W) && at(x - 1, y + 1)) m |= SW;
    if ((m & N) && (m & W) && at(x - 1, y - 1)) m |= NW;
    return m;
  }

  function samplePattern(pattern, x, y, size, seed, detail) {
    // Seamless modulo tiling coordinates
    const tx = ((x % size) + size) % size;
    const ty = ((y % size) + size) % size;
    const h = hash2i(tx, ty, seed);

    switch (pattern) {
      case 'brick': {
        const brickH = Math.max(4, Math.floor(size / 3));
        const row = Math.floor(ty / brickH);
        const ly = ty % brickH;
        const offset = (row % 2) * Math.floor(size / 2);
        const brickW = Math.max(6, Math.floor(size / 2));
        const lx = (tx + offset) % brickW;
        if (ly === 0 || lx === 0) return -0.85; // mortar groove
        if (ly === 1 || lx === 1) return 0.45 * detail; // stone bevel highlight
        return (h - 0.5) * 0.45 * detail;
      }
      case 'ice': {
        const diag = ((tx + ty) % Math.max(5, Math.floor(size * 0.45))) === 0;
        if (diag && h < 0.65 * detail) return 0.75;
        return (h - 0.5) * 0.35 * detail;
      }
      case 'magma': {
        const vein = Math.abs(Math.sin((tx * 0.45 + ty * 0.3) + (seed % 11))) < 0.14 * detail;
        if (vein) return 1.0; // glowing magma crack
        return (h - 0.5) * 0.5 * detail;
      }
      case 'cyber': {
        if (tx === 0 || ty === 0) return -0.45;
        if ((tx === Math.floor(size / 2) || ty === Math.floor(size / 2)) && h < 0.75) return 0.85;
        return 0;
      }
      case 'strata': {
        const band = Math.sin(ty * 0.7 + (seed % 7)) * 0.35 * detail;
        return band + (h - 0.5) * 0.4 * detail;
      }
      case 'wood': {
        const plankH = Math.max(4, Math.floor(size / 4));
        const ly = ty % plankH;
        if (ly === 0) return -0.8;
        if (ly === 1) return 0.4 * detail;
        return (hash2i(Math.floor(tx / 2), ty, seed) - 0.5) * 0.4 * detail;
      }
      case 'dirt':
      default: {
        // Clustered pixel pebbles
        const cx = Math.floor(tx / 2);
        const cy = Math.floor(ty / 2);
        const ch = hash2i(cx, cy, seed + 5);
        if (ch > 1 - 0.18 * detail) return 0.55;
        if (ch < 0.14 * detail) return -0.55;
        return (h - 0.5) * 0.35 * detail;
      }
    }
  }

  function renderTile(mask, cfg) {
    const size = cfg.size;
    const biome = BIOME_BY_ID[cfg.biomeId] || BIOME_BY_ID.grass;
    const colors = cfg.biomeId === 'custom' && cfg.customColors ? cfg.customColors : biome.colors;
    const ramp = colors.map(hexToRgb);
    const capHi = hexToRgb(cfg.biomeId === 'custom' && cfg.customColors ? cfg.customColors[4] : biome.capHighlight);

    const rgba = new Uint8ClampedArray(size * size * 4);
    const rOuter = Math.max(0, Math.min(Math.floor(size * 0.35), cfg.cornerRadius));
    const rInner = Math.max(2, Math.round(rOuter * 0.85) + 1);
    const capThickness = Math.max(2, Math.round(cfg.capThickness * (size / 16)));
    const outline = cfg.outline;
    const dither = cfg.dither;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Distance to open cardinal borders
        const dN = (mask & N) ? 999 : y;
        const dS = (mask & S) ? 999 : (size - 1 - y);
        const dW = (mask & W) ? 999 : x;
        const dE = (mask & E) ? 999 : (size - 1 - x);

        let edgeDist = Math.min(dN, dS, dW, dE);

        // Outer corner rounding when both adjacent cardinals are open
        if (rOuter > 0) {
          if (!(mask & N) && !(mask & W) && x < rOuter && y < rOuter) {
            edgeDist = Math.min(edgeDist, rOuter - Math.hypot(rOuter - x, rOuter - y));
          }
          if (!(mask & N) && !(mask & E) && x >= size - rOuter && y < rOuter) {
            edgeDist = Math.min(edgeDist, rOuter - Math.hypot(x - (size - 1 - rOuter), rOuter - y));
          }
          if (!(mask & S) && !(mask & W) && x < rOuter && y >= size - rOuter) {
            edgeDist = Math.min(edgeDist, rOuter - Math.hypot(rOuter - x, y - (size - 1 - rOuter)));
          }
          if (!(mask & S) && !(mask & E) && x >= size - rOuter && y >= size - rOuter) {
            edgeDist = Math.min(edgeDist, rOuter - Math.hypot(x - (size - 1 - rOuter), y - (size - 1 - rOuter)));
          }
        }

        // Concave inner corners when both adjacent cardinals are solid, diagonal is open
        let inInnerTopCap = false;
        if ((mask & N) && (mask & W) && !(mask & NW)) {
          const d = Math.hypot(x, y) - rInner;
          if (d < edgeDist) edgeDist = d;
        }
        if ((mask & N) && (mask & E) && !(mask & NE)) {
          const d = Math.hypot(size - 1 - x, y) - rInner;
          if (d < edgeDist) edgeDist = d;
        }
        if ((mask & S) && (mask & W) && !(mask & SW)) {
          const d = Math.hypot(x, size - 1 - y) - rInner;
          if (d < edgeDist) {
            edgeDist = d;
            if (d >= 0 && d < capThickness) inInnerTopCap = true;
          }
        }
        if ((mask & S) && (mask & E) && !(mask & SE)) {
          const d = Math.hypot(size - 1 - x, size - 1 - y) - rInner;
          if (d < edgeDist) {
            edgeDist = d;
            if (d >= 0 && d < capThickness) inInnerTopCap = true;
          }
        }

        if (edgeDist < -0.05) continue; // transparent outside rounded/concave corner

        const p = (y * size + x) * 4;
        let rgb = ramp[2];

        if (outline && edgeDist < 1.0) {
          rgb = ramp[0];
        } else {
          // Top cap overhang (grass/snow/neon top rim) with slight pixel wobble
          const capWobble = Math.round((hash2i(x, Math.floor(y / 2), cfg.seed + 91) - 0.5) * 1.4);
          const isTopEdge = !(mask & N) && dN < capThickness + capWobble;
          if (isTopEdge || inInnerTopCap) {
            const topEdgeCheck = (outline && edgeDist < 2.0) || dN === (outline ? 1 : 0);
            rgb = topEdgeCheck ? capHi : ramp[4];
          } else if (dS < (outline ? 2.1 : 1.1)) {
            rgb = ramp[1]; // underside shadow
          } else if ((!(mask & W) && dW < (outline ? 2.1 : 1.1)) || (!(mask & E) && dE < (outline ? 2.1 : 1.1))) {
            rgb = ramp[3]; // side bevel rim
          } else {
            // Interior procedural pattern
            const pat = samplePattern(biome.pattern, x, y, size, cfg.seed, cfg.detail);
            let shifted = pat;
            if (dither) {
              const b = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 0.45;
              shifted += b;
            }
            if (biome.pattern === 'magma' && pat > 0.8) {
              rgb = ramp[4];
            } else if (biome.pattern === 'cyber' && pat > 0.7) {
              rgb = ramp[4];
            } else if (shifted < -0.35) {
              rgb = ramp[1];
            } else if (shifted > 0.35) {
              rgb = ramp[3];
            } else {
              rgb = ramp[2];
            }
          }
        }

        rgba[p] = rgb[0];
        rgba[p + 1] = rgb[1];
        rgba[p + 2] = rgb[2];
        rgba[p + 3] = 255;
      }
    }

    return rgba;
  }

  function blitTile(dst, dstW, tileRgba, size, gx, gy) {
    const ox = gx * size;
    const oy = gy * size;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const sp = (y * size + x) * 4;
        if (tileRgba[sp + 3] < 128) continue;
        const dp = ((oy + y) * dstW + (ox + x)) * 4;
        dst[dp] = tileRgba[sp];
        dst[dp + 1] = tileRgba[sp + 1];
        dst[dp + 2] = tileRgba[sp + 2];
        dst[dp + 3] = 255;
      }
    }
  }

  function renderAtlas47(cfg) {
    const cols = 12;
    const rows = 4;
    const size = cfg.size;
    const w = cols * size;
    const h = rows * size;
    const rgba = new Uint8ClampedArray(w * h * 4);
    const tiles = BLOB47_MASKS.map((m) => renderTile(m, cfg));
    tiles.forEach((tileRgba, idx) => {
      blitTile(rgba, w, tileRgba, size, idx % cols, Math.floor(idx / cols));
    });
    return { w, h, cols, rows, rgba, tiles };
  }

  function renderAtlas16(cfg) {
    const cols = 4;
    const rows = 4;
    const size = cfg.size;
    const w = cols * size;
    const h = rows * size;
    const rgba = new Uint8ClampedArray(w * h * 4);
    WANG16_MASKS.forEach((m, idx) => {
      const tileRgba = renderTile(m, cfg);
      blitTile(rgba, w, tileRgba, size, idx % cols, Math.floor(idx / cols));
    });
    return { w, h, cols, rows, rgba };
  }

  function renderTileMap(grid, cols, rows, tiles47, size) {
    const w = cols * size;
    const h = rows * size;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!grid[y * cols + x]) continue;
        const mask = computeMask(grid, cols, rows, x, y);
        const idx = MASK_TO_BLOB_IDX.get(mask) ?? 0;
        blitTile(rgba, w, tiles47[idx], size, x, y);
      }
    }
    return { w, h, rgba };
  }

  AutoTileForge.BLOB47_MASKS = BLOB47_MASKS;
  AutoTileForge.MASK_TO_BLOB_IDX = MASK_TO_BLOB_IDX;
  AutoTileForge.computeMask = computeMask;
  AutoTileForge.renderAtlas47 = renderAtlas47;
  AutoTileForge.renderAtlas16 = renderAtlas16;
  AutoTileForge.renderTileMap = renderTileMap;
})(window);
