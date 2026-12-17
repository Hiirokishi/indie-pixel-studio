(function (global) {
  const SpriteLume = (global.SpriteLume = global.SpriteLume || {});

  /**
   * Computes 2D Euclidean Distance Transform (squared distance to nearest transparent pixel)
   * using two-pass chamfer/exact distance approximation for clean 3D sprite beveling.
   */
  function computeAlphaDistance(rgba, w, h) {
    const n = w * h;
    const dist = new Float32Array(n);
    const INF = 1e6;
    for (let i = 0; i < n; i++) {
      dist[i] = rgba[i * 4 + 3] >= 128 ? INF : 0;
    }

    // Forward pass
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (dist[i] === 0) continue;
        let d = dist[i];
        if (x > 0) d = Math.min(d, dist[i - 1] + 1);
        if (y > 0) d = Math.min(d, dist[i - w] + 1);
        if (x > 0 && y > 0) d = Math.min(d, dist[i - w - 1] + 1.4142);
        if (x < w - 1 && y > 0) d = Math.min(d, dist[i - w + 1] + 1.4142);
        dist[i] = d;
      }
    }

    // Backward pass
    for (let y = h - 1; y >= 0; y--) {
      for (let x = w - 1; x >= 0; x--) {
        const i = y * w + x;
        if (dist[i] === 0) continue;
        let d = dist[i];
        if (x < w - 1) d = Math.min(d, dist[i + 1] + 1);
        if (y < h - 1) d = Math.min(d, dist[i + w] + 1);
        if (x < w - 1 && y < h - 1) d = Math.min(d, dist[i + w + 1] + 1.4142);
        if (x > 0 && y < h - 1) d = Math.min(d, dist[i + w - 1] + 1.4142);
        dist[i] = d;
      }
    }

    return dist;
  }

  function boxBlurMasked(src, mask, w, h, passes) {
    let cur = new Float32Array(src);
    let next = new Float32Array(src.length);
    for (let p = 0; p < passes; p++) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (!mask[i]) {
            next[i] = 0;
            continue;
          }
          let sum = 0;
          let count = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              if (nx < 0 || nx >= w) continue;
              const ni = ny * w + nx;
              if (mask[ni]) {
                sum += cur[ni];
                count++;
              } else {
                count++; // edge contributes 0 height so bevel slopes naturally
              }
            }
          }
          next[i] = count > 0 ? sum / count : cur[i];
        }
      }
      const tmp = cur;
      cur = next;
      next = tmp;
    }
    return cur;
  }

  /**
   * Generates Normal Map (_n), Height Map (_h), and Specular Map (_s) from diffuse RGBA.
   */
  function generateSurfaceMaps(rgba, w, h, cfg) {
    const n = w * h;
    const mask = new Uint8Array(n);
    const luma = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      const p = i * 4;
      if (rgba[p + 3] >= 128) {
        mask[i] = 1;
        luma[i] = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) / 255;
      }
    }

    const dist = computeAlphaDistance(rgba, w, h);
    const bevelW = Math.max(1, cfg.bevelWidth || 6);
    const rawHeight = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      if (!mask[i]) continue;
      const dNorm = Math.min(1, dist[i] / bevelW);
      let bevel = dNorm;
      if (cfg.bevelCurve === 'smooth') {
        bevel = Math.sqrt(Math.max(0, 1 - (1 - dNorm) * (1 - dNorm))); // spherical dome profile
      } else if (cfg.bevelCurve === 'chiseled') {
        bevel = Math.min(1, dNorm * 1.45);
      }
      const detail = luma[i] * cfg.detailWeight;
      rawHeight[i] = Math.min(1.5, bevel * (1 - cfg.detailWeight * 0.4) + detail);
    }

    const smoothPasses = Math.max(0, Math.min(4, Math.round(cfg.smoothness || 0)));
    const height = smoothPasses > 0 ? boxBlurMasked(rawHeight, mask, w, h, smoothPasses) : rawHeight;

    const normalRgba = new Uint8ClampedArray(n * 4);
    const heightRgba = new Uint8ClampedArray(n * 4);
    const specularRgba = new Uint8ClampedArray(n * 4);

    const sampleH = (x, y) => {
      const cx = Math.max(0, Math.min(w - 1, x));
      const cy = Math.max(0, Math.min(h - 1, y));
      return height[cy * w + cx];
    };

    const strength = cfg.strength ?? 3.2;
    const xSign = cfg.invertX ? -1 : 1;
    const ySign = cfg.invertY ? -1 : 1;
    const quantSteps = cfg.normalSteps || 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const p = i * 4;
        if (!mask[i]) continue;

        // Sobel gradient over height field
        const tl = sampleH(x - 1, y - 1);
        const t = sampleH(x, y - 1);
        const tr = sampleH(x + 1, y - 1);
        const l = sampleH(x - 1, y);
        const r = sampleH(x + 1, y);
        const bl = sampleH(x - 1, y + 1);
        const b = sampleH(x, y + 1);
        const br = sampleH(x + 1, y + 1);

        const gx = (tr + 2 * r + br - (tl + 2 * l + bl)) * 0.25;
        const gy = (bl + 2 * b + br - (tl + 2 * t + tr)) * 0.25;

        let nx = -gx * strength * xSign;
        let ny = -gy * strength * ySign;
        let nz = 1.0;

        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len;
        ny /= len;
        nz /= len;

        if (quantSteps >= 3) {
          nx = Math.round(nx * quantSteps) / quantSteps;
          ny = Math.round(ny * quantSteps) / quantSteps;
          const qLen = Math.hypot(nx, ny, nz) || 1;
          nx /= qLen;
          ny /= qLen;
          nz /= qLen;
        }

        normalRgba[p] = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
        normalRgba[p + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
        normalRgba[p + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)));
        normalRgba[p + 3] = 255;

        const hv = Math.max(0, Math.min(255, Math.round(height[i] * 220)));
        heightRgba[p] = hv;
        heightRgba[p + 1] = hv;
        heightRgba[p + 2] = hv;
        heightRgba[p + 3] = 255;

        // Specular mask: bright highlights + bevel ridges
        const slope = Math.min(1, Math.hypot(gx, gy) * 2.2);
        const rawSpec = Math.max(0, (luma[i] - cfg.specThreshold) / Math.max(0.05, 1 - cfg.specThreshold));
        const sv = Math.max(0, Math.min(255, Math.round((rawSpec * 0.8 + slope * 0.25) * cfg.specIntensity * 255)));
        specularRgba[p] = sv;
        specularRgba[p + 1] = sv;
        specularRgba[p + 2] = sv;
        specularRgba[p + 3] = 255;
      }
    }

    return { normalRgba, heightRgba, specularRgba };
  }

  SpriteLume.generateSurfaceMaps = generateSurfaceMaps;
})(window);
