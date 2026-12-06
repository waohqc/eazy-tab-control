<p align="center"><img src="assets/icon-128.png" width="64" height="64" alt=""></p>
<h1 align="center">Eazy Tab Control</h1>
<p align="center">新标签开在哪，关掉后回到哪，都按你的习惯来。</p>
<p align="center"><a href="README.md">English</a> · <strong>简体中文</strong></p>

## 在 Mac 上试一下

假设你正在一个标签页里写东西，旁边还开着几份参考资料。按 <kbd>⌘</kbd> + <kbd>T</kbd>，默认会在写作页右侧紧挨着打开一个新标签，并切换过去。查完资料，按 <kbd>⌘</kbd> + <kbd>W</kbd> 就能回到刚才的写作页。

这两个都是 Chrome 自带的快捷键，装好就能用，无需绑键。用鼠标点标签栏的 **+** 新建、点 **×** 关闭，也会应用同一套规则。

## 从 GitHub 安装

1. 在[最新发布页](https://github.com/waohqc/eazy-tab-control/releases/latest)下载扩展 ZIP 包，解压到一个会长期保留的文件夹。
2. 在 Chrome 102 或更高版本中打开 `chrome://extensions/`，开启右上角的**开发者模式**。
3. 点击**加载已解压的扩展程序**，选中包含 `manifest.json` 的文件夹。现在就可以直接试用原生快捷键了。

## 调成你顺手的方式

从 Chrome 的扩展程序菜单打开 **Eazy Tab Control**，就能调整常用规则。进入**完整设置**还可以预览新标签的位置。界面随 Chrome 的显示语言切换，支持十种语言。

| 操作 | 可以怎么设置 |
| --- | --- |
| 新建标签页 | 放在当前标签左侧、右侧、窗口开头或末尾。可以立即切换，也可以留在当前页继续阅读。 |
| 关闭当前标签 | 回到这个窗口上次访问的标签、打开当前页的来源标签、左侧或右侧标签、首个或末尾标签，也可以交给 Chrome 选择。 |
| 关闭最后一个标签 | 用扩展里的**关闭当前**可以保留窗口并打开一个新标签。用 Chrome 原生快捷键或 **×** 关闭最后一个标签时，窗口照常关闭。 |

位置规则适用于 Chrome 默认的新标签页。从网页链接打开的标签会保留原来的位置。设置页里的**扩展专用快捷键**可以按需使用，留空也能用 ⌘T 和 ⌘W。

![完整设置页面，预览中新标签位于 B 的右侧，关闭后回到上次访问的标签](docs/images/settings-zh-CN.png)

## 隐私

扩展在本机检查新标签的初始地址，用来识别 Chrome 默认的新标签页。标签 ID 和排列顺序只保留在本次浏览器会话中。开启 Chrome 同步后，四项偏好设置可随账号同步。扩展无需注册，也没有统计服务或开发者服务器。[阅读隐私政策](PRIVACY.md)

## 本地开发

用**加载已解压的扩展程序**选中仓库根目录即可调试。后台回归测试需要 Node.js 22.7 或更高版本，打包使用 Python 3。

```sh
node --test tests/background.test.mjs
python3 scripts/package.py
```

生成的扩展 ZIP 位于 `dist/`。[更新日志](CHANGELOG.md) · [商店提审说明](STORE.md) · [MIT 许可证](LICENSE)
