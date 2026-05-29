const SETTINGS_KEY = "eazyTab.settings";

const DEFAULT_SETTINGS = {
  newTabPosition: "after-current",
  newTabActive: true,
  closeReturnTarget: "last-active",
  closeLastTabAction: "replace"
};

const COMMAND_LABELS = {
  "eazy-new-tab": "newShortcut",
  "eazy-close-tab": "closeShortcut"
};

let currentSettings = { ...DEFAULT_SETTINGS };
let toastTimer;

function t(key, fallback) {
  return window.EazyI18n?.t(key, fallback) || fallback;
}

async function readSettings() {
  const result = await chrome.storage.sync.get({ [SETTINGS_KEY]: DEFAULT_SETTINGS });
  currentSettings = { ...DEFAULT_SETTINGS, ...(result[SETTINGS_KEY] || {}) };
  return currentSettings;
}

async function saveSettings(nextSettings, message = t("toastSaved", "已保存")) {
  currentSettings = { ...DEFAULT_SETTINGS, ...nextSettings };
  await chrome.storage.sync.set({ [SETTINGS_KEY]: currentSettings });
  renderSettings(currentSettings);
  showToast(message);
}

function renderSettings(settings) {
  document.querySelectorAll("[data-setting]").forEach((group) => {
    const key = group.dataset.setting;
    group.querySelectorAll("button").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.value === settings[key]);
    });
  });

  document.querySelector("#newTabActive").checked = settings.newTabActive;
  document.querySelector("#closeLastTabAction").value = settings.closeLastTabAction;
}

function displayShortcut(shortcut) {
  return shortcut || t("shortcutDisabled", "未启用");
}

async function renderCommands() {
  const commands = await chrome.commands.getAll();
  for (const command of commands) {
    const elementId = COMMAND_LABELS[command.name];
    if (!elementId) {
      continue;
    }

    document.querySelector(`#${elementId}`).textContent = displayShortcut(command.shortcut);
  }
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 1800);
}

async function openShortcutManager() {
  try {
    await chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
    showToast(t("toastShortcutsOpened", "已打开快捷键激活页"));
  } catch (error) {
    await navigator.clipboard?.writeText("chrome://extensions/shortcuts");
    showToast(t("toastShortcutsCopied", "已复制地址，请粘贴到地址栏打开"));
  }
}

function wireControls() {
  document.querySelectorAll("[data-setting] button").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.closest("[data-setting]").dataset.setting;
      saveSettings({ ...currentSettings, [key]: button.dataset.value });
    });
  });

  document.querySelector("#newTabActive").addEventListener("change", (event) => {
    saveSettings({ ...currentSettings, newTabActive: event.target.checked });
  });

  document.querySelector("#closeLastTabAction").addEventListener("change", (event) => {
    saveSettings({ ...currentSettings, closeLastTabAction: event.target.value });
  });

  document.querySelector("#resetSettings").addEventListener("click", () => {
    saveSettings(DEFAULT_SETTINGS, t("toastReset", "已恢复默认设置"));
  });

  document.querySelector("#openShortcuts").addEventListener("click", openShortcutManager);
}

document.addEventListener("DOMContentLoaded", async () => {
  window.EazyI18n?.apply();
  wireControls();
  renderSettings(await readSettings());
  await renderCommands();
});
