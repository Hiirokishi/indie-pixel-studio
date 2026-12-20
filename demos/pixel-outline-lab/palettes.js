(function (global) {
  const PixelFX = (global.PixelFX = global.PixelFX || {});

  // Curated indie pixel-art color palettes ordered from dark/outer edge to bright/hot core.
  const PALETTES = {
  fireball: {
    id: 'fireball',
    name: 'Inferno Fire',
    colors: ['#1a0b16', '#5e1424', '#b82520', '#eb5b25', '#ff9e2c', '#ffe46b', '#fffbe6'],
  },
  arcane: {
    id: 'arcane',
    name: 'Arcane Violet',
    colors: ['#140a24', '#38155e', '#6f24ab', '#ad45e8', '#df85ff', '#f7cfff', '#ffffff'],
  },
  cyber: {
    id: 'cyber',
    name: 'Cyber Neon',
    colors: ['#0c0a21', '#261452', '#9e1c76', '#f72585', '#4cc9f0', '#a6f6ff', '#ffffff'],
  },
  toxic: {
    id: 'toxic',
    name: 'Toxic Acid',
    colors: ['#0b1a12', '#173d21', '#287a2e', '#4dc22d', '#9ef03a', '#e2ff8f', '#fcffe0'],
  },
  frost: {
    id: 'frost',
    name: 'Glacial Frost',
    colors: ['#0b1526', '#17355c', '#26689e', '#3aa8d8', '#7ee3f7', '#d1fbff', '#ffffff'],
  },
  solar: {
    id: 'solar',
    name: 'Solar Gold',
    colors: ['#1f100a', '#592912', '#9c4e16', '#e08b1f', '#ffd038', '#fff29c', '#ffffff'],
  },
  crimson: {
    id: 'crimson',
    name: 'Crimson Blood',
    colors: ['#14050a', '#420a15', '#781221', '#b51f2d', '#e64545', '#ff8f82', '#ffd9d4'],
  },
  ectoplasm: {
    id: 'ectoplasm',
    name: 'Ecto Ghost',
    colors: ['#08171c', '#123942', '#1b6b68', '#2eb598', '#73f0c4', '#c7ffeb', '#f5fffb'],
  },
  pico8: {
    id: 'pico8',
    name: 'PICO-8 Classic',
    colors: ['#1d2b53', '#7e2553', '#ab5236', '#ff004d', '#ffa300', '#ffec27', '#fff1e8'],
  },
  dmg: {
    id: 'dmg',
    name: 'GameBoy DMG',
    colors: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  },
  endesga: {
    id: 'endesga',
    name: 'Endesga Ember',
    colors: ['#181425', '#3e2731', '#733e39', '#b86f50', '#e4a672', '#feae34', '#fee761', '#ffffff'],
  },
  sweetie16: {
    id: 'sweetie16',
    name: 'Sweetie 16 Mix',
    colors: ['#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75', '#a7f070', '#73eff7', '#f4f4f4'],
  },
  pastel: {
    id: 'pastel',
    name: 'Starlight Pastel',
    colors: ['#231942', '#5e548e', '#9f86c0', '#e0b1cb', '#ffcad4', '#fff1e6'],
  },
  monochrome: {
    id: 'monochrome',
    name: 'Ink & Bone',
    colors: ['#0c0d10', '#2b2e38', '#5b6173', '#9aa2b8', '#d5dae6', '#ffffff'],
  },
};

  const PALETTE_LIST = Object.values(PALETTES);

// 4x4 Bayer ordered dithering matrix normalized to [-0.5, 0.5]
const BAYER_4X4 = [
  [ 0 / 16 - 0.5,  8 / 16 - 0.5,  2 / 16 - 0.5, 10 / 16 - 0.5],
  [12 / 16 - 0.5,  4 / 16 - 0.5, 14 / 16 - 0.5,  6 / 16 - 0.5],
  [ 3 / 16 - 0.5, 11 / 16 - 0.5,  1 / 16 - 0.5,  9 / 16 - 0.5],
  [15 / 16 - 0.5,  7 / 16 - 0.5, 13 / 16 - 0.5,  5 / 16 - 0.5],
];

  function hexToRgb(hex) {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [255, 255, 255];
}

  function parseCustomPalette(str) {
  if (!str) return null;
  const parts = str
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => /^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(s))
    .map((s) => (s.startsWith('#') ? s : '#' + s));
  return parts.length >= 2 ? parts : null;
}

  function getPaletteRgb(paletteId, customHexStr = '') {
  if (paletteId === 'custom') {
    const parsed = parseCustomPalette(customHexStr);
    if (parsed) return parsed.map(hexToRgb);
  }
  const pal = PALETTES[paletteId] || PALETTES.fireball;
  return pal.colors.map(hexToRgb);
}

/**
 * Maps a normalized intensity t in [0, 1] onto an ordered dark->bright palette ramp,
 * optionally applying 4x4 Bayer ordered dithering at integer pixel coordinates (x, y).
 */
  function samplePalette(rampRgb, t, x, y, dither = false, ditherStrength = 0.65) {
  const len = rampRgb.length;
  if (len === 0) return [255, 255, 255];
  if (len === 1) return rampRgb[0];
  const clamped = Math.max(0, Math.min(1, t));
  let scaled = clamped * (len - 1);
  if (dither) {
    const threshold = BAYER_4X4[y & 3][x & 3];
    scaled += threshold * ditherStrength;
  }
  const idx = Math.max(0, Math.min(len - 1, Math.round(scaled)));
  return rampRgb[idx];
  }

  PixelFX.PALETTES = PALETTES;
  PixelFX.PALETTE_LIST = PALETTE_LIST;
  PixelFX.hexToRgb = hexToRgb;
  PixelFX.parseCustomPalette = parseCustomPalette;
  PixelFX.getPaletteRgb = getPaletteRgb;
  PixelFX.samplePalette = samplePalette;
})(window);
