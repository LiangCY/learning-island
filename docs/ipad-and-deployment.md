# iPad 使用、PWA 与远程部署

学习探险岛可以直接部署为静态网站。第一版不需要账号、数据库或常驻 Node.js 服务：练习、奖励、伙伴、小屋、卡片、游戏、画作和草稿仍保存在设备浏览器里。

## 本机预览

运行 `npm start` 并在本机打开 [学习探险岛](http://localhost:4173/)。预览服务只监听 `127.0.0.1`。要在 iPad 使用，请部署到 HTTPS 网站。

## 部署到 HTTPS 静态托管

在项目目录中打包并运行测试。

```bash
npm run package:site
npm test
```

将 **`outputs/site/` 的内容作为网站根目录**发布。使用 Git 集成时，构建命令填 `npm run package:site`，输出目录填 `outputs/site`。无需上传 `screenshots/`、`work/`、`outputs/`、`log/` 或其他本机目录。

当前页面、模块和素材路径都从 `/` 开始，适合 `https://example.com/` 或托管平台提供的根域名。不要直接发布到 `https://example.com/learning-island/` 这种子目录。GitHub 项目 Pages 默认是子目录，需要额外改造路径；根域名静态托管更直接。

静态部署无需 `/api/reports`。成绩单在设备上生成、预览和下载 PNG；本机运行时原来的自动截图保存接口仍保留。

## 在 iPad 添加到主屏幕

1. 用 Safari 打开部署后的 HTTPS 地址。
2. 点分享菜单，选择「添加到主屏幕」；若有「作为 Web App 打开」，保持开启。
3. 从主屏幕图标打开应用。请固定使用同一入口，浏览器和主屏幕应用的记录可能各自保存。
4. 在页脚「安装与离线」点击「准备全部离线素材」，联网等待完成。当前图片约 75 MB，界面会显示进度。

普通访问会缓存应用代码和已用过的图片。准备全部素材后，首次进入其他小游戏也不依赖网络。缓存可能被浏览器清理，清理后重新联网准备；存档与离线素材缓存分别保存。

Apple 的操作说明见 [在 iPad 上将网站变成 App](https://support.apple.com/en-gb/guide/ipad/ipad8f1f7a29/ipados)。离线缓存的 HTTPS 要求见 [Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)。

## 发布更新

每次修改代码或素材后，都运行 `npm run package:site`，然后测试并重新发布 `outputs/site/`。脚本根据代码和素材内容生成离线版本，测试会检查清单是否过期，且排除仓库忽略的历史素材。

新版本会在后台准备，已有窗口继续使用当前版本，避免练习或画作中途被刷新。联网后关闭该网址的所有窗口和主屏幕 App，再重新打开即可切换新版；在「安装与离线」重新准备全部素材以恢复完整离线能力。更新不会删除浏览器中的存档。
