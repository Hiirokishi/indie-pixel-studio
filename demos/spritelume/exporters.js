(function (global) {
  const SpriteLume = (global.SpriteLume = global.SpriteLume || {});

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
    });
  }

  async function exportPNG(rgba, w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0);
    return canvasToBlob(c);
  }

  // GIF89a LZW encoder with transparent index 0 + disposal=2
  function lzwEncode(indices, minCodeSize) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let nextCode = eoiCode + 1;
    const maxTableSize = 4096;

    let dict = new Map();
    const resetDict = () => {
      dict = new Map();
      for (let i = 0; i < clearCode; i++) dict.set(String(i), i);
      codeSize = minCodeSize + 1;
      nextCode = eoiCode + 1;
    };

    const out = [];
    let bitBuf = 0;
    let bitCount = 0;
    const emit = (code, bits) => {
      bitBuf |= code << bitCount;
      bitCount += bits;
      while (bitCount >= 8) {
        out.push(bitBuf & 0xff);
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
          if (nextCode > 1 << codeSize && codeSize < 12) codeSize++;
        } else {
          emit(clearCode, codeSize);
          resetDict();
        }
        prefix = String(k);
      }
    }
    emit(dict.get(prefix), codeSize);
    emit(eoiCode, codeSize);
    if (bitCount > 0) out.push(bitBuf & 0xff);
    return out;
  }

  function exportAnimatedGIF(framesRgba, w, h, fps = 12) {
    // Quantize to 6-bit RGB buckets if >255 unique colors occur across smooth lighting
    const colorMap = new Map();
    const palette = [[0, 0, 0]]; // index 0 = transparent

    const quantizeKey = (r, g, b, shift) =>
      ((r >> shift) << (16 - 2 * shift)) | ((g >> shift) << (8 - shift)) | (b >> shift);

    let shift = 0;
    for (let s = 0; s <= 3; s++) {
      colorMap.clear();
      palette.length = 1;
      shift = s;
      let overflow = false;
      for (const rgba of framesRgba) {
        for (let i = 0; i < rgba.length; i += 4) {
          if (rgba[i + 3] < 128) continue;
          const qr = (rgba[i] >> s) << s;
          const qg = (rgba[i + 1] >> s) << s;
          const qb = (rgba[i + 2] >> s) << s;
          const key = (qr << 16) | (qg << 8) | qb;
          if (!colorMap.has(key)) {
            if (palette.length >= 256) {
              overflow = true;
              break;
            }
            colorMap.set(key, palette.length);
            palette.push([qr, qg, qb]);
          }
        }
        if (overflow) break;
      }
      if (!overflow) break;
    }

    let colorBits = 2;
    while (1 << colorBits < palette.length && colorBits < 8) colorBits++;
    const tableSize = 1 << colorBits;
    const minCodeSize = Math.max(2, colorBits);

    const bytes = [];
    const pushStr = (s) => {
      for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
    };
    const pushU16 = (v) => bytes.push(v & 0xff, (v >> 8) & 0xff);

    pushStr('GIF89a');
    pushU16(w);
    pushU16(h);
    bytes.push(0x80 | ((colorBits - 1) << 4) | (colorBits - 1), 0, 0);
    for (let i = 0; i < tableSize; i++) {
      const c = palette[i] || [0, 0, 0];
      bytes.push(c[0], c[1], c[2]);
    }
    bytes.push(0x21, 0xff, 0x0b);
    pushStr('NETSCAPE2.0');
    bytes.push(0x03, 0x01, 0x00, 0x00, 0x00);

    const delayCs = Math.max(2, Math.round(100 / Math.max(1, fps)));
    const nearestIdx = (r, g, b) => {
      const qr = (r >> shift) << shift;
      const qg = (g >> shift) << shift;
      const qb = (b >> shift) << shift;
      const hit = colorMap.get((qr << 16) | (qg << 8) | qb);
      if (hit !== undefined) return hit;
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

    for (const rgba of framesRgba) {
      bytes.push(0x21, 0xf9, 0x04, 0x09);
      pushU16(delayCs);
      bytes.push(0x00, 0x00);
      bytes.push(0x2c);
      pushU16(0);
      pushU16(0);
      pushU16(w);
      pushU16(h);
      bytes.push(0x00);

      const indices = new Uint8Array(w * h);
      for (let p = 0; p < w * h; p++) {
        const o = p * 4;
        indices[p] = rgba[o + 3] < 128 ? 0 : nearestIdx(rgba[o], rgba[o + 1], rgba[o + 2]);
      }
      bytes.push(minCodeSize);
      const lzw = lzwEncode(indices, minCodeSize);
      for (let off = 0; off < lzw.length; off += 255) {
        const chunk = Math.min(255, lzw.length - off);
        bytes.push(chunk);
        for (let k = 0; k < chunk; k++) bytes.push(lzw[off + k]);
      }
      bytes.push(0x00);
    }
    bytes.push(0x3b);
    return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
  }

  // Pure-JS Store ZIP builder
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(u8) {
    let c = 0xffffffff;
    for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZipBlob(entries) {
    const enc = new TextEncoder();
    const locals = [];
    const centrals = [];
    let offset = 0;
    for (const e of entries) {
      const nameBytes = enc.encode(e.name);
      const data = e.data;
      const crc = crc32(data);
      const lfh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lfh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(14, 0x5421, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lfh.set(nameBytes, 30);

      const cdh = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cdh.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      cdh.set(nameBytes, 46);

      locals.push(lfh, data);
      centrals.push(cdh);
      offset += lfh.length + data.length;
    }
    let cdSize = 0;
    for (const c of centrals) cdSize += c.length;
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    return new Blob([...locals, ...centrals, eocd], { type: 'application/zip' });
  }

  function exportGodotCanvasTextureTres(baseName) {
    const text = `[gd_resource type="CanvasTexture" load_steps=4 format=3]

[ext_resource type="Texture2D" path="res://${baseName}.png" id="1_diffuse"]
[ext_resource type="Texture2D" path="res://${baseName}_n.png" id="2_normal"]
[ext_resource type="Texture2D" path="res://${baseName}_s.png" id="3_spec"]

[resource]
diffuse_texture = ExtResource("1_diffuse")
normal_texture = ExtResource("2_normal")
specular_texture = ExtResource("3_spec")
texture_filter = 1
`;
    return new Blob([text], { type: 'text/plain;charset=utf-8' });
  }

  async function exportFullPackZIP(baseName, diffuseRgba, normalRgba, heightRgba, specularRgba, litRgba, w, h) {
    const enc = new TextEncoder();
    const entries = [
      { name: `${baseName}.png`, data: new Uint8Array(await (await exportPNG(diffuseRgba, w, h)).arrayBuffer()) },
      { name: `${baseName}_n.png`, data: new Uint8Array(await (await exportPNG(normalRgba, w, h)).arrayBuffer()) },
      { name: `${baseName}_h.png`, data: new Uint8Array(await (await exportPNG(heightRgba, w, h)).arrayBuffer()) },
      { name: `${baseName}_s.png`, data: new Uint8Array(await (await exportPNG(specularRgba, w, h)).arrayBuffer()) },
      { name: `${baseName}_lit.png`, data: new Uint8Array(await (await exportPNG(litRgba, w, h)).arrayBuffer()) },
      { name: `${baseName}.tres`, data: new Uint8Array(await exportGodotCanvasTextureTres(baseName).arrayBuffer()) },
      {
        name: 'README.txt',
        data: enc.encode(
          `SpriteLume PBR Pack (${baseName})\n` +
            `- ${baseName}.png: Diffuse sprite\n` +
            `- ${baseName}_n.png: Tangent-space Normal Map\n` +
            `- ${baseName}_h.png: Grayscale Height Map\n` +
            `- ${baseName}_s.png: Specular Mask\n` +
            `- ${baseName}.tres: Godot 4 CanvasTexture resource (drop into res:// with the PNGs)\n`
        ),
      },
    ];
    return buildZipBlob(entries);
  }

  SpriteLume.exportPNG = exportPNG;
  SpriteLume.exportAnimatedGIF = exportAnimatedGIF;
  SpriteLume.exportGodotCanvasTextureTres = exportGodotCanvasTextureTres;
  SpriteLume.exportFullPackZIP = exportFullPackZIP;
})(window);
