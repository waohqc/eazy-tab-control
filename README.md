<p align="center"><img src="assets/icon-128.png" width="64" height="64" alt=""></p>
<h1 align="center">Eazy Tab Control</h1>
<p align="center">Choose where a new Chrome tab opens and where you land when you close it.</p>
<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

## Try it on your Mac

Say you’re writing in one tab with several reference tabs open. Press <kbd>⌘</kbd> + <kbd>T</kbd>. With the default settings, a fresh tab opens immediately to the right of your writing and takes focus. When you’re done, press <kbd>⌘</kbd> + <kbd>W</kbd> and you’re back where you were writing.

These are Chrome’s built-in shortcuts. They work as soon as you install the extension. Clicking **+** or **×** on the tab strip applies the same rules.

## Install from GitHub

1. Download the extension ZIP from the [latest release](https://github.com/waohqc/eazy-tab-control/releases/latest) and unzip it into a folder you’ll keep.
2. In Chrome 102 or later, open `chrome://extensions/` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`. You can start using your usual shortcuts right away.

## Make it yours

Click **Eazy Tab Control** in Chrome’s extensions menu to change the everyday settings. Open **Full settings** to preview your tab layout. The interface follows Chrome’s display language and includes ten translations.

| When you… | What you can choose |
| --- | --- |
| Open a new tab | Place it before or after the current tab, or at either end of the window. Switch to it immediately or keep reading the current tab. |
| Close the active tab | Return to the last active tab in this window, the tab that opened it, a neighbor, the first or last tab, or Chrome’s default choice. |
| Close the last tab | Use **Close current** in the extension to keep the window open with a fresh tab. Chrome’s own close shortcut or **×** closes the window. |

The placement rule applies to Chrome’s default new-tab page. Links you open in new tabs keep their usual positions. The separate shortcuts shown under **Extension shortcuts** are optional.

![Full settings showing a new tab after B and the return target set to Last active](docs/images/settings-en.png)

## Privacy

Eazy checks a new tab’s initial address locally to recognize Chrome’s new-tab page. Tab IDs and their order stay in the current browser session. Only your four preferences can sync across devices through Chrome Sync. The extension has no account, analytics or developer-operated server. [Read the privacy policy](PRIVACY.md)

## Development

To work on the extension, load this repository’s root folder with **Load unpacked**. Run the background tests with Node.js 22.7+ and build the extension ZIP with Python 3.

```sh
node --test tests/background.test.mjs
python3 scripts/package.py
```

The ZIP is written to `dist/`. [Changelog (中文)](CHANGELOG.md) · [Store submission notes (中文)](STORE.md) · [MIT License](LICENSE)
