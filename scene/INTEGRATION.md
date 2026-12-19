# 黄昏照旧 · 接入文档

**独立运行无需对接任何业务接口。** 场景自带画面、配乐、进度提示、声音授权和失败重试。需要沿用宿主的导航遮罩时，宿主负责显示遮罩和决定何时播放，场景负责准备资源并通知宿主。

## 选择接入方式

| 使用场景 | 交付内容 | 宿主需要做什么 |
| --- | --- | --- |
| 独立网站或独立路由 | [独立启动器](./standalone/main.tsx)构建出的 `standalone/dist/` 全部内容 | 按[运行和部署说明](./README.md)发布到静态站点，直接访问页面 |
| 其他技术栈内嵌 | 上述静态站点的 URL | 用 iframe 打开，加载、授权和重试由框内页面处理 |
| React 页面直接播放 | 复制 `scene/` 源码，可省略 `standalone/` | 给容器设置宽高，挂载 `<DuskScene />` |
| React 导航页统一管理多个场景 | 同上 | 用 `paused` 控制播放，用三个回调更新进度、撤下遮罩和处理失败 |

复制源码时保留目录结构、`art/`、`sky/`、`samples/` 与[音源署名](./samples/CREDITS.txt)。无需复制原项目中位于 `scene/` 外的路由入口和布局组件。场景只请求随包发布的静态资源，无需配置 API 地址、账号或密钥。

## React 接口

从 [scene/index.tsx](./index.tsx) 导入具名组件 `DuskScene` 和可选类型 `DuskSceneProps`。所有属性均可省略。

```ts
export interface DuskSceneProps {
  paused?: boolean;
  onProgress?: (percent: number, message?: string) => void | Promise<void>;
  onReady?: () => void;
  onError?: (stage: string, reason: unknown) => void;
}
```

| 属性 | 行为与接入约定 |
| --- | --- |
| `paused` | 默认 `false`。设为 `true` 后仍会加载和绘制首帧，同时隐藏内置加载、失败提示和声音对话框，暂停播放并停用全局音量控制。恢复时从原位置继续。 |
| `onProgress` | 每次初始化从 0 递增到 100，可能跳过中间数值。进度包含图像准备、采样解码和配乐合成。仅部分更新附带 `message`，其余更新可沿用上一条文字。采用 0～1 的进度条需传入 `percent / 100`。 |
| `onReady` | 首帧已绘制、配乐已合成、最后一次进度更新完成后，在下一动画帧调用。此时即可揭开遮罩。浏览器的有声播放许可仍可能需要用户确认。 |
| `onError` | 初始化失败时传入最近一次报告的阶段文字和原始异常。宿主可展示阶段、记录异常，保留遮罩并提供重试。浏览器拦截自动播放由场景内部处理。 |

**以 `onReady` 作为入场信号。** 场景只等待 `onProgress(100, …)` 返回的 Promise。若终端需要排队写入，可在最后一次更新时返回写入完成的 Promise。请勿让它等待 `onReady`，否则双方会互相等待。

## 宿主自带导航遮罩

把示例放在与 `scene/` 同级的 `EveningPage.tsx` 中。场景从一开始就挂载在遮罩下。若等到准备完成才挂载，加载流程将无法开始。

```tsx
import { useState } from 'react';
import { DuskScene } from './scene';

export function EveningPage({ menuOpen = false }: { menuOpen?: boolean }) {
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [percent, setPercent] = useState(0);
  const [label, setLabel] = useState('准备场景');

  function retry() {
    setPercent(0);
    setLabel('准备场景');
    setPhase('loading');
    setAttempt(value => value + 1);
  }

  return (
    <div style={{ position: 'relative', height: '100dvh' }}>
      <DuskScene
        key={attempt}
        paused={phase !== 'ready' || menuOpen}
        onProgress={(value, message) => {
          setPercent(value);
          if (message) setLabel(message);
        }}
        onReady={() => setPhase('ready')}
        onError={(stage, reason) => {
          console.error(stage, reason);
          setLabel(stage + '失败');
          setPhase('failed');
        }}
      />
      {phase !== 'ready' && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid',
          placeContent: 'center', background: '#111326', color: '#ffdda2' }}>
          <p role="status">{label}</p>
          {phase === 'failed'
            ? <button onClick={retry}>重新加载</button>
            : <progress value={percent} max={100} aria-label="场景准备进度" />}
        </div>
      )}
    </div>
  );
}
```

示例中的加载遮罩随 `phase` 关闭。`menuOpen` 供外部导航再次打开时暂停场景，默认关闭。若导航本身就是加载遮罩，选择场景后让导航保持可见，在 `onReady` 中同时将状态设为 `ready` 并关闭导航。短暂的退场动画可以与场景开头同时播放。

- **返回同一场景**时保持组件挂载和 `key` 不变，切换 `paused` 即可。只用 CSS 隐藏组件仍可能听到声音。
- **加载失败**时更换 `key`，新实例会从头准备资源。使用默认内置界面时，直接点击「重新加载」即可。
- **离开场景**时卸载组件。组件自行解除监听、停止播放并释放画布和音频上下文。浏览器标签页切到后台时也会自动暂停。

## iframe 嵌入

将 `src` 替换为已部署的独立页面地址。

```html
<iframe title="黄昏照旧" src="/dusk/" allow="autoplay"
  style="display:block;width:100%;height:100dvh;border:0"></iframe>
```

`allow="autoplay"` 允许浏览器按站点策略尝试自动播放。独立页面未提供 `postMessage` 通信协议，父页面的 iframe `load` 事件只表示页面加载，无法确认场景合成进度。宿主若要精确控制揭幕时机和暂停，可采用上面的 React 接口。

## 环境与验收

- **构建**　独立启动器使用 Node.js 22.12+、pnpm、React 19 和 Vite 8。接入已有 React + Vite 工程时，安装 Less，TypeScript 启用 `vite/client` 类型。源码使用 CSS Modules、`import.meta.glob`、`?raw` 和 `?url&no-inline`。使用服务端渲染的项目应在客户端动态导入场景，模块初始化时会使用 `DOMMatrix`。
- **显示**　确保挂载时容器已有尺寸。使用支持 CSS 容器查询单位、原生 `dialog`、Web Audio 和 MP3 解码的现代浏览器。WebGL 2 不可用时切换至 Canvas 2D。仅观看画面也会先准备声音资源。
- **声音**　允许自动播放时直接入场。受限时，点「确定」尝试开启声音，点「取消」或按 Esc 只看画面。有声播放期间，窗口的上下键和垂直滚轮调节乐器音量。带滚动内容的宿主页可使用 iframe 隔离交互。

接入后可按下表检查关键行为。

| 操作 | 预期结果 |
| --- | --- |
| 首次加载，保持 `paused={true}` | 进度到达 100，收到 `onReady`，遮罩下没有提前播放 |
| 解除暂停，再打开并关闭导航 | 若需要则出现声音对话框，播放后再切换导航能从原位置继续 |
| 在开发环境让一项采样请求失败，恢复后重试 | 宿主收到 `onError`，重建后能再次收到 `onReady` |
| 切换到其他场景并卸载组件 | 旧场景停止发声，上下键和滚轮恢复宿主行为 |
