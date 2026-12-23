shader_type canvas_item;
// CC0 1.0 Public Domain — Indie Pixel Studio
// Crisp 1px/2px Pixel-Art Outline + Damage Hit-Flash Shader for Godot 4.

uniform vec4 outline_color : source_color = vec4(0.06, 0.05, 0.10, 1.0);
uniform int outline_width : hint_range(1, 2) = 1;
uniform bool eight_neighbor = false;
uniform vec4 flash_color : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform float flash_amount : hint_range(0.0, 1.0) = 0.0;

void fragment() {
	vec4 base = texture(TEXTURE, UV);
	vec2 px = TEXTURE_PIXEL_SIZE * float(outline_width);
	if (base.a > 0.1) {
		COLOR = vec4(mix(base.rgb, flash_color.rgb, flash_amount), base.a);
	} else {
		float hit = 0.0;
		hit = max(hit, texture(TEXTURE, UV + vec2(px.x, 0.0)).a);
		hit = max(hit, texture(TEXTURE, UV + vec2(-px.x, 0.0)).a);
		hit = max(hit, texture(TEXTURE, UV + vec2(0.0, px.y)).a);
		hit = max(hit, texture(TEXTURE, UV + vec2(0.0, -px.y)).a);
		if (eight_neighbor) {
			hit = max(hit, texture(TEXTURE, UV + vec2(px.x, px.y)).a);
			hit = max(hit, texture(TEXTURE, UV + vec2(-px.x, px.y)).a);
			hit = max(hit, texture(TEXTURE, UV + vec2(px.x, -px.y)).a);
			hit = max(hit, texture(TEXTURE, UV + vec2(-px.x, -px.y)).a);
		}
		COLOR = hit > 0.1 ? outline_color : vec4(0.0);
	}
}
