const SETTINGS_KEY = "eazyTab.settings";
const HISTORY_KEY = "eazyTab.activationHistory";
const MAX_HISTORY_PER_WINDOW = 80;

const DEFAULT_SETTINGS = {
  newTabPosition: "after-current",
  newTabActive: true,
  closeReturnTarget: "last-active",
  closeLastTabAction: "replace"
};

function getSessionStorage() {
  return chrome.storage.session || chrome.storage.local;
}

async function readSettings() {
  const result = await chrome.storage.sync.get({ [SETTINGS_KEY]: DEFAULT_SETTINGS });
  return { ...DEFAULT_SETTINGS, ...(result[SETTINGS_KEY] || {}) };
}

async function writeDefaultSettings() {
  const result = await chrome.storage.sync.get(SETTINGS_KEY);
  if (!result[SETTINGS_KEY]) {
    await chrome.storage.sync.set({ [SETTINGS_KEY]: DEFAULT_SETTINGS });
  }
}

async function readHistory() {
  const result = await getSessionStorage().get({ [HISTORY_KEY]: {} });
  return result[HISTORY_KEY] || {};
}

async function writeHistory(history) {
  await getSessionStorage().set({ [HISTORY_KEY]: history });
}

async function pushActivatedTab(windowId, tabId) {
  if (!Number.isInteger(windowId) || !Number.isInteger(tabId)) {
    return;
  }

  const history = await readHistory();
  const key = String(windowId);
  const nextStack = [tabId, ...(history[key] || []).filter((id) => id !== tabId)];
  history[key] = nextStack.slice(0, MAX_HISTORY_PER_WINDOW);
  await writeHistory(history);
}

async function removeTabFromHistory(windowId, tabId) {
  if (!Number.isInteger(tabId)) {
    return;
  }

  const history = await readHistory();
  const keys = Number.isInteger(windowId) ? [String(windowId)] : Object.keys(history);

  for (const key of keys) {
    history[key] = (history[key] || []).filter((id) => id !== tabId);
    if (history[key].length === 0) {
      delete history[key];
    }
  }

  await writeHistory(history);
}

async function primeActivationHistory() {
  const activeTabs = await chrome.tabs.query({ active: true });
  await Promise.all(activeTabs.map((tab) => pushActivatedTab(tab.windowId, tab.id)));
}

async function getCurrentTab(commandTab) {
  if (commandTab?.id && commandTab.windowId !== chrome.windows.WINDOW_ID_NONE) {
    return commandTab;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function getWindowTabs(windowId) {
  const tabs = await chrome.tabs.query({ windowId });
  return tabs.sort((a, b) => a.index - b.index);
}

function clampIndex(index, tabsLength) {
  return Math.max(0, Math.min(index, tabsLength));
}

function getPinnedBoundary(tabs) {
  return tabs.filter((tab) => tab.pinned).length;
}

function resolveNewTabIndex(position, currentTab, tabs) {
  if (!currentTab) {
    return tabs.length;
  }

  switch (position) {
    case "before-current":
      return clampIndex(currentTab.index, tabs.length);
    case "first":
      return clampIndex(currentTab.pinned ? 0 : getPinnedBoundary(tabs), tabs.length);
    case "last":
      return tabs.length;
    case "after-current":
    default:
      return clampIndex(currentTab.index + 1, tabs.length);
  }
}

async function createControlledTab(commandTab) {
  const settings = await readSettings();
  const currentTab = await getCurrentTab(commandTab);
  const windowId = currentTab?.windowId;

  if (!Number.isInteger(windowId)) {
    await chrome.tabs.create({ active: settings.newTabActive });
    return;
  }

  const tabs = await getWindowTabs(windowId);
  const index = resolveNewTabIndex(settings.newTabPosition, currentTab, tabs);
  const createProps = {
    windowId,
    active: settings.newTabActive,
    index
  };

  if (currentTab?.id) {
    createProps.openerTabId = currentTab.id;
  }

  await chrome.tabs.create(createProps);
}

function findById(tabs, tabId) {
  return tabs.find((tab) => tab.id === tabId);
}

function adjacentTab(tabs, currentTab, direction) {
  const offset = direction === "left" ? -1 : 1;
  return tabs.find((tab) => tab.index === currentTab.index + offset);
}

async function findLastActiveTab(windowId, currentTab, tabs) {
  const history = await readHistory();
  const stack = history[String(windowId)] || [];

  for (const tabId of stack) {
    if (tabId !== currentTab.id) {
      const match = findById(tabs, tabId);
      if (match) {
        return match;
      }
    }
  }

  return undefined;
}

async function resolveCloseTarget(setting, currentTab, tabs) {
  const fallbackOrder = [
    () => adjacentTab(tabs, currentTab, "right"),
    () => adjacentTab(tabs, currentTab, "left"),
    () => tabs.find((tab) => tab.id !== currentTab.id)
  ];

  const resolvers = {
    "last-active": () => findLastActiveTab(currentTab.windowId, currentTab, tabs),
    left: () => adjacentTab(tabs, currentTab, "left"),
    right: () => adjacentTab(tabs, currentTab, "right"),
    opener: () => findById(tabs, currentTab.openerTabId),
    first: () => tabs.find((tab) => tab.id !== currentTab.id),
    last: () => [...tabs].reverse().find((tab) => tab.id !== currentTab.id),
    "chrome-default": () => undefined
  };

  const target = await resolvers[setting]?.();
  if (target || setting === "chrome-default") {
    return target;
  }

  for (const getFallback of fallbackOrder) {
    const fallback = await getFallback();
    if (fallback) {
      return fallback;
    }
  }

  return undefined;
}

async function closeControlledTab(commandTab) {
  const settings = await readSettings();
  const currentTab = await getCurrentTab(commandTab);

  if (!currentTab?.id || !Number.isInteger(currentTab.windowId)) {
    return;
  }

  const tabs = await getWindowTabs(currentTab.windowId);

  if (tabs.length <= 1) {
    if (settings.closeLastTabAction === "replace") {
      await chrome.tabs.create({
        windowId: currentTab.windowId,
        index: currentTab.index + 1,
        active: true
      });
    }
    await chrome.tabs.remove(currentTab.id);
    return;
  }

  const target = await resolveCloseTarget(settings.closeReturnTarget, currentTab, tabs);

  if (target?.id && target.id !== currentTab.id) {
    await chrome.tabs.update(target.id, { active: true });
  }

  await chrome.tabs.remove(currentTab.id);
}

chrome.runtime.onInstalled.addListener(() => {
  writeDefaultSettings();
  primeActivationHistory();
});

chrome.runtime.onStartup.addListener(() => {
  primeActivationHistory();
});

chrome.tabs.onActivated.addListener(({ tabId, windowId }) => {
  pushActivatedTab(windowId, tabId);
});

chrome.tabs.onRemoved.addListener((tabId, removeInfo) => {
  if (!removeInfo.isWindowClosing) {
    removeTabFromHistory(removeInfo.windowId, tabId);
  }
});

chrome.windows.onRemoved.addListener(async (windowId) => {
  const history = await readHistory();
  delete history[String(windowId)];
  await writeHistory(history);
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "eazy-new-tab") {
    createControlledTab(tab);
  }

  if (command === "eazy-close-tab") {
    closeControlledTab(tab);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "run-action" && message.action === "new-tab") {
    createControlledTab(sender.tab).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message?.type === "run-action" && message.action === "close-tab") {
    closeControlledTab(sender.tab).then(() => sendResponse({ ok: true }));
    return true;
  }

  return false;
});
