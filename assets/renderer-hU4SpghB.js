import{a as e,i as t,n,o as r,s as i,t as a}from"./index-AcdoLft8.js";var o=`#version 300 es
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
}`,s=`#version 300 es
out vec2 point;
void main() {
	vec2 p = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
	point = vec2(p.x, 1.-p.y);
	gl_Position = vec4(2.*p-1., 0., 1.);
}`;function c(n,i,a,c){let l=a(s,o);n.useProgram(l),n.uniform3f(n.getUniformLocation(l,`skyBounds`),r,540,100),n.uniform4f(n.getUniformLocation(l,`cloudBounds`),...t.clouds);let u=n.getUniformLocation(l,`seconds`),d=n.getUniformLocation(l,`light`),f=n.createFramebuffer(),p=n.createTexture();if(!f||!p)throw Error(`无法分配天空缓存`);if(c.addEventListener(`abort`,()=>{n.deleteFramebuffer(f),n.deleteTexture(p)},{once:!0}),n.bindTexture(n.TEXTURE_2D,p),n.texStorage2D(n.TEXTURE_2D,1,n.RGBA8,r,540),n.bindFramebuffer(n.FRAMEBUFFER,f),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,p,0),n.checkFramebufferStatus(n.FRAMEBUFFER)!==n.FRAMEBUFFER_COMPLETE)throw Error(`天空缓存不可用`);let m=-1,h=-1;return(t,a)=>{(t-m>=.08||Math.abs(a-h)>=.005)&&(n.bindFramebuffer(n.FRAMEBUFFER,f),n.viewport(0,0,r,540),n.useProgram(l),n.bindTexture(n.TEXTURE_2D,i),n.uniform1f(u,t),n.uniform1f(d,a),n.drawArrays(n.TRIANGLES,0,3),m=t,h=a),n.bindFramebuffer(n.FRAMEBUFFER,null),n.clear(n.COLOR_BUFFER_BIT),n.bindFramebuffer(n.READ_FRAMEBUFFER,f);let o=n.drawingBufferWidth,s=n.drawingBufferHeight;n.blitFramebuffer(0,0,r,540,0,s-Math.round(s*540/e),o,s,n.COLOR_BUFFER_BIT,n.LINEAR),n.bindFramebuffer(n.READ_FRAMEBUFFER,null),n.viewport(0,0,o,s)}}var l=`#version 300 es
precision highp float;
in vec2 uv;
in vec2 position;
uniform sampler2D art;
uniform float light;
uniform float opacity;
uniform float depth;
out vec4 color;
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
float shade = step(.2, depth) * smoothstep(400., 590., position.y) * (1. - sunlit);
ink.rgb = mix(ink.rgb, ink.rgb * vec3(.80, .91, 1.09) + vec3(.0, .006, .028) * ink.a, shade);
ink.rgb += ink.a * (.028 * grain(floor(position * 1.6)) + .012 * grain(floor(position * vec2(.34, .85))));
}
color = ink * opacity;
}`,u=new DOMMatrix().translate(39,681).rotate(3),d=8,f=10,p=92,m=e=>(e/100*270-225)*Math.PI/180;function h(e){let t=e=>Math.max(0,1-e/.01)**2;return 4+83*e-6*t(e)+7*t(1-e)}var g=`#version 300 es
precision highp float;
in vec2 uv;
uniform float leds[128];
uniform float needle;
uniform int part;
uniform float volume;
out vec4 color;
void main() {
	if (part == 2) {
		vec2 p = (uv - .5) * 48.;
		float angle = radians(volume * 2.7 - 225.);
		vec2 axis = vec2(cos(angle), sin(angle));
		float d = length(p - axis * clamp(dot(p, axis), 3., 14.));
		const float steps = 24.;
		float index = (atan(p.x, -p.y) / radians(270.) + .5) * steps;
		float tick = clamp(floor(index + .5), 0., steps);
		float radius = mod(tick, 4.) == 0. ? 1.8 : 1.;
		float mark = (1. - smoothstep(radius - .5, radius + .5, abs(length(p) - 20.5)))
			* (1. - smoothstep(.05, .27, abs(index - tick)));
		float lit = step(tick, volume * steps / 100. + .01) * step(.01, volume);
		float line = 1. - smoothstep(.58, 1.5, d);
		float alpha = line + mark * mix(.36, .93, lit);
		vec3 ink = mix(vec3(1., .65, .31), vec3(1., .89, .67), line);
		color = vec4(ink * alpha, alpha);
		return;
	}
	if (part == 1) {
		float dx = abs(uv.x * ${p}. - needle);
		float line = 1. - smoothstep(.45, 1.55, dx);
		float alpha = line + .25 * (1. - line) * exp(-.2 * dx * dx);
		color = vec4(mix(vec3(1., .55, .19), vec3(1., .89, .64), line) * alpha, alpha);
		return;
	}
	vec2 cell = uv * vec2(16., 8.);
	ivec2 id = ivec2(floor(cell));
	float amp = leds[(7 - id.y) * 16 + id.x];
	vec2 p = (fract(cell) - .5) * vec2(${d}., ${f}.);
	float radius = length(p * vec2(.84, 1.));
	float core = 1. - smoothstep(1.05, 2.05, radius);
	float glow = exp(-.19 * radius * radius);
	// 竖向金属条的间距和原画一致。灯芯清晰，格栅边缘略透暖光。
	float grille = abs(mod(cell.x * ${d}. + 3. + 2.9, 5.8) - 2.9);
	float visibility = mix(.38, 1., smoothstep(.5, 1.45, grille));
	float alpha = amp * visibility * (.64 * core + .30 * glow);
	color = vec4(mix(vec3(.96, .32, .08), vec3(1., .68, .25), core) * alpha, alpha);
}`,_=`#version 300 es
uniform vec4 rect;
uniform mat2 basis;
uniform vec2 origin;
out vec2 uv;
out vec2 position;
void main() {
	uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
	position = origin + basis * (rect.xy + uv * rect.zw);
	gl_Position = vec4((position + 100.) / vec2(${r/2}., -${e/2}.) + vec2(-1., 1.), 0., 1.);
}`,v=new DOMMatrix,y={towers:1,horizon:1,rooftops:.82,viaduct:.65,district:.38,eastWing:.38,train:.25,rail:.23,street:.2,floor:.1,coat:.1,table:.1};function b(e,n,i){let a={},o=[];i.addEventListener(`abort`,()=>{e.useProgram(null);for(let t of Object.values(a))e.deleteTexture(t);for(let t of o)e.deleteProgram(t)},{once:!0});function s(t,n){let r=e.createProgram();if(!r)throw Error(`WebGL 程序创建失败`);o.push(r);for(let[i,a]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]]){let t=e.createShader(i);if(!t)throw Error(`着色器创建失败`);if(e.shaderSource(t,a),e.compileShader(t),e.attachShader(r,t),e.deleteShader(t),!e.getShaderParameter(t,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(t)??a)}if(e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS))throw Error(e.getProgramInfoLog(r)??`着色器链接失败`);return r}for(let t of Object.keys(n)){let r=e.createTexture();if(!r)throw Error(`纹理创建失败 `+t);a[t]=r,e.bindTexture(e.TEXTURE_2D,r),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);let i=[`clouds`,`air`,`lamp`,`livingRoom`,`blueRoom`,`train`,`shirt`,`linen`,`hanger`,`steam`,`eastBalconies`,`westBalconies`].includes(t)||t.endsWith(`Lights`)||t.endsWith(`Glow`)||t.startsWith(`stem`)||t.startsWith(`shade`);e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,i?e.LINEAR_MIPMAP_LINEAR:e.LINEAR),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,t!==`clouds`),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,n[t]),i&&e.generateMipmap(e.TEXTURE_2D)}let m=c(e,a.clouds,s,i),b=s(_,l),x=s(_,g),S=e.getUniformLocation(x,`leds[0]`),C=e.getUniformLocation(x,`part`),w=e.getUniformLocation(x,`volume`),T=e.getUniformLocation(x,`needle`),E=e.getUniformLocation(x,`rect`);e.useProgram(x),e.uniform2f(e.getUniformLocation(x,`origin`),u.e,u.f),e.uniformMatrix2fv(e.getUniformLocation(x,`basis`),!1,[u.a,u.b,u.c,u.d]);let D=t=>e.getUniformLocation(b,t),O=D(`rect`),k=D(`basis`),A=D(`origin`),j=D(`opacity`),M=D(`light`),N=D(`depth`);return e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA),{begin(t,n){m(t,n),e.useProgram(b),e.uniform1f(M,n)},paint(n,i=1,o=v){e.bindTexture(e.TEXTURE_2D,a[n]);let{a:s,b:c,c:l,d:u,e:d,f}=o,[p,m,h,g]=t[n];if(e.uniform4f(O,p,m,h,g),e.uniformMatrix2fv(k,!1,[s,c,l,u]),e.uniform2f(A,d,f),e.uniform1f(j,i),e.uniform1f(N,y[n]??0),n===`train`){let t=e.drawingBufferWidth/r;e.enable(e.SCISSOR_TEST),e.scissor(Math.round(460*t),0,Math.round(927*t),e.drawingBufferHeight)}e.drawArrays(e.TRIANGLE_STRIP,0,4),n===`train`&&e.disable(e.SCISSOR_TEST)},radio(t,n,r){e.useProgram(x),e.uniform1i(C,2),e.uniform1f(w,t),e.uniform4f(E,278,47,48,48),e.drawArrays(e.TRIANGLE_STRIP,0,4),n!==void 0&&(e.uniform1i(C,1),e.uniform1f(T,h(n)),e.uniform4f(E,181,55,p,30),e.drawArrays(e.TRIANGLE_STRIP,0,4),r&&(e.uniform1i(C,0),e.uniform4f(E,20,53,16*d,8*f),e.uniform1fv(S,r),e.drawArrays(e.TRIANGLE_STRIP,0,4)))}}}function x(n,i){let a=n.getContext(`2d`,{alpha:!1});a.scale(n.width/r,n.height/e),a.translate(100,100);let[o,s,c,l]=t.clouds,g=a.createLinearGradient(0,0,0,440);g.addColorStop(0,`#56679b`),g.addColorStop(.53,`#f9af89`),g.addColorStop(.75,`#ffd28c`);let _=a.createRadialGradient(0,0,0,0,0,4);return _.addColorStop(0,`#ffb642ed`),_.addColorStop(.38,`#ff982fa8`),_.addColorStop(1,`#ff6d1000`),{begin(e){a.fillStyle=g,a.fillRect(-100,-100,r,542),a.drawImage(i.clouds,o+22*Math.sin(e*.025),s,c,l)},paint(e,n=1,r=v){a.save(),e===`train`&&(a.beginPath(),a.rect(360,0,927,900),a.clip()),a.globalAlpha=n,a.transform(r.a,r.b,r.c,r.d,r.e,r.f);let[o,s,c,l]=t[e];a.drawImage(i[e],o,s,c,l),a.restore()},radio(e,t,n){a.save(),a.transform(u.a,u.b,u.c,u.d,u.e,u.f),a.translate(302,71);for(let t=0;t<=24;t++){a.save();let n=t*100/24;a.rotate(m(n)),a.fillStyle=e>0&&n<=e?`#ffa64fed`:`#ffa64f5c`;let r=t%4?1:1.8;a.fillRect(20.5-r,-.75,r*2,1.5),a.restore()}if(a.rotate(m(e)),a.fillStyle=`#ffe3ab`,a.fillRect(3,-1,12,2),a.restore(),t!==void 0&&(a.save(),a.transform(u.a,u.b,u.c,u.d,u.e,u.f),a.translate(181,55),a.beginPath(),a.rect(0,0,p,30),a.clip(),a.fillStyle=`#ffe3a3`,a.fillRect(h(t)-1,0,2,30),a.restore(),n)){a.save(),a.transform(u.a,u.b,u.c,u.d,u.e,u.f),a.translate(20,53),a.fillStyle=_;for(let e=0;e<n.length;e++){if(!n[e])continue;let t=(e%16+.5)*d,r=(8-Math.floor(e/16)-.5)*f;a.globalAlpha=n[e]*.8,a.translate(t,r),a.fillRect(-4,-4,8,8),a.translate(-t,-r)}a.restore()}}}}async function S(t,o,s){let c=await i(o,s);o.throwIfAborted();function l(){let n=document.createElement(`canvas`),i=Math.min(1.5,Math.max(1,t.clientWidth*devicePixelRatio/r));return n.width=Math.round(r*i),n.height=Math.round(e*i),n}let u=l(),d=0,f=0,p,m=n,h,g=new AbortController;function _(){g.abort();let e=l();h=a(x(e,c)),h(d,f,p,m),t.replaceChildren(e)}o.addEventListener(`abort`,()=>{g.abort(),t.replaceChildren()},{once:!0});try{let e=u.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1});if(!e)throw Error(`设备未启用 WebGL 2`);if(h=a(b(e,c,g.signal)),h(0,0),e.isContextLost()||e.getError()!==e.NO_ERROR)throw Error(`首帧绘制失败`);u.addEventListener(`webglcontextlost`,_,{signal:g.signal,once:!0}),t.replaceChildren(u)}catch(e){console.warn(`切换至 Canvas 2D`,e),_()}return(e,t,r,i=n)=>{d=e,f=t,p=r,m=i,h(e,t,r,i)}}export{S as prepareScene};