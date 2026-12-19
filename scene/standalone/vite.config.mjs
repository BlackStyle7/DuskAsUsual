import { fileURLToPath } from 'node:url';

// 独立启动器从上一级读取场景，所有模块使用启动器安装的同一份 React。
export default {
	base: './',
	oxc: { jsx: { runtime: 'automatic' } },
	resolve: { dedupe: ['react', 'react-dom'] },
	server: { fs: { allow: [fileURLToPath(new URL('../', import.meta.url))] } },
};
