(function (global) {
  const SpriteLume = (global.SpriteLume = global.SpriteLume || {});

  function hexToRgbNorm(hex) {
    const c = (hex || '#ffffff').replace('#', '');
    return [
      parseInt(c.slice(0, 2), 16) / 255,
      parseInt(c.slice(2, 4), 16) / 255,
      parseInt(c.slice(4, 6), 16) / 255,
    ];
  }

  /**
   * Renders dynamically lit pixel sprite using Blinn-Phong + optional cel-shading bands & rim light.
   * Lights have normalized sprite coordinates x, y in [0, 1] and height z in [0.05, 0.8].
   */
  function renderLitSprite(diffuseRgba, normalRgba, specularRgba, w, h, lighting) {
    const out = new Uint8ClampedArray(w * h * 4);
    const ambRgb = hexToRgbNorm(lighting.ambientColor || '#2b3354');
    const ambStrength = lighting.ambientStrength ?? 0.28;
    const shininess = lighting.shininess ?? 28;
    const rimStrength = lighting.rimStrength ?? 0.25;
    const celBands = lighting.celBands || 0;

    const activeLights = (lighting.lights || [])
      .filter((l) => l.enabled)
      .map((l) => ({
        x: l.x * w,
        y: l.y * h,
        z: (l.z ?? 0.28) * Math.max(w, h),
        rgb: hexToRgbNorm(l.color),
        intensity: l.intensity ?? 1.4,
        radius: (l.radius ?? 1.6) * Math.max(w, h),
      }));

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const p = i * 4;
        if (diffuseRgba[p + 3] < 128) continue;

        const dr = diffuseRgba[p] / 255;
        const dg = diffuseRgba[p + 1] / 255;
        const db = diffuseRgba[p + 2] / 255;

        const nx = (normalRgba[p] / 255) * 2 - 1;
        const ny = (normalRgba[p + 1] / 255) * 2 - 1;
        const nz = (normalRgba[p + 2] / 255) * 2 - 1;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        const nnx = nx / nLen;
        const nny = ny / nLen;
        const nnz = nz / nLen;

        const specMask = specularRgba[p] / 255;

        let lr = ambRgb[0] * ambStrength;
        let lg = ambRgb[1] * ambStrength;
        let lb = ambRgb[2] * ambStrength;
        let sr = 0;
        let sg = 0;
        let sb = 0;

        for (const light of activeLights) {
          const dx = light.x - x;
          const dy = light.y - y;
          const dz = light.z;
          const dist = Math.hypot(dx, dy, dz) || 1;
          const lx = dx / dist;
          const ly = dy / dist;
          const lz = dz / dist;

          const atten = Math.max(0, 1 - Math.pow(dist / Math.max(1, light.radius), 1.6));
          let ndotl = Math.max(0, nnx * lx + nny * ly + nnz * lz);
          if (celBands >= 2) {
            ndotl = Math.ceil(ndotl * celBands) / celBands;
          }

          const diff = ndotl * light.intensity * atten;
          lr += light.rgb[0] * diff;
          lg += light.rgb[1] * diff;
          lb += light.rgb[2] * diff;

          // Blinn-Phong half vector with view=(0,0,1)
          const hx = lx;
          const hy = ly;
          const hz = lz + 1;
          const hLen = Math.hypot(hx, hy, hz) || 1;
          const ndoth = Math.max(0, (nnx * hx + nny * hy + nnz * hz) / hLen);
          let spec = Math.pow(ndoth, shininess) * specMask * light.intensity * atten;
          if (celBands >= 2) {
            spec = spec > 0.28 ? 0.85 : 0;
          }
          sr += light.rgb[0] * spec;
          sg += light.rgb[1] * spec;
          sb += light.rgb[2] * spec;
        }

        // Subtle rim highlight on grazing edges
        if (rimStrength > 0) {
          const rim = Math.pow(Math.max(0, 1 - Math.abs(nnz)), 2.2) * rimStrength;
          lr += rim * 0.7;
          lg += rim * 0.85;
          lb += rim;
        }

        out[p] = Math.max(0, Math.min(255, Math.round((dr * lr + sr) * 255)));
        out[p + 1] = Math.max(0, Math.min(255, Math.round((dg * lg + sg) * 255)));
        out[p + 2] = Math.max(0, Math.min(255, Math.round((db * lb + sb) * 255)));
        out[p + 3] = 255;
      }
    }

    return out;
  }

  SpriteLume.renderLitSprite = renderLitSprite;
})(window);
