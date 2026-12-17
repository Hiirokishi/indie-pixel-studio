@tool
extends EditorPlugin

const DEMO_URLS := {
	"PixelFX Forge (VFX)": "https://hiirokishi.github.io/indie-pixel-studio/demos/pixelfx-forge/",
	"SpriteLume (Normal Maps)": "https://hiirokishi.github.io/indie-pixel-studio/demos/spritelume/",
	"AutoTile Forge (47-Tile)": "https://hiirokishi.github.io/indie-pixel-studio/demos/autotile-forge/",
	"Free CC0 Starter Pack": "https://hiirokishi.itch.io/free-pixel-vfx-normals-tileset-pack",
}

var _panel: Control


func _enter_tree() -> void:
	_panel = _build_dock()
	add_control_to_bottom_panel(_panel, "Pixel Studio")


func _exit_tree() -> void:
	if _panel:
		remove_control_from_bottom_panel(_panel)
		_panel.queue_free()
		_panel = null


func _build_dock() -> Control:
	var root := VBoxContainer.new()
	root.custom_minimum_size = Vector2(0, 120)

	var title := Label.new()
	title.text = "Indie Pixel Studio — Quick Spawn Sample Nodes & Launch Browser Generators"
	root.add_child(title)

	var row1 := HBoxContainer.new()
	var btn_vfx := Button.new()
	btn_vfx.text = "Spawn Sample VFX (AnimatedSprite2D)"
	btn_vfx.pressed.connect(_spawn_sample_vfx)
	row1.add_child(btn_vfx)

	var btn_lit := Button.new()
	btn_lit.text = "Spawn Normal-Mapped Sprite (Sprite2D)"
	btn_lit.pressed.connect(_spawn_sample_lit)
	row1.add_child(btn_lit)

	var btn_tile := Button.new()
	btn_tile.text = "Spawn 47-Tile Layer (TileMapLayer)"
	btn_tile.pressed.connect(_spawn_sample_tiles)
	row1.add_child(btn_tile)
	root.add_child(row1)

	var row2 := HBoxContainer.new()
	for label in DEMO_URLS.keys():
		var b := Button.new()
		b.text = label
		var url: String = DEMO_URLS[label]
		b.pressed.connect(func(): OS.shell_open(url))
		row2.add_child(b)
	root.add_child(row2)

	return root


func _get_scene_root() -> Node:
	var r := EditorInterface.get_edited_scene_root()
	if r == null:
		push_warning("Indie Pixel Studio: Open a 2D scene before spawning sample nodes.")
	return r


func _spawn_sample_vfx() -> void:
	var root := _get_scene_root()
	if root == null:
		return
	var path := "res://addons/indie_pixel_studio/samples/explosion_32px_s4201.tres"
	if not ResourceLoader.exists(path):
		push_warning("Sample resource missing: " + path)
		return
	var node := AnimatedSprite2D.new()
	node.name = "PixelFX_Explosion"
	node.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	node.sprite_frames = load(path)
	root.add_child(node)
	node.owner = root
	var anims := node.sprite_frames.get_animation_names()
	if anims.size() > 0:
		node.play(anims[0])


func _spawn_sample_lit() -> void:
	var root := _get_scene_root()
	if root == null:
		return
	var path := "res://addons/indie_pixel_studio/samples/knight.tres"
	if not ResourceLoader.exists(path):
		push_warning("Sample resource missing: " + path)
		return
	var node := Sprite2D.new()
	node.name = "SpriteLume_Knight"
	node.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	node.texture = load(path)
	root.add_child(node)
	node.owner = root


func _spawn_sample_tiles() -> void:
	var root := _get_scene_root()
	if root == null:
		return
	var path := "res://addons/indie_pixel_studio/samples/grass_16px_s1042_godot4.tres"
	if not ResourceLoader.exists(path):
		push_warning("Sample resource missing: " + path)
		return
	var node := TileMapLayer.new()
	node.name = "AutoTile_Grass"
	node.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	node.tile_set = load(path)
	root.add_child(node)
	node.owner = root
