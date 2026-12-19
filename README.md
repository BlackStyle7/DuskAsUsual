# 黄昏照旧 · Dusk As Usual

在项目根目录运行以下命令。根目录的 `main.tsx` 直接挂载 `scene/index.tsx` 导出的场景。随源码保留的 `scene/standalone/` 是另一个独立示例，本项目无需在其中安装依赖或执行命令。

## 本地开发

使用 Node.js 22.12 或更高版本和 pnpm 11.8.0。首次运行时安装依赖。

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

打开终端显示的地址，默认端口为 5173。首次加载需要在浏览器中合成配乐。如果出现声音提示，点「确定」播放音乐和环境声，点「取消」只看画面。播放音乐时可用上下键或滚轮调节音量。

## 构建与预览

```sh
pnpm run build
pnpm run preview
```

构建会检查 TypeScript 并生成根目录下的 `dist/`。预览默认使用 4173 端口。修改源码后请重新构建，再预览或发布。

## 在本地构建，发布到 GitHub Pages

源码保留在本机。不要把项目根目录推送到公开仓库。发布脚本在临时目录中创建独立的 Git 仓库，仅提交构建后的 `index.html`、静态资源和 `.nojekyll`。浏览器运行所需的 JavaScript、着色器、图片和音频仍可被访客查看或下载。

1. 使用 BlackStyle7 登录 GitHub，[创建空的公开仓库 DuskAsUsual](https://github.com/new?name=DuskAsUsual)。若已有专用的空仓库，可跳过此步。
2. 本机安装 Git 后，在项目根目录运行 `pnpm run check:pages` 可离线构建并检查发布提交。
3. 在项目根目录运行 `pnpm run deploy:pages`，按 Git 提示授权 BlackStyle7。脚本重新构建后推送到 `BlackStyle7/DuskAsUsual` 的 `gh-pages` 分支。
4. 首次推送后打开 [Settings → Pages](https://github.com/BlackStyle7/DuskAsUsual/settings/pages)，选择 **Deploy from a branch**、**gh-pages**、**/ (root)** 并保存。发布完成后访问 [黄昏照旧](https://blackstyle7.github.io/DuskAsUsual/)。

后续更新只需在本机运行 `pnpm run deploy:pages`。如果现有 `gh-pages` 分支最近一次提交来自其他发布流程，脚本会停止。请先核对仓库和分支。

## 其他静态服务器

也可以把 `dist/` 下的 `index.html` 和整个 `assets/` 目录一起上传。资源使用相对路径，支持部署到站点根目录或子目录（例如 `/dusk/`）。保留音源署名文件，使用 HTTP 或 HTTPS 访问。服务器无需运行 Node.js。

如需更新 ZIP 包，在 Windows 项目根目录完成构建后执行以下命令。

```powershell
tar.exe -a -c -f dusk-as-usual.zip -C dist index.html assets
```
