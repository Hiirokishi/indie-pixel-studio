(function (global) {
  const AutoTileForge = (global.AutoTileForge = global.AutoTileForge || {});
  const { BLOB47_MASKS } = AutoTileForge;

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

  // Godot 4 TileSet (.tres) with 47-tile Terrain Peering Bits on 12x4 atlas
  function exportGodotTileSetTres(baseName, tileSize) {
    const N = 1, E = 2, S = 4, W = 8, NE = 16, SE = 32, SW = 64, NW = 128;
    const lines = [
      `[gd_resource type="TileSet" load_steps=3 format=3]`,
      ``,
      `[ext_resource type="Texture2D" path="res://${baseName}_blob47.png" id="1_atlas"]`,
      ``,
      `[sub_resource type="TileSetAtlasSource" id="TileSetAtlasSource_1"]`,
      `texture = ExtResource("1_atlas")`,
      `texture_region_size = Vector2i(${tileSize}, ${tileSize})`,
    ];

    BLOB47_MASKS.forEach((m, idx) => {
      const col = idx % 12;
      const row = Math.floor(idx / 12);
      const pfx = `${col}:${row}/0`;
      lines.push(`${pfx} = 0`);
      lines.push(`${pfx}/terrain_set = 0`);
      lines.push(`${pfx}/terrain = 0`);
      if (m & N) lines.push(`${pfx}/terrains_peering_bit/top_side = 0`);
      if (m & NE) lines.push(`${pfx}/terrains_peering_bit/top_right_corner = 0`);
      if (m & E) lines.push(`${pfx}/terrains_peering_bit/right_side = 0`);
      if (m & SE) lines.push(`${pfx}/terrains_peering_bit/bottom_right_corner = 0`);
      if (m & S) lines.push(`${pfx}/terrains_peering_bit/bottom_side = 0`);
      if (m & SW) lines.push(`${pfx}/terrains_peering_bit/bottom_left_corner = 0`);
      if (m & W) lines.push(`${pfx}/terrains_peering_bit/left_side = 0`);
      if (m & NW) lines.push(`${pfx}/terrains_peering_bit/top_left_corner = 0`);
    });

    lines.push(``);
    lines.push(`[resource]`);
    lines.push(`tile_size = Vector2i(${tileSize}, ${tileSize})`);
    lines.push(`terrain_set_0/mode = 0`);
    lines.push(`terrain_set_0/terrain_0/name = "${baseName}"`);
    lines.push(`terrain_set_0/terrain_0/color = Color(0.25, 0.78, 0.45, 1)`);
    lines.push(`sources/0 = SubResource("TileSetAtlasSource_1")`);

    return new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
  }

  // Tiled (.tsx) 47-tile Blob WangSet XML
  function exportTiledTsx(baseName, tileSize) {
    const N = 1, E = 2, S = 4, W = 8, NE = 16, SE = 32, SW = 64, NW = 128;
    const wangLines = [];
    BLOB47_MASKS.forEach((m, idx) => {
      // Tiled wangid order: top, top-right, right, bottom-right, bottom, bottom-left, left, top-left
      const bits = [
        m & N ? 1 : 0,
        m & NE ? 1 : 0,
        m & E ? 1 : 0,
        m & SE ? 1 : 0,
        m & S ? 1 : 0,
        m & SW ? 1 : 0,
        m & W ? 1 : 0,
        m & NW ? 1 : 0,
      ];
      wangLines.push(`   <wangtile tileid="${idx}" wangid="${bits.join(',')}"/>`);
    });

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<tileset version="1.10" tiledversion="1.11.0" name="${baseName}" tilewidth="${tileSize}" tileheight="${tileSize}" tilecount="48" columns="12">
 <image source="${baseName}_blob47.png" width="${tileSize * 12}" height="${tileSize * 4}"/>
 <wangsets>
  <wangset name="${baseName}_blob" type="mixed" tile="-1">
   <wangcolor name="${baseName}" color="#38bdf8" tile="-1" probability="1"/>
${wangLines.join('\n')}
  </wangset>
 </wangsets>
</tileset>
`;
    return new Blob([xml], { type: 'application/xml;charset=utf-8' });
  }

  async function exportCompletePackZIP(baseName, atlas47, atlas16, mapImg, tileSize) {
    const enc = new TextEncoder();
    const entries = [
      { name: `${baseName}_blob47.png`, data: new Uint8Array(await (await exportPNG(atlas47.rgba, atlas47.w, atlas47.h)).arrayBuffer()) },
      { name: `${baseName}_wang16.png`, data: new Uint8Array(await (await exportPNG(atlas16.rgba, atlas16.w, atlas16.h)).arrayBuffer()) },
      { name: `${baseName}_preview_map.png`, data: new Uint8Array(await (await exportPNG(mapImg.rgba, mapImg.w, mapImg.h)).arrayBuffer()) },
      { name: `${baseName}_godot4.tres`, data: new Uint8Array(await exportGodotTileSetTres(baseName, tileSize).arrayBuffer()) },
      { name: `${baseName}_tiled.tsx`, data: new Uint8Array(await exportTiledTsx(baseName, tileSize).arrayBuffer()) },
      {
        name: 'README.txt',
        data: enc.encode(
          `AutoTile Forge — Complete 47-Tile Blob & 16-Tile Wang Pack (${baseName}, ${tileSize}x${tileSize}px)\n` +
            `- ${baseName}_blob47.png: Full 47-tile seamless Blob tileset (12x4 grid)\n` +
            `- ${baseName}_wang16.png: Compact 16-tile cardinal Wang tileset (4x4 grid)\n` +
            `- ${baseName}_godot4.tres: Godot 4 TileSet resource with all 47 peering bits pre-mapped\n` +
            `- ${baseName}_tiled.tsx: Tiled Editor XML tileset with mixed WangSet\n`
        ),
      },
    ];
    return buildZipBlob(entries);
  }

  AutoTileForge.exportPNG = exportPNG;
  AutoTileForge.exportGodotTileSetTres = exportGodotTileSetTres;
  AutoTileForge.exportTiledTsx = exportTiledTsx;
  AutoTileForge.exportCompletePackZIP = exportCompletePackZIP;
})(window);
