@tool
extends EditorScript
## Helper script for Godot 4.x to quickly instantiate nodes from resources exported
## by PixelFX Forge (SpriteFrames .tres), SpriteLume (CanvasTexture .tres),
## or AutoTile Forge (TileSet .tres).
##
## Usage:
## 1. Place your exported PNGs and .tres files inside res://assets/
## 2. Open this script in Godot's Script Editor and adjust the paths below.
## 3. Press Ctrl+Shift+X (File -> Run) while a 2D scene is open.

const VFX_FRAMES_PATH := "res://explosion_32px_s4201.tres"
const LIT_SPRITE_PATH := "res://knight.tres"
const TILESET_PATH := "res://grass_16px_s1042_godot4.tres"


func _run() -> void:
	var root := get_editor_interface().get_edited_scene_root()
	if root == null:
		push_warning("Open a 2D scene before running pixel_pipeline_import.gd.")
		return

	if ResourceLoader.exists(VFX_FRAMES_PATH):
		var vfx := AnimatedSprite2D.new()
		vfx.name = "PixelFX_Demo"
		vfx.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		vfx.sprite_frames = load(VFX_FRAMES_PATH)
		root.add_child(vfx)
		vfx.owner = root
		var anims := vfx.sprite_frames.get_animation_names()
		if anims.size() > 0:
			vfx.play(anims[0])

	if ResourceLoader.exists(LIT_SPRITE_PATH):
		var sp := Sprite2D.new()
		sp.name = "SpriteLume_Demo"
		sp.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		sp.texture = load(LIT_SPRITE_PATH)
		sp.position = Vector2(64, 0)
		root.add_child(sp)
		sp.owner = root

	if ResourceLoader.exists(TILESET_PATH):
		var tile_layer := TileMapLayer.new()
		tile_layer.name = "AutoTile_Demo"
		tile_layer.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		tile_layer.tile_set = load(TILESET_PATH)
		root.add_child(tile_layer)
		tile_layer.owner = root

	print("Indie Pixel Studio helper finished.")
