(function (global) {
  const AutoTileForge = (global.AutoTileForge = global.AutoTileForge || {});

  // 5-color ramp order: [0]=outline, [1]=deepShadow, [2]=coreMid, [3]=rimLight, [4]=topCap
  const BIOMES = [
    {
      id: 'grass',
      name: 'Lush Grass & Dirt',
      demoFree: true,
      pattern: 'dirt',
      colors: ['#16131c', '#57362b', '#87573f', '#b37b56', '#4dc22d'],
      capHighlight: '#9ef03a',
    },
    {
      id: 'dungeon',
      name: 'Dungeon Cobble',
      demoFree: true,
      pattern: 'brick',
      colors: ['#11131c', '#33394d', '#505975', '#7b87ab', '#a4b1d4'],
      capHighlight: '#c6d1ed',
    },
    {
      id: 'snow',
      name: 'Frozen Snow & Ice',
      demoFree: true,
      pattern: 'ice',
      colors: ['#111a2b', '#27466e', '#3c6ea3', '#68b2e3', '#e0f7ff'],
      capHighlight: '#ffffff',
    },
    {
      id: 'magma',
      name: 'Volcanic Magma',
      demoFree: false,
      pattern: 'magma',
      colors: ['#120b10', '#2b1c24', '#472d38', '#d94826', '#ffb732'],
      capHighlight: '#fff1a8',
    },
    {
      id: 'cyber',
      name: 'Cyber Neon Grid',
      demoFree: false,
      pattern: 'cyber',
      colors: ['#090c17', '#172038', '#243459', '#0ea5e9', '#67e8f9'],
      capHighlight: '#ecfeff',
    },
    {
      id: 'desert',
      name: 'Desert Sandstone',
      demoFree: false,
      pattern: 'strata',
      colors: ['#1f1410', '#7a4526', '#b86d37', '#e69f53', '#ffd67a'],
      capHighlight: '#fff3ba',
    },
    {
      id: 'swamp',
      name: 'Toxic Swamp Ruin',
      demoFree: false,
      pattern: 'brick',
      colors: ['#0c1711', '#213b2c', '#365e41', '#549c48', '#a3e635'],
      capHighlight: '#ecfccb',
    },
    {
      id: 'wood',
      name: 'Timber Planks',
      demoFree: false,
      pattern: 'wood',
      colors: ['#170d08', '#522c19', '#7d4726', '#ad6a3b', '#d9995b'],
      capHighlight: '#f5c78e',
    },
  ];

  const BIOME_BY_ID = Object.fromEntries(BIOMES.map((b) => [b.id, b]));

  const BAYER_4X4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  function hexToRgb(hex) {
    const c = (hex || '#ffffff').trim().replace('#', '');
    if (c.length === 3) {
      return [parseInt(c[0] + c[0], 16), parseInt(c[1] + c[1], 16), parseInt(c[2] + c[2], 16)];
    }
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
  }

  AutoTileForge.BIOMES = BIOMES;
  AutoTileForge.BIOME_BY_ID = BIOME_BY_ID;
  AutoTileForge.BAYER_4X4 = BAYER_4X4;
  AutoTileForge.hexToRgb = hexToRgb;
})(window);
