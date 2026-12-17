# Indie Pixel Studio

Three zero-dependency, 100% offline procedural pixel-art tools built for indie game developers, **Godot 4**, **Tiled**, **Unity**, and **Aseprite** workflows—with zero generative AI.

**[Launch Free Live Browser Demos (GitHub Pages)](https://hiirokishi.github.io/indie-pixel-studio/)**
**[Get All 3 Pro Editions — $14.99 Bundle (Save 37% on itch.io)](https://itch.io/s/240510/indie-pixel-studio-bundle)**

---

## Included Tools

### 1. PixelFX Forge — Procedural Pixel-Art VFX Generator
![PixelFX Forge Showcase](assets/pixelfx_showcase.gif)
* **16 procedural pixel VFX** (Fireball Explosion, Sword Slash, Hit Impact, Laser Beam, Shockwave, Blood, Lightning, Magic Portal, Healing Aura, Frost Shatter, Poison Bubbles, Loot Sparkle, Campfire, Smoke, Splash, Dash Dust)
* Crisp binary alpha, 4×4 Bayer ordered dithering, 1px pixel outlines, 14 curated indie palettes + custom hex ramps
* **Pro Exports:** Transparent PNG Strip/Grid, Animated GIF89a, Frames ZIP, Godot 4 `SpriteFrames` (`.tres`), Atlas JSON, 4-Seed Batch Pack
* [Free Demo](https://hiirokishi.github.io/indie-pixel-studio/demos/pixelfx-forge/) • [Pro Edition on itch.io ($5.99 Winter Sale)](https://hiirokishi.itch.io/pixelfx-forge)

---

### 2. SpriteLume — 2D Pixel Normal Map & Lighting Studio
![SpriteLume Showcase](assets/spritelume_showcase.gif)
* Turns flat 2D sprites and tiles into beveled **Normal (`_n.png`)**, **Height (`_h.png`)**, and **Specular (`_s.png`)** maps
* Interactive draggable 3-light Blinn-Phong viewport, cel-shading bands, 4/6/8-step pixel normal quantization, 4-Up Quad View
* **Pro Exports:** `_n.png`, `_h.png`, `_s.png`, Orbiting Light GIF, Godot 4 `CanvasTexture` (`.tres`), Full PBR Pack ZIP
* [Free Demo](https://hiirokishi.github.io/indie-pixel-studio/demos/spritelume/) • [Pro Edition on itch.io ($5.99 Winter Sale)](https://hiirokishi.itch.io/spritelume)

---

### 3. AutoTile Forge — 47-Tile Blob & Wang Tileset Studio
![AutoTile Forge Showcase](assets/autotile_showcase.gif)
* Generates seamless **47-Tile Blob (`12×4`)** and **16-Tile Wang (`4×4`)** tilesets across 8 procedural biomes
* Live `16×10` interactive paintable test map to verify every outer corner and concave inner notch in real time
* **Pro Exports:** 47-Tile Blob PNG, 16-Tile Wang PNG, Test Map PNG, Godot 4 `TileSet` (`.tres` with all 47 peering bits), Tiled (`.tsx`) XML, Pack ZIP
* [Free Demo](https://hiirokishi.github.io/indie-pixel-studio/demos/autotile-forge/) • [Pro Edition on itch.io ($5.99 Winter Sale)](https://hiirokishi.itch.io/autotile-forge)

---

## Godot 4 Editor Plugin (`addons/indie_pixel_studio`)
Install `addons/indie_pixel_studio/` into your Godot 4 project and enable **Indie Pixel Studio** under **Project → Project Settings → Plugins**. It adds a **Pixel Studio** bottom dock with 1-click buttons to spawn the included CC0 sample `AnimatedSprite2D` (`SpriteFrames`), normal-mapped `Sprite2D` (`CanvasTexture`), and 47-tile `TileMapLayer` (`TileSet`), plus quick links to launch all 3 free browser generators.

You can also use [`godot4-helpers/pixel_pipeline_import.gd`](godot4-helpers/pixel_pipeline_import.gd) (`Ctrl+Shift+X` in Godot's Script Editor) or grab the **[86-File Free CC0 Starter Pack on itch.io](https://hiirokishi.itch.io/free-pixel-vfx-normals-tileset-pack)**.
