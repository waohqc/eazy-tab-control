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

function t(key, fallback) {
  return window.EazyI18n?.t(key, fallback) || fallback;
}

async function readSettings() {
  const result = await chrome.storage.sync.get({ [SETTINGS_KEY]: DEFAULT_SETTINGS });
  currentSettings = { ...DEFAULT_SETTINGS, ...(result[SETTINGS_KEY] || {}) };
  return currentSettings;
}

async function saveSetting(key, value) {
  currentSettings = { ...currentSettings, [key]: value };
  await chrome.storage.sync.set({ [SETTINGS_KEY]: currentSettings });
  renderSettings(currentSettings);
}

function renderSettings(settings) {
  document.querySelectorAll("[data-setting]").forEach((group) => {
    const key = group.dataset.setting;
    group.querySelectorAll("button").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.value === settings[key]);
    });
  });

  document.querySelector("#newTabActive").checked = settings.newTabActive;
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

async function openShortcutManager() {
  try {
    await chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
  } catch (error) {
    await navigator.clipboard?.writeText("chrome://extensions/shortcuts");
  }
}

function wireControls() {
  document.querySelectorAll("[data-setting] button").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.closest("[data-setting]").dataset.setting;
      saveSetting(key, button.dataset.value);
    });
  });

  document.querySelector("#newTabActive").addEventListener("change", (event) => {
    saveSetting("newTabActive", event.target.checked);
  });

  document.querySelector("#runNew").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "run-action", action: "new-tab" });
  });

  document.querySelector("#runClose").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "run-action", action: "close-tab" });
  });

  document.querySelector("#openOptions").addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });

  document.querySelector("#openShortcuts").addEventListener("click", openShortcutManager);
}

document.addEventListener("DOMContentLoaded", async () => {
  window.EazyI18n?.apply();
  wireControls();
  renderSettings(await readSettings());
  await renderCommands();
});
