shader_type canvas_item;
// CC0 1.0 Public Domain — Indie Pixel Studio
// Crisp 2D Pixel Normal-Map Cel-Shading & Rim Light Shader for Godot 4.
// Pair with any diffuse Sprite2D + CanvasTexture (normal_texture) or standalone _n map.

uniform vec2 light_dir = vec2(-0.6, -0.8);
uniform vec4 light_color : source_color = vec4(1.0, 0.94, 0.82, 1.0);
uniform vec4 shadow_tint : source_color = vec4(0.24, 0.22, 0.38, 1.0);
uniform vec4 rim_color : source_color = vec4(0.45, 0.88, 1.0, 1.0);
uniform float light_height : hint_range(0.1, 2.0) = 0.65;
uniform float cel_steps : hint_range(2.0, 6.0) = 3.0;
uniform float rim_strength : hint_range(0.0, 1.0) = 0.55;
uniform bool use_normal_map = false;
uniform sampler2D normal_tex : hint_normal, filter_nearest;

void fragment() {
	vec4 base = texture(TEXTURE, UV);
	if (base.a < 0.1) {
		discard;
	}
	vec3 n = vec3(0.0, 0.0, 1.0);
	if (use_normal_map) {
		n = normalize(texture(normal_tex, UV).rgb * 2.0 - 1.0);
	}
	vec3 l = normalize(vec3(light_dir, light_height));
	float ndl = max(dot(n, l), 0.0);
	float stepped = floor(ndl * cel_steps + 0.35) / cel_steps;
	vec3 lit = mix(base.rgb * shadow_tint.rgb * 1.45, base.rgb * light_color.rgb, clamp(stepped + 0.15, 0.0, 1.0));

	// Simple 4-neighbor edge rim highlight on light-facing side
	vec2 px = TEXTURE_PIXEL_SIZE;
	float edge = float(
		texture(TEXTURE, UV + normalize(light_dir) * px * 1.2).a < 0.1
	);
	lit = mix(lit, rim_color.rgb, edge * rim_strength);
	COLOR = vec4(lit, base.a);
}
