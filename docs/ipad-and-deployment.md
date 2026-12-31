# iPad 使用、PWA 与远程部署

学习探险岛可以直接部署为静态网站。第一版不需要账号、数据库或常驻 Node.js 服务：练习、奖励、伙伴、小屋、卡片、游戏、画作和草稿仍保存在设备浏览器里，通过 JSON 存档手动转移。

## 本机预览

运行 `npm start` 并在本机打开 [学习探险岛](http://localhost:4173/)。预览服务只监听 `127.0.0.1`。要在 iPad 使用，请部署到 HTTPS 网站。

## 部署到 HTTPS 静态托管

在项目目录中打包并运行测试。

```bash
npm run package:site
npm test
```

将 **`outputs/site/` 的内容**发布到网站根目录或子目录。用 ZIP 上传时，确保 `index.html` 位于压缩包顶层。使用 Git 集成时，构建命令填 `npm run package:site`，输出目录填 `outputs/site`。无需上传 `screenshots/`、`work/`、`outputs/`、`log/` 或其他本机目录。

同一份文件可以发布到 `https://example.com/`、`https://example.com/learning-island/` 或更深的目录。子目录地址要以 `/` 结尾。请让服务器将 `/learning-island` 重定向到 `/learning-island/`，也可以直接打开 `/learning-island/index.html`。页面切换使用 `#/home` 等片段，无需配置路由重写。

请确认入口目录下的 `app.js`、`sw.js` 和 `manifest.webmanifest` 可访问，且托管平台允许注册 Service Worker。各目录的离线缓存分别管理，同一浏览器里同源的不同目录共享存档。换域名或端口之前请先导出存档。

静态部署无需 `/api/reports`。成绩单在设备上生成、预览和下载 PNG；本机运行时原来的自动截图保存接口仍保留。

## 更新花生壳站点

主入口是 [eleven.gicp.fun](https://eleven.gicp.fun/)，[原短链](https://gicp.fun/s/gprquw/) 指向同一份托管内容。两个入口的浏览器存档分开保存，日常练习请固定用主入口。

### 日常发布

在已配置的电脑上，从项目根目录运行以下命令。正式发布会直接覆盖线上内容，包含当前工作区尚未提交的网页改动。只想检查时运行第一条即可。

```bash
npm run deploy:hsk -- --dry-run
npm run deploy:hsk
```

两条命令都会先用花生壳账号查询有效站点，核对资源 ID 和名称 `learning-island.zip`，再执行 `npm run package:site` 和 `npm test`。通过后只压缩 `outputs/site/` 的内容，把产物保存到 `outputs/hsk/<离线版本>/learning-island.zip`。

正式发布调用 `file-hosting update`，指定原资源 ID、入口 `index.html` 和非交互确认参数 `--yes`。不要用普通的 `host` 或 `deploy` 更新已有站点，这两个命令会创建新资源。脚本会比对主入口和原短链的首页、`app.js`、`sw.js`、`manifest.webmanifest` 及 `offline-manifest.js`，全部一致后输出发布版本。

### 首次配置或更换电脑

需要 Node.js 18+、npm、npx 和系统命令 `zip`，已在 macOS 上验证。项目通过 npx 调用固定版本的[花生壳 CLI](https://hsk.oray.com/doc/cli-setup.md)，无需全局安装或启动内网穿透。首次使用需联网下载 CLI。登录过期时只需重新执行登录命令，按提示在本机浏览器打开授权链接。

```bash
npm run hsk -- download
npm run hsk -- auth login --method loopback --format json
npm run hsk -- file-hosting list --name learning-island.zip --format json
```

在[网站托管控制台](https://console-hsk-ng.oray.com/zh/console/file-hosting?page=1&size=20)核对文件名、创建时间、短链与绑定域名。确认对应的 `resourceId` 后，将下面的占位文字替换为完整数字。ID 要按字符串保存，以免丢失精度。若资源重名，先确认目标再写入。

```bash
mkdir -p work
printf '%s\n' '替换为已核对的资源ID' > work/hsk-resource-id
```

`work/` 和 `outputs/` 都已被 Git 忽略。账号登录态由 CLI 管理，项目中无需填写令牌或密码。

### 核验与回退

上传成功后，若网络超时或缓存尚未刷新，先运行以下命令。它只读取本地文件和公网内容，保留当前线上版本。

```bash
npm run deploy:hsk -- --verify-only
```

花生壳覆盖更新后无法直接找回旧文件，请保留已验证的版本 ZIP。需要回退时，在[网站托管控制台](https://console-hsk-ng.oray.com/zh/console/file-hosting?page=1&size=20)找到同一行的「更新」，上传旧版 ZIP。回退后按旧包中的 `offline-manifest.js` 核对线上版本。若浏览器仍显示旧页面，关闭该站点所有标签页及主屏幕应用后重新打开，避免清除存档。

## 在 iPad 添加到主屏幕

1. 用 Safari 打开部署后的 HTTPS 地址。
2. 点分享菜单，选择「添加到主屏幕」；若有「作为 Web App 打开」，保持开启。
3. 从主屏幕图标打开应用，再导入原来的存档。
4. 在页脚「设备与存档」点击「准备全部离线素材」，联网等待完成。当前图片约 85 MiB，界面会显示进度。

普通访问会缓存应用代码和已用过的图片。准备全部素材后，首次进入其他小游戏也不依赖网络。缓存可能被浏览器清理，清理后重新联网准备；存档与离线素材缓存分别保存。

Apple 的操作说明见 [在 iPad 上将网站变成 App](https://support.apple.com/en-gb/guide/ipad/ipad8f1f7a29/ipados)。离线缓存的 HTTPS 要求见 [Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)。

## 把本机记录搬到 iPad

1. 在**原来一直使用的电脑网址和浏览器**打开应用。`localhost` 和 `127.0.0.1` 的存档也不同。
2. 页脚「设备与存档」→「导出全部存档」，得到 JSON 文件。
3. 用 AirDrop、iCloud 文件或其他文件传输方式把 JSON 传到 iPad。
4. 从 iPad 主屏幕图标打开应用 →「设备与存档」→选择 JSON 导入。
5. 核对导出时间、练习次数、累计化石数量和两科答题进度，下载 iPad 当前备份并确认文件已保存，然后点击「替换记录并导入」。

这会把完整进度搬过去，包括口算和古诗词草稿、成长积分、小屋币、游戏币、已抽卡片、未开化石和拼装进度、鱼缸、棋局、画作、草稿、作品展示墙和拼图。成绩 PNG 不打包进 JSON，可以根据导入的练习记录重新生成。

仅导入来自自己设备的 JSON 文件，大小上限为 20 MB。旧版存档没有古诗词草稿，导入后会清空本机原有的古诗词草稿。

导入采用整份替换，避免金币消费、奖励和游戏状态被分别合并。存档不完整、格式错误、版本不支持会拒绝导入；写入失败会尝试恢复原来的记录，也保留导入前已下载的备份。导入时请关闭同一地址的其他应用窗口，避免另一个窗口继续写入旧进度。

这是一种**手动转移进度**，不是自动云同步。轮流换设备玩时，从刚玩的设备导出最新存档，再导入下一台；两台设备同时各玩一份，会产生无法自动合并的进度。也建议定期导出备份。固定使用同一正式网址和主屏幕入口；浏览器、主屏幕 App、地址或端口变化时，不要假定旧记录自动共享。

## 发布更新

每次修改代码或素材后，都运行 `npm run package:site`，然后测试并重新发布 `outputs/site/`。脚本根据代码和素材内容生成离线版本，测试会检查清单是否过期，且排除仓库忽略的历史素材。

应用启动、恢复联网或回到前台时会检查更新。也可以打开「设备与存档」点「检查更新」。新版准备好后点「立即更新」切换，点「稍后」可继续使用当前版本。再次手动检查可以找回提示。口算、古诗词答题、游戏和考古期间暂不显示提示，回到首页后再更新。若还有其他窗口打开同一站点，请先关闭其他窗口。

新版本按文件内容核对缓存。未变的图片继续使用，已缓存但发生变化的图片和应用代码在后台准备。准备过全部离线素材的设备还会补齐新增图片。下载或校验失败时保留当前版本，可联网后重试。浏览器清理缓存后，仍需重新准备离线素材。版本切换不会清除浏览器存档。

首次从没有「检查更新」按钮的旧版升级时，请联网打开网站，等「设备与存档」提示新版已准备好后，关闭该站点所有标签页和主屏幕 App，再重新打开。首次迁移会在本机校验旧文件，可能临时占用额外存储空间。
