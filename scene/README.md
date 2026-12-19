# 黄昏照旧

- [作品说明](./DESIGN.md) 收录中英文标题、展示用短简介，以及画面、音乐和交互的设计细节。
- [接入文档](./INTEGRATION.md) 说明如何选择接入方式、对接宿主遮罩和进度条，并提供可直接使用的 React 示例。

整个 `scene/` 目录可以单独复制，跳过 `node_modules/` 和 `dist/` 即可。画面、着色器、乐器采样和[音源署名](./samples/CREDITS.txt)都随目录提供。运行时无需原项目的布局、终端、路由或后端。

## 独立运行

使用 Node.js 22.12 以上版本和 pnpm。在 `scene/` 下执行

```sh
cd standalone
pnpm install --frozen-lockfile
pnpm run dev
```

打开终端打印的本地地址。独立页面带加载进度和失败重试。若浏览器要求交互才能播放声音，点击「确定」开启声音，点击「取消」只播放画面。

## 部署到静态站点

在 `standalone/` 下执行

```sh
pnpm run build
pnpm run preview
```

把 `standalone/dist/` 内的全部文件部署到同一个 HTTP 或 HTTPS 目录。资源使用相对路径，支持子目录。不要用 `file://` 直接打开。其他技术栈可以用 iframe 加载部署后的地址。

## 嵌入 React 页面

在 React + Vite 项目中安装 Less，使用 `vite/client` 类型，复制 `scene/` 到源码目录。只嵌入组件时可以省略 `standalone/`。组件使用浏览器的 DOM、Web Audio 和 WebGL 2，WebGL 不可用时会切换至 Canvas 2D。在客户端渲染并给父容器设置高度。

```tsx
import { DuskScene } from './scene';

export function Evening() {
  return <div style={{ height: '100dvh' }}><DuskScene /></div>;
}
```

组件的所有属性均可省略。宿主有自己的导航遮罩时，请按[接入文档](./INTEGRATION.md)接收进度，在 `onReady` 中关闭遮罩并解除暂停。

画面以 1600 × 900 的原构图为中心，四周各补绘 100 像素，完整画幅为 1800 × 1100。场景按容器尺寸居中等比取景。以原画像素计算，16:9 保留原构图，16:10 上下各展开 50 像素，2:1 左右各展开 100 像素。容器宽高比在 16:11 到 2:1 之间时画面铺满容器，超出范围时居中留边，确保原构图完整可见。

页面隐藏时自动暂停。播放时用上下方向键或滚轮调节乐器音量。旋钮从静音到满档分为 24 格，默认第 8 格，显示 33%。满档增益是默认的 3 倍，环境声和列车音量保持不变。嵌入带滚动的页面时，可用 iframe 隔离窗口事件。组件卸载时会停止动画、解除监听并释放画布和音频资源。
