# Launch Articles & Technical Breakdowns — Indie Pixel Studio

---

## 1. Dev.to Technical Article

**Title:** `Building 3 Zero-Dependency Pixel-Art Dev Tools in Pure Vanilla JS (With Godot 4 .tres Exports)`
**Tags:** `gamedev`, `godot`, `pixelart`, `javascript`

```markdown
Most browser creative tools ship with megabytes of bundler overhead and require a server or account just to export a sprite sheet. I wanted three small, fast, 100% offline pixel-art tools that run directly from `index.html` over `file://`—and export native **Godot 4 `.tres`** resources without an import plugin.

Here is how the three deterministic rendering pipelines work under the hood, plus **live browser demos** you can try immediately on GitHub Pages: **[Indie Pixel Studio](https://hiirokishi.github.io/indie-pixel-studio/)**.

---

## 1. PixelFX Forge — Scalar Heat Buffers, 4×4 Bayer Dithering & Pure-JS GIF89a

![PixelFX Forge Showcase](https://hiirokishi.github.io/indie-pixel-studio/assets/pixelfx_showcase.gif)

If you draw pixel VFX with normal anti-aliased alpha blending, explosions turn into blurry mud. Instead, **PixelFX Forge** renders every frame into a `Float32Array` scalar heat buffer (`size × size`), then runs a crisp pixel post-pass:

1. Threshold heat above `0.16` into **strictly binary alpha** (`0` or `255`).
2. Map normalized intensity onto an ordered dark-to-hot color ramp (14 curated palettes like Inferno Fire, PICO-8, Sweetie 16, GameBoy DMG, plus custom hex ramps) with optional **4×4 Bayer ordered dithering**.
3. Run a 4-neighbor pass to stamp a clean **1px pixel outline** (`black`, `darkest palette`, or `bright rim`).

For exports, it includes a zero-dependency **GIF89a LZW encoder** (with `disposal = 2` on every frame's Graphic Control Extension so transparent frames never smear) and a Store-mode ZIP builder, alongside **Godot 4 `SpriteFrames` (`.tres`)** pointing `AtlasTexture` sub-resources straight at the exported PNG sheet.

* **Free Browser Demo:** https://hiirokishi.github.io/indie-pixel-studio/demos/pixelfx-forge/
* **Offline Pro Edition (\$5.99 Winter Sale):** https://hiirokishi.itch.io/pixelfx-forge

---

## 2. SpriteLume — Distance-Field Bevel Normal Maps & 2D Blinn-Phong

![SpriteLume Showcase](https://hiirokishi.github.io/indie-pixel-studio/assets/spritelume_showcase.gif)

Flat 2D pixel sprites don't react to 2D point lights unless you paint tangent-space normal maps (`_n.png`). **SpriteLume** synthesizes `_n.png`, `_h.png` (height), and `_s.png` (specular) in milliseconds:

1. Compute a **2-pass Chamfer Euclidean Distance Transform (EDT)** inside opaque pixels (`alpha >= 128`) to turn any silhouette into a rounded/chiseled 3D dome heightfield.
2. Blend surface luminance detail + optional masked box-blur passes.
3. Run a Sobel gradient `(gx, gy)` to pack `(nx, ny, nz)` normals (supporting OpenGL `+Y` for Godot or DirectX `-Y` for Unity, plus optional 4/6/8-step pixel normal quantization).
4. Preview live in Canvas 2D with up to **3 draggable colored point lights**, cel-shading bands, and `Godot 4 CanvasTexture (.tres)` export.

* **Free Browser Demo:** https://hiirokishi.github.io/indie-pixel-studio/demos/spritelume/
* **Offline Pro Edition (\$5.99 Winter Sale):** https://hiirokishi.itch.io/spritelume

---

## 3. AutoTile Forge — Signed-Distance 47-Tile Blob & Peering-Bit `.tres`

![AutoTile Forge Showcase](https://hiirokishi.github.io/indie-pixel-studio/assets/autotile_showcase.gif)

Hand-drawing all 47 combinations of a seamless Blob tileset—especially concave inner corners—is tedious. **AutoTile Forge** filters `0..255` neighbor bitmasks down to the canonical 47 valid masks (ignoring diagonal bits unless both adjacent cardinals are solid), renders each tile via exact cardinal/corner/notch signed distances across 8 procedural biomes, and lets you paint live on a `16×10` test grid.

Exports include the `12×4` 47-tile Blob PNG, `4×4` 16-tile Wang PNG, **Tiled (`.tsx`)** mixed WangSet XML, and a **Godot 4 `TileSet` (`.tres`)** with all 47 `terrains_peering_bit/*` flags pre-mapped.

* **Free Browser Demo:** https://hiirokishi.github.io/indie-pixel-studio/demos/autotile-forge/
* **Offline Pro Edition (\$5.99 Winter Sale):** https://hiirokishi.itch.io/autotile-forge

---

## Open-Source Hub & Bundle

* **GitHub Repo (Demos + MIT Godot 4 `@tool` import helper):** https://github.com/Hiirokishi/indie-pixel-studio
* **All 3 Offline Pro Tools Together (\$14.99 Winter Bundle — Save 37%):** https://itch.io/s/240510/indie-pixel-studio-bundle
```

---

## 2. Hacker News (`Show HN`)

* **Title:** `Show HN: 3 zero-dependency pixel-art dev tools (VFX, normal maps, 47-tile blob)`
* **URL:** `https://hiirokishi.github.io/indie-pixel-studio/`
* **Maker Comment:**
```text
Hi HN! I built three small, zero-dependency pixel-art utilities in pure vanilla HTML/CSS/JS (classic scripts so they even run directly from local file:// without a server):

1. PixelFX Forge – procedural pixel VFX (scalar heat buffer -> 4x4 Bayer dithering -> 1px outline) with a custom pure-JS GIF89a LZW encoder (disposal=2) and Godot 4 SpriteFrames (.tres) export.
2. SpriteLume – synthesizes beveled 2D normal, height, and specular maps from flat sprites using a two-pass Euclidean Distance Transform + Sobel gradients, with a live 3-light Blinn-Phong canvas preview.
3. AutoTile Forge – renders all 47 canonical Blob tiles + 16 Wang tiles via cardinal/corner/notch signed distances, paired with a live 16x10 paintable grid and Godot 4 TileSet (.tres) / Tiled (.tsx) export.

Live browser demos (and an MIT-licensed Godot 4 helper script) are up on GitHub Pages / GitHub (https://github.com/Hiirokishi/indie-pixel-studio). Full offline Pro editions with the complete generator/biome sets and batch/engine exporters are on itch.io ($5.99 each or $14.99 bundled during winter sale). Happy to answer any questions about the SDF/EDT/GIF89a implementations!
```

---

## 3. Godot Forum (`forum.godotengine.org` — Resources / Showcase)

* **Title:** `3 Procedural Pixel-Art Tools with Native Godot 4 .tres Exports (Free Browser Demos)`
* **Body:**
```markdown
Hey everyone! I built three zero-dependency pixel-art tools specifically wired to export native **Godot 4 `.tres` resources** alongside PNG sheets—no extra import plugin required:

1. **PixelFX Forge** — Generates 16 procedural pixel VFX (explosions, sword slashes, lightning, seamless looping portals & campfires, frost shatters, dust) with 4×4 Bayer dithering & 1px outlines, and exports **Godot 4 `SpriteFrames` (`.tres`)** + transparent PNG strip/grid.
   ![PixelFX Forge](https://hiirokishi.github.io/indie-pixel-studio/assets/pixelfx_showcase.gif)
   - [Free Browser Demo](https://hiirokishi.github.io/indie-pixel-studio/demos/pixelfx-forge/) | [itch.io Pro (\$5.99)](https://hiirokishi.itch.io/pixelfx-forge)

2. **SpriteLume** — Turns flat pixel sprites into beveled Normal (`_n.png`), Height (`_h.png`), and Specular (`_s.png`) maps with a draggable 3-light preview, and exports a pre-wired **Godot 4 `CanvasTexture` (`.tres`)** with `texture_filter = 1`.
   ![SpriteLume](https://hiirokishi.github.io/indie-pixel-studio/assets/spritelume_showcase.gif)
   - [Free Browser Demo](https://hiirokishi.github.io/indie-pixel-studio/demos/spritelume/) | [itch.io Pro (\$5.99)](https://hiirokishi.itch.io/spritelume)

3. **AutoTile Forge** — Generates all **47-tile Blob (`12×4`)** and **16-tile Wang (`4×4`)** pixel tilesets across 8 biomes with a live `16×10` paintable test map, and exports a **Godot 4 `TileSet` (`.tres`)** with all 47 `terrains_peering_bit/*` flags already mapped!
   ![AutoTile Forge](https://hiirokishi.github.io/indie-pixel-studio/assets/autotile_showcase.gif)
   - [Free Browser Demo](https://hiirokishi.github.io/indie-pixel-studio/demos/autotile-forge/) | [itch.io Pro (\$5.99)](https://hiirokishi.itch.io/autotile-forge)

I also put all 3 live demos + an **MIT-licensed Godot 4 `@tool` EditorScript helper** (`pixel_pipeline_import.gd`) on GitHub:
- **Live Demos Hub:** https://hiirokishi.github.io/indie-pixel-studio/
- **GitHub Repo:** https://github.com/Hiirokishi/indie-pixel-studio
- **3-Tool Offline Pro Bundle (\$14.99 Winter Sale):** https://itch.io/s/240510/indie-pixel-studio-bundle
```
