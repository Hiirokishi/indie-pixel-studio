(function (global) {
  const PixelFX = (global.PixelFX = global.PixelFX || {});

  // Zero-dependency exporters: PNG, Sprite Sheet, GIF89a (with disposal=2 transparency),
// uncompressed ZIP (frames & batch pack), Godot 4 SpriteFrames .tres, and Atlas JSON.

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG blob'));
    }, 'image/png');
  });
}

function frameToCanvas(rgba, size) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = new ImageData(new Uint8ClampedArray(rgba), size, size);
  ctx.putImageData(img, 0, 0);
  return c;
}

  async function exportCurrentFramePNG(rgba, size) {
  const canvas = frameToCanvas(rgba, size);
  return canvasToBlob(canvas);
}

  function computeSheetLayout(frameCount, mode) {
  if (mode === 'grid') {
    const cols = Math.ceil(Math.sqrt(frameCount));
    const rows = Math.ceil(frameCount / cols);
    return { cols, rows };
  }
  return { cols: frameCount, rows: 1 };
}

  async function exportSpriteSheetPNG(frames, size, mode = 'strip') {
  const { cols, rows } = computeSheetLayout(frames.length, mode);
  const canvas = makeCanvas(cols * size, rows * size);
  const ctx = canvas.getContext('2d');
  frames.forEach((rgba, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const img = new ImageData(new Uint8ClampedArray(rgba), size, size);
    ctx.putImageData(img, col * size, row * size);
  });
  return canvasToBlob(canvas);
}

// ============================================================================
// Pure-JS GIF89a Encoder with LZW + Transparent Index 0 + Disposal = 2
// ============================================================================

function lzwEncode(indices, minCodeSize) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const maxTableSize = 4096;

  let dict = new Map();
  const resetDict = () => {
    dict = new Map();
    for (let i = 0; i < clearCode; i++) {
      dict.set(String(i), i);
    }
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  const outBytes = [];
  let bitBuf = 0;
  let bitCount = 0;
  const emit = (code, bits) => {
    bitBuf |= code << bitCount;
    bitCount += bits;
    while (bitCount >= 8) {
      outBytes.push(bitBuf & 0xff);
      bitBuf >>>= 8;
      bitCount -= 8;
    }
  };

  resetDict();
  emit(clearCode, codeSize);

  let prefix = String(indices[0]);
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const combined = prefix + ',' + k;
    if (dict.has(combined)) {
      prefix = combined;
    } else {
      emit(dict.get(prefix), codeSize);
      if (nextCode < maxTableSize) {
        dict.set(combined, nextCode++);
        if (nextCode > 1 << codeSize && codeSize < 12) {
          codeSize++;
        }
      } else {
        emit(clearCode, codeSize);
        resetDict();
      }
      prefix = String(k);
    }
  }
  emit(dict.get(prefix), codeSize);
  emit(eoiCode, codeSize);
  if (bitCount > 0) {
    outBytes.push(bitBuf & 0xff);
  }
  return outBytes;
}

  function exportAnimatedGIF(frames, size, fps = 12) {
  // Build palette across all frames; index 0 is reserved for transparency.
  const colorMap = new Map();
  const palette = [[0, 0, 0]]; // idx 0 = transparent

  for (const rgba of frames) {
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] < 128) continue;
      const key = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
      if (!colorMap.has(key) && palette.length < 256) {
        colorMap.set(key, palette.length);
        palette.push([rgba[i], rgba[i + 1], rgba[i + 2]]);
      }
    }
  }

  // Pick smallest power-of-2 table >= palette.length (at least 4 colors, minCodeSize >= 2)
  let colorBits = 2;
  while (1 << colorBits < palette.length && colorBits < 8) colorBits++;
  const tableSize = 1 << colorBits;
  const minCodeSize = Math.max(2, colorBits);

  const bytes = [];
  const pushStr = (s) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const pushU16 = (v) => {
    bytes.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Header & Logical Screen Descriptor
  pushStr('GIF89a');
  pushU16(size);
  pushU16(size);
  bytes.push(0x80 | ((colorBits - 1) << 4) | (colorBits - 1)); // Global Color Table Flag=1
  bytes.push(0); // Background Color Index = 0
  bytes.push(0); // Pixel Aspect Ratio

  // Global Color Table
  for (let i = 0; i < tableSize; i++) {
    const c = palette[i] || [0, 0, 0];
    bytes.push(c[0], c[1], c[2]);
  }

  // NETSCAPE2.0 Infinite Loop Application Extension
  bytes.push(0x21, 0xff, 0x0b);
  pushStr('NETSCAPE2.0');
  bytes.push(0x03, 0x01, 0x00, 0x00, 0x00);

  const delayCs = Math.max(2, Math.round(100 / Math.max(1, fps)));

  // Nearest color fallback if >255 unique colors exist
  const nearestIdx = (r, g, b) => {
    const exact = colorMap.get((r << 16) | (g << 8) | b);
    if (exact !== undefined) return exact;
    let best = 1;
    let bestD = Infinity;
    for (let i = 1; i < palette.length; i++) {
      const dr = palette[i][0] - r;
      const dg = palette[i][1] - g;
      const db = palette[i][2] - b;
      const d = dr * dr + dg * dg + db * db;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  for (const rgba of frames) {
    // Graphic Control Extension: disposal=2 (restore to background), transparent=1, index=0
    bytes.push(0x21, 0xf9, 0x04);
    bytes.push(0x09); // 0b00001001 => disposal 2 (bits 2-4 = 010), transparent flag = 1
    pushU16(delayCs);
    bytes.push(0x00); // transparent color index = 0
    bytes.push(0x00);

    // Image Descriptor
    bytes.push(0x2c);
    pushU16(0);
    pushU16(0);
    pushU16(size);
    pushU16(size);
    bytes.push(0x00); // No local color table

    // Frame indices
    const indices = new Uint8Array(size * size);
    for (let p = 0; p < size * size; p++) {
      const o = p * 4;
      indices[p] = rgba[o + 3] < 128 ? 0 : nearestIdx(rgba[o], rgba[o + 1], rgba[o + 2]);
    }

    bytes.push(minCodeSize);
    const lzwData = lzwEncode(indices, minCodeSize);
    for (let off = 0; off < lzwData.length; off += 255) {
      const chunkLen = Math.min(255, lzwData.length - off);
      bytes.push(chunkLen);
      for (let k = 0; k < chunkLen; k++) bytes.push(lzwData[off + k]);
    }
    bytes.push(0x00); // Block terminator
  }

  bytes.push(0x3b); // GIF Trailer
  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}

// ============================================================================
// Pure-JS Uncompressed ZIP Archive Builder (Store mode, CRC32)
// ============================================================================

const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(u8) {
  let c = 0xffffffff;
  for (let i = 0; i < u8.length; i++) {
    c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

  function buildZipBlob(entries) {
  // entries: [{ name: string, data: Uint8Array }]
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    // Local File Header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // method 0 = store
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    // Central Directory Header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    localParts.push(lfh, data);
    centralParts.push(cdh);
    offset += lfh.length + data.length;
  }

  let cdSize = 0;
  for (const c of centralParts) cdSize += c.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
}

  async function exportFramesZIP(frames, size, baseName) {
  const entries = [];
  for (let i = 0; i < frames.length; i++) {
    const blob = await exportCurrentFramePNG(frames[i], size);
    const data = new Uint8Array(await blob.arrayBuffer());
    const num = String(i).padStart(2, '0');
    entries.push({ name: `${baseName}_frame_${num}.png`, data });
  }
  return buildZipBlob(entries);
  }

// ============================================================================
// Game Engine Metadata Exporters (Godot 4 .tres + Aseprite/Unity Atlas JSON)
// ============================================================================

  function exportGodotTres(baseName, frameCount, size, fps, loop, layoutMode = 'strip') {
  const { cols } = computeSheetLayout(frameCount, layoutMode);
  const sheetFile = `${baseName}_sheet.png`;
  const lines = [];
  lines.push(`[gd_resource type="SpriteFrames" load_steps=${frameCount + 2} format=3]`);
  lines.push('');
  lines.push(`[ext_resource type="Texture2D" path="res://${sheetFile}" id="1_sheet"]`);
  lines.push('');

  for (let i = 0; i < frameCount; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    lines.push(`[sub_resource type="AtlasTexture" id="AtlasTexture_${i}"]`);
    lines.push('atlas = ExtResource("1_sheet")');
    lines.push(`region = Rect2(${col * size}, ${row * size}, ${size}, ${size})`);
    lines.push('');
  }

  lines.push('[resource]');
  lines.push('animations = [{');
  lines.push('"frames": [');
  for (let i = 0; i < frameCount; i++) {
    const comma = i < frameCount - 1 ? ',' : '';
    lines.push(`{"duration": 1.0, "texture": SubResource("AtlasTexture_${i}")}${comma}`);
  }
  lines.push('],');
  lines.push(`"loop": ${loop ? 'true' : 'false'},`);
  lines.push(`"name": &"${baseName}",`);
  lines.push(`"speed": ${Number(fps).toFixed(1)}`);
  lines.push('}]');

  return new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
}

  function exportAtlasJSON(baseName, frameCount, size, fps, loop, layoutMode = 'strip') {
  const { cols, rows } = computeSheetLayout(frameCount, layoutMode);
  const durationMs = Math.round(1000 / Math.max(1, fps));
  const framesObj = {};
  for (let i = 0; i < frameCount; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    framesObj[`${baseName}_${String(i).padStart(2, '0')}.png`] = {
      frame: { x: col * size, y: row * size, w: size, h: size },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: size, h: size },
      sourceSize: { w: size, h: size },
      duration: durationMs,
    };
  }
  const payload = {
    frames: framesObj,
    meta: {
      app: 'PixelFX Forge',
      version: '1.0',
      image: `${baseName}_sheet.png`,
      format: 'RGBA8888',
      size: { w: cols * size, h: rows * size },
      scale: '1',
      frameTags: [{ name: baseName, from: 0, to: frameCount - 1, direction: 'forward', loop }],
    },
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

  async function exportBatchPackZIP(renderFn, config, baseName, loop) {
  const enc = new TextEncoder();
  const entries = [];
  for (let v = 0; v < 4; v++) {
    const variantSeed = (config.seed + v * 137) % 999999 || 1;
    const variantName = `${baseName}_v${v + 1}_s${variantSeed}`;
    const frames = renderFn({ ...config, seed: variantSeed });

    const sheetBlob = await exportSpriteSheetPNG(frames, config.size, config.sheetLayout);
    const gifBlob = exportAnimatedGIF(frames, config.size, config.fps);
    const tresBlob = exportGodotTres(variantName, frames.length, config.size, config.fps, loop, config.sheetLayout);
    const jsonBlob = exportAtlasJSON(variantName, frames.length, config.size, config.fps, loop, config.sheetLayout);

    entries.push({ name: `${variantName}/${variantName}_sheet.png`, data: new Uint8Array(await sheetBlob.arrayBuffer()) });
    entries.push({ name: `${variantName}/${variantName}.gif`, data: new Uint8Array(await gifBlob.arrayBuffer()) });
    entries.push({ name: `${variantName}/${variantName}.tres`, data: new Uint8Array(await tresBlob.arrayBuffer()) });
    entries.push({ name: `${variantName}/${variantName}.json`, data: new Uint8Array(await jsonBlob.arrayBuffer()) });
  }
  entries.push({
    name: 'README.txt',
    data: enc.encode(`PixelFX Forge — 4-Seed Batch Pack (${baseName})\nEach folder contains a transparent PNG sprite sheet, animated GIF, Godot 4 SpriteFrames .tres, and Aseprite/Unity Atlas JSON.\nRoyalty-free for commercial and personal games.\n`),
  });
  return buildZipBlob(entries);
  }

  PixelFX.exportCurrentFramePNG = exportCurrentFramePNG;
  PixelFX.computeSheetLayout = computeSheetLayout;
  PixelFX.exportSpriteSheetPNG = exportSpriteSheetPNG;
  PixelFX.exportAnimatedGIF = exportAnimatedGIF;
  PixelFX.buildZipBlob = buildZipBlob;
  PixelFX.exportFramesZIP = exportFramesZIP;
  PixelFX.exportGodotTres = exportGodotTres;
  PixelFX.exportAtlasJSON = exportAtlasJSON;
  PixelFX.exportBatchPackZIP = exportBatchPackZIP;
})(window);
