#version 300 es
precision highp float;

in vec2 point;
uniform sampler2D clouds;
uniform vec3 skyBounds;
uniform vec4 cloudBounds;
uniform float seconds;
uniform float light;
out vec4 color;

float hash(vec2 p) {
    vec3 v = fract(p.xyx * vec3(.1031,.1030,.0973));
    v += dot(v, v.yzx + 33.33);
    return fract((v.x+v.y)*v.z);
}
float noise(vec2 p) {
    vec2 cell = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),
               mix(hash(cell+vec2(0,1)),hash(cell+vec2(1,1)),f.x),f.y)-.5;
}
float brush(vec2 p) {
    mat2 turn = mat2(1.88,.79,-.79,1.88);
    float n = noise(p);
    for(int i=1; i<=4; i++){
        p = turn * p;
        n += noise(p)*exp2(-float(i)*.81);
    }
    return n;
}
void main() {
    vec2 p = point * skyBounds.xy - skyBounds.z;
    vec2 sun = vec2(1035.,319.);
    vec2 ray = sun-p;
    float dist = length(ray);
    float horizon = smoothstep(-50.,355.,p.y);
    vec3 sky = mix(vec3(.30,.40,.63),vec3(.90,.61,.63),smoothstep(-48.,222.,p.y));
    sky = mix(sky,vec3(1.,.76,.45),smoothstep(116.,308.,p.y));
    sky += vec3(.18,.115,.025)*exp(-length(ray*vec2(.58,1.))/225.);

    // 风从屋檐下吹过。云形跟随风场，太阳始终停在原来的位置。
    float lower = smoothstep(145.,290.,p.y);
    vec2 uv = p;
    uv.x -= (18.+lower*15.)*sin(seconds*.025+lower*.35);
    vec2 air = uv * vec2(.045,.059) - vec2(.009,.005)*seconds;
    float billows = brush(air);
    float strokes = brush(air * vec2(1.25,2.6) + 43.7);
    uv += vec2(billows*12., strokes*6.+billows*5.) * (1.-lower*.69);
    vec2 texel = 1./cloudBounds.zw;
    vec2 sampleAt = (uv-cloudBounds.xy)*texel;
    vec4 ink = texture(clouds, sampleAt);
    vec2 towardsLight = ray / max(1.,dist) * texel;
    float edge = 1.-texture(clouds,sampleAt+towardsLight*6.).a;
    float soft = 1.-texture(clouds,sampleAt+towardsLight*17.).a;
    vec3 pigment = ink.rgb;
    float value = billows*.17 + strokes*.055;
    pigment += vec3(.9,.68,.44)*value;
    pigment += vec3(.14,.09,.025)*(edge+.42*soft);
    pigment += vec3(.14,.085,.03)*light*horizon;
    vec3 result = mix(sky, pigment, ink.a);
    result += vec3(.28,.16,.043)*exp(-dist/160.)*(.9+.36*light);
    result += vec3(.1,.16,.28)*exp(-dist/48.);
    float paper = hash(floor(p*1.65))-.5;
    result += .025*paper + .009*noise(p*vec2(.6,2.2));
    color = vec4(result,1.);
}
