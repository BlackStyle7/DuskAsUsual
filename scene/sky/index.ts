import fragment from './sky.frag?raw';
import { bounds, frameWidth, frameHeight, margin, skyHeight } from '../layers';

// 一个铺满天空的三角形。坐标直接对应定稿画幅，不随鼠标或滚动改变。
const vertex = `#version 300 es
out vec2 point;
void main() {
	vec2 p = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
	point = vec2(p.x, 1.-p.y);
	gl_Position = vec4(2.*p-1., 0., 1.);
}`;


export function createSky(gl: WebGL2RenderingContext, clouds: WebGLTexture,
	link: (vs: string, fs: string) => WebGLProgram, signal: AbortSignal) {
	const program = link(vertex, fragment);
	gl.useProgram(program);
	gl.uniform3f(gl.getUniformLocation(program, 'skyBounds'), frameWidth, skyHeight, margin);
	gl.uniform4f(gl.getUniformLocation(program, 'cloudBounds'), ...bounds.clouds);
	const time = gl.getUniformLocation(program, 'seconds');
	const glow = gl.getUniformLocation(program, 'light');
	// 将开销较大的云层留在独立帧缓冲中，列车和植物可以按自己的频率重画。
	const buffer = gl.createFramebuffer();
	const sky = gl.createTexture();
	if (!buffer || !sky) throw new Error('无法分配天空缓存');
	signal.addEventListener('abort', () => {
		gl.deleteFramebuffer(buffer);
		gl.deleteTexture(sky);
	}, { once: true });
	gl.bindTexture(gl.TEXTURE_2D, sky);
	gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, frameWidth, skyHeight);
	gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
	gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sky, 0);
	if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
		throw new Error('天空缓存不可用');
	}

	let last = -1;
	let lastLight = -1;
	return (seconds: number, light: number) => {
		if (seconds - last >= .08 || Math.abs(light - lastLight) >= .005) {
			gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
			gl.viewport(0, 0, frameWidth, skyHeight);
			gl.useProgram(program);
			gl.bindTexture(gl.TEXTURE_2D, clouds);
			gl.uniform1f(time, seconds);
			gl.uniform1f(glow, light);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			last = seconds;
			lastLight = light;
		}
		// 浏览器呈现后可能丢弃默认缓冲。先初始化本帧，避免首次绘制街区时清掉刚拷入的天空。
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.bindFramebuffer(gl.READ_FRAMEBUFFER, buffer);
		const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
		gl.blitFramebuffer(0, 0, frameWidth, skyHeight, 0, h - Math.round(h * skyHeight / frameHeight), w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
		gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
		gl.viewport(0, 0, w, h);
	};
}
