(function (global) {
  const PixelFX = (global.PixelFX = global.PixelFX || {});
  const { getPaletteRgb, samplePalette } = PixelFX;

  const VFX_CATALOG = [
  // Combat
  { id: 'explosion', name: 'Fireball Explosion', category: 'Combat', loop: false, defaultPalette: 'fireball', defaultFrames: 12, defaultFps: 14, demoFree: true },
  { id: 'slash', name: 'Sword Slash', category: 'Combat', loop: false, defaultPalette: 'cyber', defaultFrames: 8, defaultFps: 18, demoFree: true },
  { id: 'impact', name: 'Hit Impact', category: 'Combat', loop: false, defaultPalette: 'solar', defaultFrames: 8, defaultFps: 18, demoFree: true },
  { id: 'laser', name: 'Laser Beam', category: 'Combat', loop: false, defaultPalette: 'cyber', defaultFrames: 10, defaultFps: 16, demoFree: false },
  { id: 'shockwave', name: 'Shockwave Ring', category: 'Combat', loop: false, defaultPalette: 'frost', defaultFrames: 10, defaultFps: 16, demoFree: false },
  { id: 'blood', name: 'Slime / Blood Splat', category: 'Combat', loop: false, defaultPalette: 'crimson', defaultFrames: 10, defaultFps: 14, demoFree: false },

  // Magic
  { id: 'lightning', name: 'Lightning Bolt', category: 'Magic', loop: false, defaultPalette: 'cyber', defaultFrames: 10, defaultFps: 16, demoFree: false },
  { id: 'portal', name: 'Magic Portal', category: 'Magic', loop: true, defaultPalette: 'arcane', defaultFrames: 12, defaultFps: 12, demoFree: false },
  { id: 'heal', name: 'Healing Aura', category: 'Magic', loop: true, defaultPalette: 'ectoplasm', defaultFrames: 12, defaultFps: 10, demoFree: false },
  { id: 'frost', name: 'Frost Shatter', category: 'Magic', loop: false, defaultPalette: 'frost', defaultFrames: 12, defaultFps: 14, demoFree: false },
  { id: 'poison', name: 'Poison Bubbles', category: 'Magic', loop: true, defaultPalette: 'toxic', defaultFrames: 12, defaultFps: 10, demoFree: false },
  { id: 'sparkle', name: 'Loot Sparkle', category: 'Magic', loop: true, defaultPalette: 'solar', defaultFrames: 10, defaultFps: 10, demoFree: false },

  // Environment
  { id: 'campfire', name: 'Campfire Flame', category: 'Environment', loop: true, defaultPalette: 'fireball', defaultFrames: 10, defaultFps: 12, demoFree: true },
  { id: 'smoke', name: 'Smoke Plume', category: 'Environment', loop: false, defaultPalette: 'monochrome', defaultFrames: 12, defaultFps: 12, demoFree: false },
  { id: 'splash', name: 'Water Splash', category: 'Environment', loop: false, defaultPalette: 'frost', defaultFrames: 10, defaultFps: 14, demoFree: false },
  { id: 'dust', name: 'Dash / Jump Dust', category: 'Environment', loop: false, defaultPalette: 'endesga', defaultFrames: 9, defaultFps: 15, demoFree: false },
];

  const VFX_BY_ID = Object.fromEntries(VFX_CATALOG.map((v) => [v.id, v]));

function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x, y, seed) {
  return (
    valueNoise2D(x, y, seed) * 0.65 +
    valueNoise2D(x * 2.1 + 7.3, y * 2.1 - 3.1, seed + 17) * 0.35
  );
}

class ScalarBuffer {
  constructor(size) {
    this.size = size;
    this.heat = new Float32Array(size * size);
  }

  stampMax(x, y, val) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.size || iy < 0 || iy >= this.size) return;
    const idx = iy * this.size + ix;
    if (val > this.heat[idx]) this.heat[idx] = val;
  }

  addHeat(x, y, val) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.size || iy < 0 || iy >= this.size) return;
    const idx = iy * this.size + ix;
    this.heat[idx] = Math.min(1.35, this.heat[idx] + val);
  }

  drawDisc(cx, cy, r, centerVal, edgeVal = 0.12, additive = false) {
    if (r <= 0.3) return;
    const minX = Math.max(0, Math.floor(cx - r - 1));
    const maxX = Math.min(this.size - 1, Math.ceil(cx + r + 1));
    const minY = Math.max(0, Math.floor(cy - r - 1));
    const maxY = Math.min(this.size - 1, Math.ceil(cy + r + 1));
    const r2 = r * r;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 <= r2) {
          const d = Math.sqrt(d2) / r;
          const v = edgeVal + (centerVal - edgeVal) * (1 - d * d);
          const idx = y * this.size + x;
          if (additive) {
            this.heat[idx] = Math.min(1.35, this.heat[idx] + v * 0.72);
          } else if (v > this.heat[idx]) {
            this.heat[idx] = v;
          }
        }
      }
    }
  }

  drawNoisyPuff(cx, cy, r, val, erosion, seed, noiseScale = 0.28) {
    if (r <= 0.4) return;
    const minX = Math.max(0, Math.floor(cx - r - 2));
    const maxX = Math.min(this.size - 1, Math.ceil(cx + r + 2));
    const minY = Math.max(0, Math.floor(cy - r - 2));
    const maxY = Math.min(this.size - 1, Math.ceil(cy + r + 2));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const n = fbm2D(x * noiseScale, y * noiseScale, seed);
        const effectiveDist = dist / r + (n - 0.5) * 0.65;
        if (effectiveDist < 1.0 - erosion) {
          const radial = Math.max(0, 1 - effectiveDist / Math.max(0.15, 1 - erosion));
          const pixelVal = val * (0.35 + 0.65 * radial);
          const idx = y * this.size + x;
          if (pixelVal > this.heat[idx]) this.heat[idx] = pixelVal;
        }
      }
    }
  }

  drawRing(cx, cy, r, thickness, val, seed = 1, jitter = 0) {
    if (r <= 0.4 || thickness <= 0.2) return;
    const outer = r + thickness * 0.5 + 2;
    const minX = Math.max(0, Math.floor(cx - outer));
    const maxX = Math.min(this.size - 1, Math.ceil(cx + outer));
    const minY = Math.max(0, Math.floor(cy - outer));
    const maxY = Math.min(this.size - 1, Math.ceil(cy + outer));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const n = jitter > 0 ? (valueNoise2D(x * 0.35, y * 0.35, seed) - 0.5) * jitter : 0;
        const delta = Math.abs(dist - (r + n));
        if (delta <= thickness * 0.5) {
          const falloff = 1 - delta / (thickness * 0.5 + 0.001);
          const pv = val * (0.45 + 0.55 * falloff);
          const idx = y * this.size + x;
          if (pv > this.heat[idx]) this.heat[idx] = pv;
        }
      }
    }
  }

  drawLine(x0, y0, x1, y1, thickness, valStart, valEnd = valStart) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x0 + (x1 - x0) * t;
      const py = y0 + (y1 - y0) * t;
      const v = valStart + (valEnd - valStart) * t;
      if (thickness <= 1.05) {
        this.stampMax(px, py, v);
      } else {
        this.drawDisc(px, py, thickness * 0.5, v, v * 0.55, false);
      }
    }
  }

  drawStar(cx, cy, armLen, val) {
    this.drawDisc(cx, cy, Math.max(1.1, armLen * 0.28), val, val * 0.7);
    if (armLen >= 1.5) {
      this.drawLine(cx - armLen, cy, cx + armLen, cy, 1, val * 0.7, val * 0.7);
      this.drawLine(cx, cy - armLen, cx, cy + armLen, 1, val * 0.7, val * 0.7);
      this.drawLine(cx - armLen * 0.5, cy, cx + armLen * 0.5, cy, 1.3, val, val);
      this.drawLine(cx, cy - armLen * 0.5, cx, cy + armLen * 0.5, 1.3, val, val);
    }
  }
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

function easeOutQuad(t) {
  return 1 - (1 - clamp01(t)) * (1 - clamp01(t));
}

function generateFrameBuffer(config, frameIndex) {
  const { vfx, size, frames, seed, scale, intensity, chaos } = config;
  const buf = new ScalarBuffer(size);
  const cx = (size - 1) * 0.5;
  const cy = (size - 1) * 0.5;
  const unit = size / 32; // calibrated around 32x32 baseline
  const t = frames > 1 ? frameIndex / (frames - 1) : 0;
  const loopPhase = (frameIndex / frames) * Math.PI * 2;
  const rng = mulberry32(seed * 7919 + 13);

  switch (vfx) {
    case 'explosion': {
      // Punchy multi-puff fireball: bright flash -> billowing core -> eroding embers
      const puffCount = Math.round(7 * intensity);
      const puffs = [];
      for (let i = 0; i < puffCount; i++) {
        const ang = (i / puffCount) * Math.PI * 2 + (rng() - 0.5) * 0.9;
        const dist = (i === 0 ? 0 : (0.14 + rng() * 0.24) * size * scale);
        puffs.push({
          ang,
          dist,
          rBase: (i === 0 ? 0.28 : 0.14 + rng() * 0.11) * size * scale,
          delay: i === 0 ? 0 : rng() * 0.16,
          spin: (rng() - 0.5) * 0.4,
        });
      }

      // Flash ring in early frames
      if (t < 0.38) {
        const rt = t / 0.38;
        buf.drawRing(cx, cy, (3 + rt * 11 * scale) * unit, Math.max(1, 2.2 * (1 - rt) * unit), 0.95 * (1 - rt * 0.5));
      }

      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        const lt = clamp01((t - p.delay) / (1 - p.delay));
        if (lt <= 0) continue;
        const grow = easeOutCubic(Math.min(1, lt * 2.1));
        const px = cx + Math.cos(p.ang + lt * p.spin) * p.dist * easeOutQuad(lt);
        const py = cy + Math.sin(p.ang + lt * p.spin) * p.dist * easeOutQuad(lt) - lt * 2.2 * unit;
        const r = p.rBase * (0.45 + 0.8 * grow);
        const erosion = Math.max(0, (lt - 0.32) / 0.68) * 0.88;
        const heat = (1 - lt * 0.72) * (i === 0 ? 1.15 : 0.95);
        buf.drawNoisyPuff(px, py, r, heat, erosion, seed + i * 31 + Math.floor(lt * 4), 0.26 / unit * (0.7 + chaos * 0.4));
      }

      // Hot sparks flying outward
      const sparkCount = Math.round(10 * intensity);
      for (let s = 0; s < sparkCount; s++) {
        const sang = rng() * Math.PI * 2;
        const spd = (0.35 + rng() * 0.55) * size * 0.52 * scale;
        const st = clamp01(t * (1.1 + rng() * 0.3));
        if (st > 0.05 && st < 0.95) {
          const sx = cx + Math.cos(sang) * spd * easeOutQuad(st);
          const sy = cy + Math.sin(sang) * spd * easeOutQuad(st) + st * st * 3.5 * unit;
          const tailX = sx - Math.cos(sang) * 2.0 * unit * (1 - st);
          const tailY = sy - Math.sin(sang) * 2.0 * unit * (1 - st);
          buf.drawLine(tailX, tailY, sx, sy, Math.max(1, 1.1 * unit), 1.0 - st * 0.5, 0.4);
        }
      }
      break;
    }

    case 'slash': {
      // Dynamic tapered crescent blade arc with trailing energy sparks
      const startAng = -Math.PI * 0.78 + ((seed % 7) - 3) * 0.08;
      const sweep = Math.PI * 1.32;
      const headProgress = easeOutCubic(Math.min(1, t * 1.75));
      const tailProgress = easeOutQuad(Math.max(0, (t - 0.16) / 0.84));
      const curStart = startAng + sweep * tailProgress;
      const curEnd = startAng + sweep * headProgress;
      const outerR = 11.5 * unit * scale;
      const maxWidth = 4.6 * unit * scale * (1 - t * 0.45);

      if (curEnd > curStart + 0.02) {
        const steps = Math.max(24, Math.round(48 * unit));
        for (let i = 0; i <= steps; i++) {
          const f = i / steps;
          const ang = curStart + (curEnd - curStart) * f;
          const taper = Math.sin(f * Math.PI) * Math.pow(f, 0.55);
          const w = Math.max(0.6, maxWidth * taper);
          const rMid = outerR - w * 0.35;
          const px = cx + Math.cos(ang) * rMid;
          const py = cy + Math.sin(ang) * rMid;
          const heat = (0.45 + 0.65 * Math.pow(f, 0.8)) * (1 - t * 0.45);
          buf.drawDisc(px, py, w * 0.52, heat, heat * 0.32);
        }
      }

      // Edge sparks along tip
      const tipAng = curEnd;
      const tipX = cx + Math.cos(tipAng) * outerR;
      const tipY = cy + Math.sin(tipAng) * outerR;
      if (t < 0.75) {
        buf.drawStar(tipX, tipY, 3.2 * unit * (1 - t), 1.1);
      }
      const sparkCount = Math.round(6 * intensity);
      for (let i = 0; i < sparkCount; i++) {
        const sAng = startAng + sweep * (0.2 + rng() * 0.75);
        const st = clamp01((t - 0.1 - i * 0.05) * 1.6);
        if (st > 0 && st < 1) {
          const r = outerR + (rng() - 0.3) * 4 * unit + st * 3.5 * unit * chaos;
          buf.stampMax(cx + Math.cos(sAng) * r, cy + Math.sin(sAng) * r, 0.9 * (1 - st));
        }
      }
      break;
    }

    case 'impact': {
      // Crisp comic/anime hit-spark: central star flash + radial spikes + ring
      const flash = t < 0.45 ? 1 - t * 0.35 : Math.max(0, 1 - (t - 0.45) / 0.55);
      if (t < 0.55) {
        const starLen = (3.5 + (1 - t / 0.55) * 8.5) * unit * scale;
        buf.drawStar(cx, cy, starLen, 1.15 * flash);
      }
      if (t < 0.7) {
        const rt = t / 0.7;
        buf.drawRing(cx, cy, (2 + easeOutCubic(rt) * 10.5 * scale) * unit, Math.max(1, 2.2 * (1 - rt) * unit), 0.95 * (1 - rt * 0.4));
      }
      const spikes = Math.round(9 * intensity);
      for (let i = 0; i < spikes; i++) {
        const ang = (i / spikes) * Math.PI * 2 + (rng() - 0.5) * 0.35;
        const inner = (1.5 + easeOutCubic(t) * 9.5) * unit * scale;
        const len = (5.5 - t * 4.5) * unit * scale * (0.7 + rng() * 0.5);
        if (len > 0.6 && t < 0.92) {
          const x0 = cx + Math.cos(ang) * inner;
          const y0 = cy + Math.sin(ang) * inner;
          const x1 = cx + Math.cos(ang) * (inner + len);
          const y1 = cy + Math.sin(ang) * (inner + len);
          buf.drawLine(x0, y0, x1, y1, Math.max(1, 1.4 * (1 - t * 0.6) * unit), 1.05 * (1 - t * 0.5), 0.35);
        }
      }
      break;
    }

    case 'campfire': {
      // Seamless looping rising flame tongues + floating embers
      const baseY = cy + 7.5 * unit;
      const tongues = Math.round(5 * intensity);
      for (let i = 0; i < tongues; i++) {
        const phaseOffset = i / tongues;
        const phase = (frameIndex / frames + phaseOffset) % 1;
        const sway = Math.sin(loopPhase + i * 2.1) * 1.8 * unit * chaos;
        const px = cx + (i - (tongues - 1) * 0.5) * 2.1 * unit * scale + sway * 0.6;
        const py = baseY - phase * 14.5 * unit * scale;
        const r = (4.6 - phase * 3.5) * unit * scale * (i === 0 ? 1.15 : 0.9);
        const heat = 1.05 - phase * 0.72;
        buf.drawNoisyPuff(px, py, r, heat, phase * 0.55, seed + i * 19, 0.28 / unit);
      }
      // Stationary hot inner core
      const corePulse = 1 + 0.12 * Math.sin(loopPhase * 2);
      buf.drawDisc(cx, baseY - 2.5 * unit, 4.4 * unit * scale * corePulse, 1.12, 0.55);

      // Looping embers
      const embers = Math.round(5 * intensity);
      for (let e = 0; e < embers; e++) {
        const ePhase = (frameIndex / frames + e / embers + rng() * 0.1) % 1;
        const ex = cx + Math.sin(ePhase * Math.PI * 2 + e * 1.7) * 4.5 * unit * chaos;
        const ey = baseY - 3 * unit - ePhase * 18 * unit * scale;
        if (ePhase < 0.9) {
          buf.drawDisc(ex, ey, Math.max(0.7, 0.9 * unit * (1 - ePhase * 0.5)), 0.95 - ePhase * 0.5, 0.4);
        }
      }
      break;
    }

    case 'smoke': {
      // Billowing smoke plume drifting upward and breaking into crisp pixel clusters
      const puffs = Math.round(8 * intensity);
      const baseY = cy + 7.5 * unit;
      for (let i = 0; i < puffs; i++) {
        const delay = i * 0.06;
        const lt = clamp01((t - delay) / (1 - delay));
        if (lt <= 0) continue;
        const driftX = (rng() - 0.5) * 6.5 * unit * chaos * lt + Math.sin(lt * 3 + i) * 1.4 * unit;
        const py = baseY - easeOutQuad(lt) * 17 * unit * scale;
        const r = (3.0 + easeOutCubic(lt) * 4.8) * unit * scale * (0.8 + rng() * 0.4);
        const erosion = Math.max(0, (lt - 0.25) / 0.75) * 0.92;
        const val = 0.85 * (1 - lt * 0.65);
        buf.drawNoisyPuff(cx + driftX, py, r, val, erosion, seed + i * 23, 0.25 / unit);
      }
      break;
    }

    case 'lightning': {
      // High-contrast jagged lightning bolt from top to bottom with dynamic branches
      const flashAmp = t < 0.2 ? 0.6 + t * 2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      if (flashAmp <= 0.05) break;
      // Re-jitter every 2 frames for electric crackle
      const crackleSeed = seed + Math.floor(frameIndex / 2) * 97;
      const lrng = mulberry32(crackleSeed);
      const topY = 2.5 * unit;
      const botY = size - 2.5 * unit;
      const segs = 9;
      let prevX = cx + (lrng() - 0.5) * 3 * unit;
      let prevY = topY;

      // Ground impact glow
      if (t > 0.12 && t < 0.75) {
        buf.drawStar(cx, botY - 1.5 * unit, 4.2 * unit * flashAmp, 1.05 * flashAmp);
      }

      for (let s = 1; s <= segs; s++) {
        const sf = s / segs;
        const nx = s === segs ? cx + (lrng() - 0.5) * 2 * unit : cx + (lrng() - 0.5) * 11 * unit * chaos * scale;
        const ny = topY + (botY - topY) * sf;
        const thick = (1.6 + (1 - sf) * 0.9) * unit * flashAmp;
        buf.drawLine(prevX, prevY, nx, ny, Math.max(1, thick), 1.1 * flashAmp);

        // Occasional side fork
        if (s > 1 && s < segs - 1 && lrng() < 0.55 * intensity) {
          const dir = lrng() < 0.5 ? -1 : 1;
          const bx = nx + dir * (4 + lrng() * 5) * unit * scale;
          const by = ny + (3 + lrng() * 4) * unit;
          buf.drawLine(nx, ny, bx, by, Math.max(1, 0.9 * unit), 0.78 * flashAmp, 0.35 * flashAmp);
        }
        prevX = nx;
        prevY = ny;
      }
      break;
    }

    case 'portal': {
      // Seamless swirling vertical oval vortex + orbiting runes/motes
      const rx = 6.5 * unit * scale;
      const ry = 10.5 * unit * scale;
      const minX = Math.max(0, Math.floor(cx - rx - 3));
      const maxX = Math.min(size - 1, Math.ceil(cx + rx + 3));
      const minY = Math.max(0, Math.floor(cy - ry - 3));
      const maxY = Math.min(size - 1, Math.ceil(cy + ry + 3));

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const dx = (x - cx) / rx;
          const dy = (y - cy) / ry;
          const r = Math.sqrt(dx * dx + dy * dy);
          if (r <= 1.08) {
            const ang = Math.atan2(dy, dx);
            const swirl = Math.sin(ang * 3 - r * 7.5 + loopPhase * 2) * 0.5 + 0.5;
            const ringEdge = Math.exp(-Math.pow((r - 0.85) * 4.5, 2));
            const val = Math.max(ringEdge * 0.95, (1 - r * 0.65) * (0.35 + 0.65 * swirl));
            if (val > 0.22) {
              buf.stampMax(x, y, val);
            }
          }
        }
      }
      // Orbiting sparks around rim
      const motes = Math.round(7 * intensity);
      for (let m = 0; m < motes; m++) {
        const ang = loopPhase + (m / motes) * Math.PI * 2;
        const mx = cx + Math.cos(ang) * (rx + 1.8 * unit);
        const my = cy + Math.sin(ang) * (ry + 1.2 * unit);
        buf.drawDisc(mx, my, 1.1 * unit, 1.05, 0.55);
      }
      break;
    }

    case 'heal': {
      // Seamless rising plus crosses + gentle ground ring
      const ringPulse = 1 + 0.08 * Math.sin(loopPhase);
      buf.drawRing(cx, cy + 7.5 * unit, 7.5 * unit * scale * ringPulse, 1.5 * unit, 0.65);

      const crosses = Math.round(6 * intensity);
      for (let i = 0; i < crosses; i++) {
        const p = (frameIndex / frames + i / crosses) % 1;
        const xOff = Math.sin(i * 2.4 + seed) * 7.5 * unit * scale + Math.sin(p * Math.PI * 2 + i) * 1.2 * unit;
        const py = cy + 8 * unit - p * 17 * unit;
        const alpha = Math.sin(p * Math.PI);
        if (alpha > 0.2) {
          const arm = (1.5 + alpha * 1.2) * unit;
          buf.drawLine(cx + xOff - arm, py, cx + xOff + arm, py, 1, 0.55 + 0.5 * alpha);
          buf.drawLine(cx + xOff, py - arm, cx + xOff, py + arm, 1, 0.55 + 0.5 * alpha);
        }
      }
      break;
    }

    case 'laser': {
      // Horizontal beam charge -> intense flash -> receding beam + sparks
      const yMid = cy;
      const startX = 2.5 * unit;
      const endX = size - 2.5 * unit;
      if (t < 0.22) {
        // Charge orb
        const ct = t / 0.22;
        buf.drawDisc(startX + 2 * unit, yMid, (1.5 + ct * 3.0) * unit * scale, 1.1, 0.4);
      } else {
        const bt = (t - 0.22) / 0.78;
        const halfH = (bt < 0.25 ? 4.4 : 4.4 * (1 - (bt - 0.25) / 0.75)) * unit * scale;
        if (halfH >= 0.45) {
          for (let x = Math.floor(startX); x <= Math.ceil(endX); x++) {
            const wave = Math.sin(x * 0.45 - bt * 14) * 0.65 * unit * chaos;
            const localH = Math.max(0.5, halfH + wave * 0.4);
            buf.drawLine(x, yMid - localH, x, yMid + localH, 1, 0.45, 0.45);
            buf.drawLine(x, yMid - localH * 0.45, x, yMid + localH * 0.45, 1, 1.15, 1.15);
          }
          // Muzzle flare
          buf.drawStar(startX + 2 * unit, yMid, halfH * 1.6, 1.15);
        }
      }
      break;
    }

    case 'shockwave': {
      // Expanding double shockwave ring with radial energy streaks
      const ease = easeOutCubic(t);
      const r1 = (2 + ease * 11.5 * scale) * unit;
      const thick1 = Math.max(1, (3.6 * (1 - t * 0.72)) * unit);
      buf.drawRing(cx, cy, r1, thick1, 1.05 * (1 - t * 0.45), seed, 1.2 * chaos * unit);

      if (t > 0.15) {
        const t2 = (t - 0.15) / 0.85;
        const r2 = (1.5 + easeOutCubic(t2) * 8.5 * scale) * unit;
        buf.drawRing(cx, cy, r2, Math.max(1, 1.8 * (1 - t2) * unit), 0.75 * (1 - t2 * 0.5));
      }
      break;
    }

    case 'frost': {
      // Crystalline shard burst + icy diamond dust
      const shards = Math.round(10 * intensity);
      // Central crystal flash early
      if (t < 0.35) {
        buf.drawStar(cx, cy, 7.5 * unit * scale * (1 - t / 0.35), 1.15);
      }
      for (let i = 0; i < shards; i++) {
        const ang = (i / shards) * Math.PI * 2 + (rng() - 0.5) * 0.25;
        const dist = easeOutCubic(t) * (5 + rng() * 8) * unit * scale;
        const len = (3.5 + rng() * 2.5) * unit * (1 - t * 0.6);
        if (len > 0.7 && t < 0.94) {
          const sx = cx + Math.cos(ang) * dist;
          const sy = cy + Math.sin(ang) * dist;
          const ex = sx + Math.cos(ang) * len;
          const ey = sy + Math.sin(ang) * len;
          buf.drawLine(sx, sy, ex, ey, Math.max(1, 1.5 * (1 - t * 0.4) * unit), 1.08 - t * 0.45, 0.5);
        }
      }
      break;
    }

    case 'poison': {
      // Seamless bubbling cauldron toxic pool + rising popping spheres
      const poolY = cy + 8.5 * unit;
      buf.drawDisc(cx, poolY, 7.5 * unit * scale, 0.72, 0.28);
      const bubbles = Math.round(8 * intensity);
      for (let i = 0; i < bubbles; i++) {
        const p = (frameIndex / frames + i / bubbles) % 1;
        const bx = cx + Math.sin(i * 1.9 + seed) * 6.5 * unit * scale + Math.sin(p * Math.PI * 2) * 1.0 * unit * chaos;
        const by = poolY - p * 16.5 * unit * scale;
        const r = (1.3 + Math.sin(p * Math.PI) * 1.8) * unit;
        if (p < 0.85) {
          buf.drawDisc(bx, by, r, 0.98, 0.35);
          buf.stampMax(bx - r * 0.35, by - r * 0.35, 1.15); // specular bubble highlight
        } else {
          // Pop ring
          buf.drawRing(bx, by, r * 1.4, 1, 0.75);
        }
      }
      break;
    }

    case 'splash': {
      // Water splash crown + parabolic droplets
      const baseY = cy + 7 * unit;
      if (t < 0.6) {
        const ct = t / 0.6;
        buf.drawRing(cx, baseY, (2 + ct * 8.5 * scale) * unit, Math.max(1, 1.5 * (1 - ct) * unit), 0.78);
      }
      const drops = Math.round(12 * intensity);
      for (let i = 0; i < drops; i++) {
        const vx = (rng() - 0.5) * 18 * unit * scale * chaos;
        const vy0 = -(14 + rng() * 14) * unit * scale;
        const grav = 32 * unit;
        const px = cx + vx * t;
        const py = baseY + vy0 * t + 0.5 * grav * t * t;
        if (py <= baseY + 3 * unit) {
          const r = (1.1 + rng() * 1.1) * unit * (1 - t * 0.45);
          buf.drawDisc(px, py, Math.max(0.7, r), 1.05 - t * 0.35, 0.42);
        }
      }
      break;
    }

    case 'blood': {
      // Punchy directional splatter droplets with streaking tails
      const blobs = Math.round(13 * intensity);
      for (let i = 0; i < blobs; i++) {
        const ang = (rng() - 0.5) * Math.PI * 1.65;
        const spd = (5 + rng() * 13) * unit * scale;
        const ease = easeOutCubic(t);
        const px = cx - 4 * unit + Math.cos(ang) * spd * ease;
        const py = cy + Math.sin(ang) * spd * ease + t * t * 4.5 * unit;
        const r = (1.2 + rng() * 2.1) * unit * (1 - t * 0.55);
        if (r > 0.6 && t < 0.94) {
          buf.drawDisc(px, py, r, 1.05 - t * 0.45, 0.35);
        }
      }
      break;
    }

    case 'sparkle': {
      // Seamless twinkling 4-point star sparkles for loot / pickups
      const stars = Math.round(6 * intensity);
      for (let i = 0; i < stars; i++) {
        const sx = cx + Math.sin(i * 2.7 + seed) * 8.5 * unit * scale;
        const sy = cy + Math.cos(i * 3.1 + seed * 2) * 8.5 * unit * scale;
        const p = (frameIndex / frames + i / stars) % 1;
        const twinkle = Math.max(0, Math.sin(p * Math.PI));
        if (twinkle > 0.12) {
          const arm = (1.4 + twinkle * 3.8) * unit * (i === 0 ? 1.35 : 0.95);
          buf.drawStar(sx, sy, arm, 0.55 + twinkle * 0.6);
        }
      }
      break;
    }

    case 'dust': {
      // Footstep / dash dust puffs skidding outward and curling up
      const baseY = cy + 6.5 * unit;
      const puffs = Math.round(7 * intensity);
      for (let i = 0; i < puffs; i++) {
        const dir = i % 2 === 0 ? -1 : 1;
        const lt = clamp01((t - i * 0.04) / (1 - i * 0.04));
        if (lt <= 0) continue;
        const px = cx + dir * easeOutCubic(lt) * (3 + rng() * 8) * unit * scale;
        const py = baseY - easeOutQuad(lt) * (3 + rng() * 5) * unit;
        const r = (2.4 + lt * 2.8) * unit * scale;
        const erosion = Math.max(0, (lt - 0.3) / 0.7) * 0.9;
        buf.drawNoisyPuff(px, py, r, 0.88 * (1 - lt * 0.55), erosion, seed + i * 29, 0.28 / unit);
      }
      break;
    }
  }

  return buf;
}

/**
 * Renders all frames of the current VFX config into an array of Uint8ClampedArray (RGBA, size*size*4).
 */
  function renderVfxFrames(config) {
  const { size, frames, paletteId, customHex, outline, dither, glow } = config;
  const rampRgb = getPaletteRgb(paletteId, customHex);
  const outFrames = [];

  for (let f = 0; f < frames; f++) {
    const buf = generateFrameBuffer(config, f);
    const rgba = new Uint8ClampedArray(size * size * 4);
    const solid = new Uint8Array(size * size);

    // 1. Fill interior pixels with crisp binary alpha + palette ramp quantization
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = y * size + x;
        const rawHeat = buf.heat[idx];
        if (rawHeat > 0.16) {
          solid[idx] = 1;
          let t = clamp01((rawHeat - 0.16) / (glow ? 0.88 : 1.0));
          if (glow) {
            t = Math.pow(t, 0.86);
          }
          const [r, g, b] = samplePalette(rampRgb, t, x, y, dither);
          const p = idx * 4;
          rgba[p] = r;
          rgba[p + 1] = g;
          rgba[p + 2] = b;
          rgba[p + 3] = 255;
        }
      }
    }

    // 2. Optional 4-neighbor 1px crisp pixel outline
    if (outline !== 'none') {
      let outlineRgb = [8, 8, 12];
      if (outline === 'dark') {
        outlineRgb = rampRgb[0];
      } else if (outline === 'white') {
        outlineRgb = rampRgb[rampRgb.length - 1];
      }
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const idx = y * size + x;
          if (solid[idx]) continue;
          const hasNeighbor =
            (x > 0 && solid[idx - 1]) ||
            (x < size - 1 && solid[idx + 1]) ||
            (y > 0 && solid[idx - size]) ||
            (y < size - 1 && solid[idx + size]);
          if (hasNeighbor) {
            const p = idx * 4;
            rgba[p] = outlineRgb[0];
            rgba[p + 1] = outlineRgb[1];
            rgba[p + 2] = outlineRgb[2];
            rgba[p + 3] = 255;
          }
        }
      }
    }

    outFrames.push(rgba);
  }

  return outFrames;
  }

  PixelFX.VFX_CATALOG = VFX_CATALOG;
  PixelFX.VFX_BY_ID = VFX_BY_ID;
  PixelFX.renderVfxFrames = renderVfxFrames;
})(window);
