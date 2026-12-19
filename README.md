# 黄昏照旧 · Dusk As Usual

下班后，你独自坐在未来都市的露台上。对面的窗灯陆续亮起，手边的收音机里，忽然有一把大提琴接住了钢琴的尾音。列车驶过，一切照旧。只是下一次琴声停顿时，你会多等一会儿。

[在线体验](https://blackstyle7.github.io/DuskAsUsual/) · [完整设计手记](./scene/DESIGN.md) · [场景接入指南](./scene/INTEGRATION.md) · [音源署名](./scene/samples/CREDITS.txt)

![黄昏时从露台望向城市，落日悬在高架轨道上方，桌上摆着收音机和饮料罐](./docs/screenshots/terrace.png)

## 给观众留一个座位

> 我一边竭尽全力地逃离孤独，一边小心翼翼地维护着它。

镜头一直留在露台上。你可以看对面哪一户先亮起厨房的灯，等一缕热气从窗口升起来。也可以低头看花箱里的枝叶随风晃动，影子扫过身边那片空着的地板。

收音机里的钢琴起初总能独自弹完一句。大提琴回应了两次之后，钢琴渐渐省去最后一个音，停下来等它。

![列车从右侧驶入高架轨道，亮着灯的车窗掠过楼群，左下角收音机的灯点暗了下来](./docs/screenshots/passing-train.png)

## 列车驶过的前两秒

第一次听到第 68 秒时，留意钢琴。大提琴还在回应，钢琴已经弹回了开头。又过了两秒，列车的声音才从右边传来。

车声最响时，收音机上的灯点反而暗了下来。它们跟着钢琴和弦乐的强弱变化。等车尾远去，你会听见钢琴正在弹的半句。

第 95 秒，指针移出刻度，音乐停下。风和街道的声音又陪你坐了 15 秒。钢琴再度响起时，对面的窗灯、晾衣绳和飞行器仍沿着各自的节奏继续变化。

## 观看与聆听

首次加载时，浏览器会合成配乐。若出现声音提示，点「确定」开启音乐和环境声，点「取消」或按 Esc 只看画面。

播放时用 ↑ / ↓ 或鼠标滚轮调节乐器音量。收音机旋钮共有 24 格，默认第 8 格。把它拧到零，仍能听见风声、街道声和列车声。

## 本地开发

使用 Node.js 22.12 或更高版本和 pnpm 11.8.0。在项目根目录执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

打开终端显示的地址，默认端口为 5173。根目录的 [main.tsx](./main.tsx) 直接挂载 [DuskScene](./scene/index.tsx)。`scene/standalone/` 是独立示例，无需在其中重复安装依赖。

## 构建与预览

```sh
pnpm run build
pnpm run preview
```

构建会检查 TypeScript 并生成根目录下的 `dist/`。预览默认使用 4173 端口。修改源码后请重新构建，再预览或发布。

## 在本地构建，发布到 GitHub Pages

发布脚本在临时目录中创建独立的 Git 仓库，仅向 `gh-pages` 分支提交构建后的 `index.html`、静态资源和 `.nojekyll`。它不会更改 `main` 分支的内容或仓库的可见性。

1. 本机安装 Git 后，在项目根目录运行 `pnpm run check:pages` 可离线构建并检查发布提交。
2. 运行 `pnpm run deploy:pages`，使用对 `BlackStyle7/DuskAsUsual` 有写入权限的账号完成 Git 授权。
3. 首次推送后打开 [Settings → Pages](https://github.com/BlackStyle7/DuskAsUsual/settings/pages)，选择 **Deploy from a branch**、**gh-pages**、**/ (root)** 并保存。

后续更新只需在本机运行 `pnpm run deploy:pages`。如果现有 `gh-pages` 分支最近一次提交来自其他发布流程，脚本会停止。请先核对仓库和分支。

## 其他静态服务器

也可以把 `dist/` 下的 `index.html` 和整个 `assets/` 目录一起上传。资源使用相对路径，支持部署到站点根目录或子目录（例如 `/dusk/`）。保留音源署名文件，使用 HTTP 或 HTTPS 访问。服务器无需运行 Node.js。

如需更新 ZIP 包，在 Windows 项目根目录完成构建后执行以下命令。

```powershell
tar.exe -a -c -f dusk-as-usual.zip -C dist index.html assets
```
