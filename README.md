# Eazy Tab Control

一个 Manifest V3 Chrome 插件，用来控制：

- 新增标签页出现在哪里：当前右侧、当前左侧、窗口开头、窗口末尾
- 关闭当前标签页后回到哪里：上次访问、左侧、右侧、来源标签、第一个、最后一个、Chrome 默认
- 新建后是否立即切换过去
- 关闭最后一个标签页时是否先创建空白页

## 安装

1. 打开 `chrome://extensions/`
2. 开启右上角「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择本目录：`/Users/qiancheng/Documents/eazychrometab`

## 快捷键

插件已经声明默认快捷键：

- 新增标签页：macOS 为 `Command+T`，Windows/Linux 为 `Ctrl+T`
- 关闭标签页：macOS 为 `Command+W`，Windows/Linux 为 `Ctrl+W`

Chrome 会优先保留浏览器原生命令，所以这些默认组合很可能显示为未启用。进入 `chrome://extensions/shortcuts` 后，可以激活 Chrome 允许的组合，例如：

- `Command+Shift+Y` / `Ctrl+Shift+Y`
- `Command+Shift+U` / `Ctrl+Shift+U`

插件弹窗和设置页都有「去激活快捷键」入口。

## 多语言

扩展会跟随 Chrome 界面语言自动切换文案，当前内置：

- 简体中文、繁体中文
- English
- 日本語、한국어
- Español、Français、Deutsch
- Português do Brasil、Русский
