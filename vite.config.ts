import { readFile } from 'node:fs/promises';
import { defineConfig } from 'vite';

export default defineConfig({
	base: './',
	publicDir: false,
	build: { sourcemap: false },
	plugins: [{
		name: 'strip-shader-comments',
		apply: 'build',
		enforce: 'pre',
		async load(id) {
			if (!id.endsWith('.frag?raw')) return;
			// WebGL 需要在浏览器里编译着色器。保留预处理指令的换行。
			const source = await readFile(id.split('?')[0], 'utf8');
			const shader = source.replace(/\/\/.*$/gm, '').split('\n')
				.map(line => line.trim()).filter(Boolean).join('\n');
			return `export default ${JSON.stringify(shader)}`;
		},
	}],
	oxc: { jsx: { runtime: 'automatic' } },
});
