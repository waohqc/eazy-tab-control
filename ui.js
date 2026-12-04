import { choices, normalize, readSettings, SETTINGS_KEY } from "./settings.js";

const t = key => chrome.i18n.getMessage(key);
const controls = document.querySelectorAll("[data-setting]");
const status = document.querySelector(".status");
let timer;
function notify(text) {
  clearTimeout(timer);
  status.textContent = text;
  timer = setTimeout(() => { status.textContent = ""; }, 4000);
}

function render(settings) {
  for (const control of controls) {
    const value = settings[control.dataset.setting];
    if (control.type === "checkbox") control.checked = value;
    else control.value = value;
  }
  const preview = document.querySelector(".tab-preview");
  if (preview) {
    const slots = { first: -1, "before-current": 1, "after-current": 3, last: 5 };
    document.querySelector("#previewNew").style.order = slots[settings.newTabPosition];
    preview.classList.toggle("focus-new", settings.newTabActive);
  }
}

async function renderCommands() {
  const commands = await chrome.commands.getAll();
  for (const badge of document.querySelectorAll("[data-command]")) {
    badge.textContent = commands.find(command => command.name === badge.dataset.command)?.shortcut || t("shortcutDisabled");
  }
}

async function send(message) {
  const result = await chrome.runtime.sendMessage(message);
  if (!result?.ok) throw new Error("Worker operation failed");
}

function onClick(selector, operation) {
  document.querySelector(selector)?.addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await operation();
    } catch {
      notify(t("operationFailed"));
    } finally {
      button.disabled = false;
    }
  });
}

async function init() {
  document.documentElement.lang = chrome.i18n.getUILanguage().replaceAll("_", "-");
  for (const element of document.querySelectorAll("[data-i18n]")) element.textContent = t(element.dataset.i18n);
  for (const control of controls) {
    const key = control.dataset.setting;
    if (choices[key]) {
      for (const [value, label] of Object.entries(choices[key])) control.add(new Option(t(label), value));
    }
    control.addEventListener("change", async () => {
      const value = control.type === "checkbox" ? control.checked : control.value;
      try {
        await send({ type: "save-setting", key, value });
        notify(t("toastSaved"));
      } catch {
        notify(t("operationFailed"));
        render(await readSettings());
      }
    });
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes[SETTINGS_KEY]) render(normalize(changes[SETTINGS_KEY].newValue));
  });
  onClick("#openOptions", () => chrome.runtime.openOptionsPage());
  onClick("#openShortcuts", () => chrome.tabs.create({ url: "chrome://extensions/shortcuts" }));
  onClick("#resetSettings", async () => {
    await send({ type: "reset-settings" });
    notify(t("toastReset"));
  });
  for (const button of document.querySelectorAll("[data-action]")) {
    onClick('[data-action="' + button.dataset.action + '"]', async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) throw new Error("No active tab");
      await send({ type: "run-action", action: button.dataset.action, tabId: tab.id, windowId: tab.windowId });
      window.close();
    });
  }
  window.addEventListener("focus", () => renderCommands().catch(() => notify(t("operationFailed"))));
  render(await readSettings());
  await renderCommands();
}

init().catch(() => notify(t("operationFailed")));
