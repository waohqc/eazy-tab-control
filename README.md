# Eazy Tab Control

用习惯的快捷键管理标签页。Mac 用户安装后直接按 ⌘T 或 ⌘W 即可使用，标签栏的 + 和 × 也会按同样的规则工作。

- 新建 Chrome 默认新标签页时，可放在当前标签左侧、右侧、窗口开头或末尾，也可让焦点回到原标签。打开网页链接时保留原位置。
- 关闭当前标签后，可回到本窗口上次访问、来源、左侧、右侧、第一个或最后一个标签，也可交由 Chrome 选择。
- 从扩展弹窗或扩展自己的命令关闭最后一个标签时，可选择保留窗口。直接用 Chrome 关闭最后一个标签时，窗口照常关闭。

在工具栏弹窗调整常用规则，「完整设置」可预览新标签位置。无需账号。

## 安装与验证

需要 Chrome 102 或更高版本。从 [GitHub Releases](https://github.com/waohqc/eazy-tab-control/releases/latest) 下载安装包并解压。在 `chrome://extensions/` 开启开发者模式，点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的目录。扩展随 Chrome 界面语言显示，内置十种语言。

运行 `python3 scripts/package.py` 生成可上传至现有 Chrome Web Store 条目的 ZIP。开发者后台的商店说明、权限理由和审核测试步骤见 [提审说明](STORE.md)。

后台回归测试使用 Node.js 22.7+，运行 `node --test tests/background.test.mjs`。

[更新日志](CHANGELOG.md) · [隐私政策](PRIVACY.md)
