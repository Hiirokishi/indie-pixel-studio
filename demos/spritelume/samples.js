(function (global) {
  const SpriteLume = (global.SpriteLume = global.SpriteLume || {});

  function createGrid(size = 32) {
    const rgba = new Uint8ClampedArray(size * size * 4);
    const setPx = (x, y, hex) => {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || ix >= size || iy < 0 || iy >= size) return;
      const c = hex.replace('#', '');
      const r = parseInt(c.slice(0, 2), 16);
      const g = parseInt(c.slice(2, 4), 16);
      const b = parseInt(c.slice(4, 6), 16);
      const p = (iy * size + ix) * 4;
      rgba[p] = r;
      rgba[p + 1] = g;
      rgba[p + 2] = b;
      rgba[p + 3] = 255;
    };
    const fillRect = (x0, y0, w, h, hex) => {
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) setPx(x, y, hex);
      }
    };
    const fillDisc = (cx, cy, r, hex) => {
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) setPx(x, y, hex);
        }
      }
    };
    const addOutline = (outlineHex = '#14141c') => {
      const solid = new Uint8Array(size * size);
      for (let i = 0; i < size * size; i++) {
        if (rgba[i * 4 + 3] >= 128) solid[i] = 1;
      }
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const i = y * size + x;
          if (solid[i]) continue;
          if (
            (x > 0 && solid[i - 1]) ||
            (x < size - 1 && solid[i + 1]) ||
            (y > 0 && solid[i - size]) ||
            (y < size - 1 && solid[i + size])
          ) {
            setPx(x, y, outlineHex);
          }
        }
      }
    };
    return { rgba, setPx, fillRect, fillDisc, addOutline };
  }

  function makeKnight() {
    const g = createGrid(32);
    // Red plume
    g.fillDisc(15, 6, 3.2, '#b82520');
    g.fillDisc(13, 5, 2.2, '#eb4d3d');
    g.fillRect(15, 7, 3, 2, '#f59e0b');
    // Steel dome
    g.fillDisc(16, 15, 8.2, '#7d89a3');
    g.fillRect(8, 15, 17, 11, '#7d89a3');
    g.fillRect(10, 10, 12, 5, '#9aa8c4');
    g.fillRect(11, 11, 5, 3, '#cad4e8');
    // Dark lower cheek shade
    g.fillRect(8, 22, 17, 4, '#545e75');
    // Gold center crest & trim
    g.fillRect(15, 8, 2, 18, '#eab308');
    g.fillRect(15, 9, 1, 7, '#fde047');
    g.fillRect(8, 24, 17, 2, '#ca8a04');
    // Visor slit
    g.fillRect(10, 16, 13, 3, '#171923');
    g.fillRect(11, 17, 3, 1, '#38bdf8');
    g.fillRect(18, 17, 3, 1, '#38bdf8');
    // Breathing holes
    g.setPx(11, 21, '#262b38');
    g.setPx(13, 22, '#262b38');
    g.setPx(19, 21, '#262b38');
    g.setPx(21, 22, '#262b38');
    g.addOutline('#12141c');
    return { w: 32, h: 32, rgba: g.rgba };
  }

  function makeChest() {
    const g = createGrid(32);
    // Wooden body
    g.fillRect(5, 13, 22, 13, '#7c3f1d');
    g.fillRect(5, 10, 22, 5, '#9c5227');
    g.fillRect(7, 9, 18, 2, '#b86835');
    // Plank lines
    for (let y = 12; y <= 24; y += 3) {
      g.fillRect(6, y, 20, 1, '#572a12');
    }
    // Gold bands
    g.fillRect(5, 10, 3, 16, '#d97706');
    g.fillRect(24, 10, 3, 16, '#d97706');
    g.fillRect(5, 14, 22, 2, '#f59e0b');
    g.fillRect(6, 10, 1, 15, '#fde047');
    g.fillRect(25, 10, 1, 15, '#fde047');
    // Center lockplate
    g.fillRect(13, 13, 6, 7, '#cbd5e1');
    g.fillRect(14, 14, 4, 5, '#94a3b8');
    g.fillRect(15, 15, 2, 3, '#1e293b');
    g.addOutline('#160d09');
    return { w: 32, h: 32, rgba: g.rgba };
  }

  function makePotion() {
    const g = createGrid(32);
    // Cork
    g.fillRect(13, 4, 6, 4, '#b8763e');
    g.fillRect(14, 4, 3, 2, '#dda166');
    // Bottle neck & rim
    g.fillRect(12, 8, 8, 2, '#93c5fd');
    g.fillRect(13, 10, 6, 4, '#60a5fa');
    // Bulbous glass flask
    g.fillDisc(16, 20, 8.2, '#60a5fa');
    g.fillDisc(16, 20, 7.0, '#1e293b');
    // Glowing ruby potion liquid
    g.fillDisc(16, 21, 6.6, '#be123c');
    g.fillRect(10, 17, 13, 2, '#f43f5e');
    g.fillDisc(14, 21, 3.2, '#fb7185');
    // Specular glass highlight
    g.fillRect(11, 15, 2, 4, '#e0f2fe');
    g.setPx(12, 14, '#ffffff');
    g.addOutline('#0f172a');
    return { w: 32, h: 32, rgba: g.rgba };
  }

  function makeBrick() {
    const g = createGrid(32);
    // Seamless 32x32 dungeon stone brick tile
    g.fillRect(0, 0, 32, 32, '#2d3342');
    const stones = [
      [1, 1, 14, 9, '#576075', '#6e7991'],
      [17, 1, 14, 9, '#4c5468', '#636d85'],
      [1, 12, 7, 9, '#4e566b', '#67718a'],
      [10, 12, 13, 9, '#5c667d', '#76829c'],
      [25, 12, 6, 9, '#4a5266', '#5e6880'],
      [1, 23, 12, 8, '#535c70', '#69748c'],
      [15, 23, 16, 8, '#4d5569', '#646e87'],
    ];
    for (const [x, y, w, h, base, hi] of stones) {
      g.fillRect(x, y, w, h, base);
      g.fillRect(x, y, w, 2, hi);
      g.fillRect(x, y, 2, h, hi);
      g.fillRect(x + 1, y + h - 1, w - 1, 1, '#3b4254');
    }
    // Moss accents
    g.fillRect(4, 9, 5, 2, '#3f7d3a');
    g.fillRect(19, 20, 6, 2, '#4f9946');
    return { w: 32, h: 32, rgba: g.rgba };
  }

  function makeCrystal() {
    const g = createGrid(32);
    // Stone base
    g.fillRect(7, 23, 18, 5, '#475569');
    g.fillRect(9, 21, 14, 3, '#64748b');
    // Left crystal shard
    for (let y = 11; y <= 22; y++) {
      const w = Math.min(4, Math.floor((y - 9) / 2));
      g.fillRect(10 - Math.floor(w / 2), y, w, 1, y < 16 ? '#67e8f9' : '#0891b2');
    }
    // Right crystal shard
    for (let y = 12; y <= 22; y++) {
      const w = Math.min(4, Math.floor((y - 10) / 2));
      g.fillRect(21 - Math.floor(w / 2), y, w, 1, y < 17 ? '#a5f3fc' : '#0e7490');
    }
    // Tall center crystal
    for (let y = 5; y <= 23; y++) {
      const half = y < 11 ? Math.max(1, Math.floor((y - 4) / 2)) : 4;
      g.fillRect(16 - half, y, half, 1, '#67e8f9');
      g.fillRect(16, y, half, 1, '#06b6d4');
      if (y > 7 && y < 18) g.setPx(14, y, '#ecfeff');
    }
    g.addOutline('#08131f');
    return { w: 32, h: 32, rgba: g.rgba };
  }

  function makeCrate() {
    const g = createGrid(32);
    g.fillRect(4, 4, 24, 24, '#475569');
    g.fillRect(6, 6, 20, 20, '#334155');
    // Diagonal brace
    for (let i = 0; i < 18; i++) {
      g.fillRect(7 + i, 7 + i, 2, 2, '#64748b');
      g.fillRect(23 - i, 7 + i, 2, 2, '#64748b');
    }
    // Corner rivets & top highlight
    g.fillRect(4, 4, 24, 2, '#94a3b8');
    g.fillRect(4, 4, 2, 24, '#94a3b8');
    g.fillRect(5, 5, 2, 2, '#e2e8f0');
    g.fillRect(25, 5, 2, 2, '#e2e8f0');
    g.fillRect(5, 25, 2, 2, '#e2e8f0');
    g.fillRect(25, 25, 2, 2, '#e2e8f0');
    // Glowing amber status bar
    g.fillRect(12, 15, 8, 2, '#f59e0b');
    g.fillRect(14, 15, 4, 2, '#fde047');
    g.addOutline('#0f172a');
    return { w: 32, h: 32, rgba: g.rgba };
  }

  SpriteLume.SAMPLES = [
    { id: 'knight', name: 'Knight Helm', demoFree: true, build: makeKnight },
    { id: 'chest', name: 'Treasure Chest', demoFree: true, build: makeChest },
    { id: 'potion', name: 'Ruby Potion', demoFree: true, build: makePotion },
    { id: 'brick', name: 'Dungeon Brick', demoFree: false, build: makeBrick },
    { id: 'crystal', name: 'Arcane Crystal', demoFree: false, build: makeCrystal },
    { id: 'crate', name: 'Sci-Fi Crate', demoFree: false, build: makeCrate },
  ];
})(window);
