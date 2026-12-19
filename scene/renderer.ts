import { bounds, frameHeight, frameWidth, loadArt, margin, skyHeight, type Images, type Layer } from './layers';
import { createSky } from './sky';
import { createFrame, defaultVolume, volumeSteps, type Painter } from './timeline';
import fragment from './paint.frag?raw';
import { columns, rows } from './spectrum';

// 沿用原画中机身的局部坐标。点阵藏在宽 145、高 104 的扬声器格栅里。
const player = new DOMMatrix().translate(39, 681).rotate(3);
const cellWidth = 8, cellHeight = 10;
const dialWidth = 92;
const knobAngle = (volume: number) => (volume / 100 * 270 - 225) * Math.PI / 180;

// 前后两端留出短行程，让指针穿过表框。刻度区内保持匀速。
function needlePosition(progress: number) {
	const edge = (t: number) => Math.max(0, 1 - t / .01) ** 2;
	return 4 + 83 * progress - 6 * edge(progress) + 7 * edge(1 - progress);
}

const radioFragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform float leds[${columns * rows}];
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
		const float steps = ${volumeSteps}.;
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
		float dx = abs(uv.x * ${dialWidth}. - needle);
		float line = 1. - smoothstep(.45, 1.55, dx);
		float alpha = line + .25 * (1. - line) * exp(-.2 * dx * dx);
		color = vec4(mix(vec3(1., .55, .19), vec3(1., .89, .64), line) * alpha, alpha);
		return;
	}
	vec2 cell = uv * vec2(${columns}., ${rows}.);
	ivec2 id = ivec2(floor(cell));
	float amp = leds[(${rows - 1} - id.y) * ${columns} + id.x];
	vec2 p = (fract(cell) - .5) * vec2(${cellWidth}., ${cellHeight}.);
	float radius = length(p * vec2(.84, 1.));
	float core = 1. - smoothstep(1.05, 2.05, radius);
	float glow = exp(-.19 * radius * radius);
	// 竖向金属条的间距和原画一致。灯芯清晰，格栅边缘略透暖光。
	float grille = abs(mod(cell.x * ${cellWidth}. + 3. + 2.9, 5.8) - 2.9);
	float visibility = mix(.38, 1., smoothstep(.5, 1.45, grille));
	float alpha = amp * visibility * (.64 * core + .30 * glow);
	color = vec4(mix(vec3(.96, .32, .08), vec3(1., .68, .25), core) * alpha, alpha);
}`;

const vertex = `#version 300 es
uniform vec4 rect;
uniform mat2 basis;
uniform vec2 origin;
out vec2 uv;
out vec2 position;
void main() {
	uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
	position = origin + basis * (rect.xy + uv * rect.zw);
	gl_Position = vec4((position + ${margin}.) / vec2(${frameWidth / 2}., -${frameHeight / 2}.) + vec2(-1., 1.), 0., 1.);
}`;

const identity = new DOMMatrix();
const depth: Partial<Record<Layer, number>> = {
	towers: 1, horizon: 1, rooftops: .82, viaduct: .65, district: .38, eastWing: .38,
	train: .25, rail: .23, street: .2, floor: .1, coat: .1, table: .1,
};

function webgl(gl: WebGL2RenderingContext, images: Images, signal: AbortSignal): Painter {
	const textures = {} as Record<Layer, WebGLTexture>;
	const programs: WebGLProgram[] = [];
	signal.addEventListener('abort', () => {
		gl.useProgram(null);
		for (const texture of Object.values(textures)) gl.deleteTexture(texture);
		for (const program of programs) gl.deleteProgram(program);
	}, { once: true });

	function link(vs: string, fs: string) {
		const program = gl.createProgram();
		if (!program) throw new Error('WebGL 程序创建失败');
		programs.push(program);
		for (const [type, code] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
			const shader = gl.createShader(type);
			if (!shader) throw new Error('着色器创建失败');
			gl.shaderSource(shader, code);
			gl.compileShader(shader);
			gl.attachShader(program, shader);
			gl.deleteShader(shader);
			if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? code);
		}
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? '着色器链接失败');
		return program;
	}

	for (const name of Object.keys(images) as Layer[]) {
		const texture = gl.createTexture();
		if (!texture) throw new Error('纹理创建失败 ' + name);
		textures[name] = texture;
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		// 固定机位的建筑保持原始窗框细线，只为随距离缩放或倾斜的纹理生成缩略层。
		const mipmaps = ['clouds', 'air', 'lamp', 'livingRoom', 'blueRoom', 'train', 'shirt', 'linen', 'hanger', 'steam',
			'eastBalconies', 'westBalconies'].includes(name)
			|| name.endsWith('Lights') || name.endsWith('Glow')
			|| name.startsWith('stem') || name.startsWith('shade');
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
		// 云层由天空着色器混色，其余透明图层用预乘透明度，避免缩小时出现黑边。
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, name !== 'clouds');
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, images[name]);
		if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
	}
	const sky = createSky(gl, textures.clouds, link, signal);
	const program = link(vertex, fragment);
	const radioProgram = link(vertex, radioFragment);
	const leds = gl.getUniformLocation(radioProgram, 'leds[0]');
	const part = gl.getUniformLocation(radioProgram, 'part');
	const knob = gl.getUniformLocation(radioProgram, 'volume');
	const needle = gl.getUniformLocation(radioProgram, 'needle');
	const radioRect = gl.getUniformLocation(radioProgram, 'rect');
	gl.useProgram(radioProgram);
	gl.uniform2f(gl.getUniformLocation(radioProgram, 'origin'), player.e, player.f);
	gl.uniformMatrix2fv(gl.getUniformLocation(radioProgram, 'basis'), false, [player.a, player.b, player.c, player.d]);
	const uniform = (name: string) => gl.getUniformLocation(program, name);
	const rect = uniform('rect'), basis = uniform('basis'), origin = uniform('origin');
	const opacity = uniform('opacity'), light = uniform('light'), distance = uniform('depth');
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	return {
		begin(seconds, brightness) {
			sky(seconds, brightness);
			gl.useProgram(program);
			gl.uniform1f(light, brightness);
		},
		paint(layer, alpha = 1, matrix = identity) {
			gl.bindTexture(gl.TEXTURE_2D, textures[layer]);
			const { a, b, c, d, e, f } = matrix;
			const [x, y, w, h] = bounds[layer];
			gl.uniform4f(rect, x, y, w, h);
			gl.uniformMatrix2fv(basis, false, [a, b, c, d]);
			gl.uniform2f(origin, e, f);
			gl.uniform1f(opacity, alpha);
			gl.uniform1f(distance, depth[layer] ?? 0);
			if (layer === 'train') {
				const scale = gl.drawingBufferWidth / frameWidth;
				gl.enable(gl.SCISSOR_TEST);
				gl.scissor(Math.round((360 + margin) * scale), 0, Math.round(927 * scale), gl.drawingBufferHeight);
			}
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
			if (layer === 'train') gl.disable(gl.SCISSOR_TEST);
		},
		radio(volume, progress, dots) {
			gl.useProgram(radioProgram);
			gl.uniform1i(part, 2);
			gl.uniform1f(knob, volume);
			gl.uniform4f(radioRect, 278, 47, 48, 48);
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
			if (progress === undefined) return;
			gl.uniform1i(part, 1);
			gl.uniform1f(needle, needlePosition(progress));
			gl.uniform4f(radioRect, 181, 55, dialWidth, 30);
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
			if (!dots) return;
			gl.uniform1i(part, 0);
			gl.uniform4f(radioRect, 20, 53, columns * cellWidth, rows * cellHeight);
			gl.uniform1fv(leds, dots);
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		},
	};
}

function canvas2D(canvas: HTMLCanvasElement, images: Images): Painter {
	const ctx = canvas.getContext('2d', { alpha: false })!;
	ctx.scale(canvas.width / frameWidth, canvas.height / frameHeight);
	ctx.translate(margin, margin);
	const [cloudX, cloudY, cloudW, cloudH] = bounds.clouds;
	const sky = ctx.createLinearGradient(0, 0, 0, 440);
	sky.addColorStop(0, '#56679b');
	sky.addColorStop(.53, '#f9af89');
	sky.addColorStop(.75, '#ffd28c');
	const bulb = ctx.createRadialGradient(0, 0, 0, 0, 0, 4);
	bulb.addColorStop(0, '#ffb642ed');
	bulb.addColorStop(.38, '#ff982fa8');
	bulb.addColorStop(1, '#ff6d1000');
	return {
		begin(seconds) {
			ctx.fillStyle = sky;
			ctx.fillRect(-margin, -margin, frameWidth, skyHeight + 2);
			ctx.drawImage(images.clouds, cloudX + 22 * Math.sin(seconds * .025), cloudY, cloudW, cloudH);
		},
		paint(layer, alpha = 1, matrix = identity) {
			ctx.save();
			if (layer === 'train') {
				ctx.beginPath();
				ctx.rect(360, 0, 927, 900);
				ctx.clip();
			}
			ctx.globalAlpha = alpha;
			ctx.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
			const [x, y, w, h] = bounds[layer];
			ctx.drawImage(images[layer], x, y, w, h);
			ctx.restore();
		},
		radio(volume, progress, dots) {
			ctx.save();
			ctx.transform(player.a, player.b, player.c, player.d, player.e, player.f);
			ctx.translate(302, 71);
			for (let tick = 0; tick <= volumeSteps; tick++) {
				ctx.save();
				const percent = tick * 100 / volumeSteps;
				ctx.rotate(knobAngle(percent));
				ctx.fillStyle = volume > 0 && percent <= volume ? '#ffa64fed' : '#ffa64f5c';
				const size = tick % 4 ? 1 : 1.8;
				ctx.fillRect(20.5 - size, -.75, size * 2, 1.5);
				ctx.restore();
			}
			ctx.rotate(knobAngle(volume));
			ctx.fillStyle = '#ffe3ab';
			ctx.fillRect(3, -1, 12, 2);
			ctx.restore();
			if (progress === undefined) return;
			ctx.save();
			ctx.transform(player.a, player.b, player.c, player.d, player.e, player.f);
			ctx.translate(181, 55);
			ctx.beginPath();
			ctx.rect(0, 0, dialWidth, 30);
			ctx.clip();
			ctx.fillStyle = '#ffe3a3';
			ctx.fillRect(needlePosition(progress) - 1, 0, 2, 30);
			ctx.restore();
			if (!dots) return;
			ctx.save();
			ctx.transform(player.a, player.b, player.c, player.d, player.e, player.f);
			ctx.translate(20, 53);
			ctx.fillStyle = bulb;
			for (let i = 0; i < dots.length; i++) {
				if (!dots[i]) continue;
				const x = (i % columns + .5) * cellWidth;
				const y = (rows - Math.floor(i / columns) - .5) * cellHeight;
				ctx.globalAlpha = dots[i] * .8;
				ctx.translate(x, y);
				ctx.fillRect(-4, -4, 8, 8);
				ctx.translate(-x, -y);
			}
			ctx.restore();
		},
	};
}

export async function prepareScene(host: HTMLElement, signal: AbortSignal, progress: (fraction: number) => void) {
	const images = await loadArt(signal, progress);
	signal.throwIfAborted();
	function surface() {
		const canvas = document.createElement('canvas');
		const scale = Math.min(1.5, Math.max(1, host.clientWidth * devicePixelRatio / frameWidth));
		canvas.width = Math.round(frameWidth * scale);
		canvas.height = Math.round(frameHeight * scale);
		return canvas;
	}
	const canvas = surface();
	let elapsed = 0, storyTime = 0;
	let lastDots: Float32Array | undefined;
	let lastVolume = defaultVolume;
	let draw: ReturnType<typeof createFrame>;
	const gpu = new AbortController();
	function fallback() {
		gpu.abort();
		const backup = surface();
		draw = createFrame(canvas2D(backup, images));
		draw(elapsed, storyTime, lastDots, lastVolume);
		host.replaceChildren(backup);
	}
	signal.addEventListener('abort', () => {
		gpu.abort();
		host.replaceChildren();
	}, { once: true });
	try {
		const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
		if (!gl) throw new Error('设备未启用 WebGL 2');
		draw = createFrame(webgl(gl, images, gpu.signal));
		draw(0, 0);
		if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error('首帧绘制失败');
		canvas.addEventListener('webglcontextlost', fallback, { signal: gpu.signal, once: true });
		host.replaceChildren(canvas);
	} catch (error) {
		console.warn('切换至 Canvas 2D', error);
		fallback();
	}
	return (seconds: number, t: number, dots?: Float32Array, volume = defaultVolume) => {
		elapsed = seconds;
		storyTime = t;
		lastDots = dots;
		lastVolume = volume;
		draw(seconds, t, dots, volume);
	};
}
