shader_type canvas_item;
// CC0 1.0 Public Domain — Indie Pixel Studio
// 4x4 Bayer Ordered Dither Dissolve / Retro Fade Shader for Godot 4.
// Ideal for sprite spawns, enemy death dissolves, and retro screen transitions.

uniform float dissolve : hint_range(0.0, 1.0) = 0.35;
uniform float pixel_scale : hint_range(1.0, 8.0) = 1.0;
uniform vec4 edge_tint : source_color = vec4(0.98, 0.65, 0.15, 1.0);
uniform float edge_band : hint_range(0.0, 0.25) = 0.08;

float bayer4(vec2 pos) {
	int x = int(mod(pos.x, 4.0));
	int y = int(mod(pos.y, 4.0));
	int i = x + y * 4;
	if (i == 0) return 0.0 / 16.0;
	if (i == 1) return 8.0 / 16.0;
	if (i == 2) return 2.0 / 16.0;
	if (i == 3) return 10.0 / 16.0;
	if (i == 4) return 12.0 / 16.0;
	if (i == 5) return 4.0 / 16.0;
	if (i == 6) return 14.0 / 16.0;
	if (i == 7) return 6.0 / 16.0;
	if (i == 8) return 3.0 / 16.0;
	if (i == 9) return 11.0 / 16.0;
	if (i == 10) return 1.0 / 16.0;
	if (i == 11) return 9.0 / 16.0;
	if (i == 12) return 15.0 / 16.0;
	if (i == 13) return 7.0 / 16.0;
	if (i == 14) return 13.0 / 16.0;
	return 5.0 / 16.0;
}

void fragment() {
	vec4 base = texture(TEXTURE, UV);
	if (base.a < 0.1) {
		discard;
	}
	vec2 tex_px = floor((UV / TEXTURE_PIXEL_SIZE) / pixel_scale);
	float thr = bayer4(tex_px);
	if (thr < dissolve) {
		discard;
	}
	float glow = (thr < dissolve + edge_band && dissolve > 0.01) ? 1.0 : 0.0;
	COLOR = vec4(mix(base.rgb, edge_tint.rgb, glow * 0.85), base.a);
}
