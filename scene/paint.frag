#version 300 es
precision highp float;

in vec2 uv;
in vec2 position;
uniform sampler2D art;
uniform float light;
uniform float opacity;
uniform float depth;
out vec4 color;

// 固定在画纸上的颗粒，暗部保留冷色，受光面在合奏时偏暖。
float grain(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z) - .5;
}

void main() {
    vec4 ink = texture(art, uv);
    if (ink.a == 0.) discard;
    if (depth > 0.) {
        float high = 1. - smoothstep(235., 545., position.y);
        float sunlit = smoothstep(.02, .32, ink.r - ink.b);
        float haze = depth * high * exp(-abs(position.x - 1035.) / 415.);
        ink.rgb = mix(ink.rgb, vec3(1., .64, .42)*ink.a, haze * (.05 + .13 * light));
        ink.rgb += vec3(.072, .047, .015) * sunlit * light * ink.a;
        ink.rgb += vec3(-.014, -.005, .014) * (1. - high) * ink.a;
        // 轨道下的背光面偏蓝紫，保留玻璃上的橙光和已经点亮的窗户。
        float shade = step(.2, depth) * smoothstep(400., 590., position.y) * (1. - sunlit);
        ink.rgb = mix(ink.rgb, ink.rgb * vec3(.80, .91, 1.09) + vec3(.0, .006, .028) * ink.a, shade);
        ink.rgb += ink.a * (.028 * grain(floor(position * 1.6)) + .012 * grain(floor(position * vec2(.34, .85))));
    }
    color = ink * opacity;
}
