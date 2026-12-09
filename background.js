import { defaults, readSettings, SETTINGS_KEY, validSetting } from "./settings.js";

const HISTORY_KEY = "eazyTab.activationHistory";
const HISTORY_LIMIT = 80;
const layoutKey = windowId => "eazyTab.layout." + windowId;
const controlledCreations = new Set();
const controlledClosures = new Set();
const awaitingUrl = new Map();
const automaticActivations = new Map();

async function readLayout(windowId) {
  const key = layoutKey(windowId);
  return (await chrome.storage.session.get(key))[key] ?? [];
}

function writeLayout(windowId, layout) {
  return chrome.storage.session.set({ [layoutKey(windowId)]: layout });
}

function tabEntry(tab) {
  return { id: tab.id, opener: tab.openerTabId ?? null };
}

async function insertTab(windowId, index, entry) {
  const layout = (await readLayout(windowId)).filter(item => item.id !== entry.id);
  layout.splice(index, 0, entry);
  await writeLayout(windowId, layout);
}

// Serialize read/modify/write operations, including updates from different windows.
let pending = Promise.resolve();
function enqueue(operation) {
  const result = pending.then(operation);
  pending = result.catch(error => console.warn("Eazy Tab Control", error.message));
  return result;
}

async function editHistory(edit) {
  const stored = await chrome.storage.session.get(HISTORY_KEY);
  const history = stored[HISTORY_KEY] ?? {};
  edit(history);
  await chrome.storage.session.set({ [HISTORY_KEY]: history });
}

function remember(history, windowId, tabId) {
  const previous = history[windowId] ?? [];
  history[windowId] = [tabId, ...previous.filter(id => id !== tabId)].slice(0, HISTORY_LIMIT);
}

function forget(tabId, windowId) {
  return editHistory(history => {
    const remaining = (history[windowId] ?? []).filter(id => id !== tabId);
    if (remaining.length) history[windowId] = remaining;
    else delete history[windowId];
  });
}

function primeHistory() {
  return enqueue(async () => {
    const tabs = await chrome.tabs.query({});
    const windows = new Map();
    for (const tab of tabs.sort((a, b) => a.index - b.index)) {
      if (!windows.has(tab.windowId)) windows.set(tab.windowId, []);
      windows.get(tab.windowId).push(tabEntry(tab));
    }
    for (const [id, layout] of windows) await writeLayout(id, layout);
    const active = tabs.filter(tab => tab.active);
    await editHistory(history => {
      for (const tab of active) remember(history, tab.windowId, tab.id);
    });
  });
}

function newTabIndex(position, current, tabs) {
  const firstUnpinned = tabs.filter(tab => tab.pinned).length;
  if (position === "last") return tabs.length;
  if (position === "first") return firstUnpinned;
  const index = position === "after-current" ? current.index + 1 : current.index;
  return Math.max(firstUnpinned, index);
}

async function closeTarget(target, current, tabs) {
  const others = tabs.filter(tab => tab.id !== current.id);
  const right = others.find(tab => tab.index > current.index);
  const left = others.filter(tab => tab.index < current.index).at(-1);
  let preferred;
  switch (target) {
    case "chrome-default": return;
    case "left": preferred = left; break;
    case "right": preferred = right; break;
    case "first": preferred = others[0]; break;
    case "last": preferred = others.at(-1); break;
    case "opener": preferred = others.find(tab => tab.id === current.openerTabId); break;
    case "last-active": {
      const stored = await chrome.storage.session.get(HISTORY_KEY);
      const recent = stored[HISTORY_KEY]?.[current.windowId] ?? [];
      const id = recent.find(id => others.some(tab => tab.id === id));
      preferred = others.find(tab => tab.id === id);
      break;
    }
  }
  return preferred ?? right ?? left;
}

async function runAction(action, commandTab) {
  const settings = await readSettings();
  const tabs = await chrome.tabs.query(commandTab ? { windowId: commandTab.windowId } : { currentWindow: true });
  tabs.sort((a, b) => a.index - b.index);
  const current = commandTab ? tabs.find(tab => tab.id === commandTab.id) : tabs.find(tab => tab.active);
  if (!current) throw new Error("Tab is no longer available");
  const windowId = current.windowId;

  if (action === "new-tab") {
    const created = await chrome.tabs.create({
      windowId, openerTabId: current.id,
      index: newTabIndex(settings.newTabPosition, current, tabs),
      active: settings.newTabActive
    });
    controlledCreations.add(created.id);
    return;
  }

  if (tabs.length === 1 && settings.closeLastTabAction === "replace") {
    const replacement = await chrome.tabs.create({ windowId, active: true });
    controlledCreations.add(replacement.id);
  } else if (tabs.length > 1 && current.active) {
    if (settings.closeReturnTarget === "opener" && current.openerTabId == null) {
      current.openerTabId = (await readLayout(windowId)).find(item => item.id === current.id)?.opener;
    }
    const target = await closeTarget(settings.closeReturnTarget, current, tabs);
    if (target) await chrome.tabs.update(target.id, { active: true });
  }
  await chrome.tabs.remove(current.id);
  controlledClosures.add(current.id);
}

chrome.runtime.onInstalled.addListener(primeHistory);
chrome.runtime.onStartup.addListener(primeHistory);
chrome.tabs.onActivated.addListener(({ tabId, windowId }) =>
  enqueue(async () => {
    // A native close can briefly activate a neighbor before Eazy selects
    // the requested tab. Do not count that transient focus as a visit.
    const transient = automaticActivations.get(windowId);
    automaticActivations.delete(windowId);
    if (transient !== tabId) await editHistory(history => remember(history, windowId, tabId));
  }));
// Chrome creates the tab before Eazy positions it. Only the browser's own
// new-tab URL qualifies. Links, restored background tabs, and popup actions
// retain their original placement.
function defaultNewTab(url) {
  return url === "chrome://newtab/" || url === "chrome://new-tab-page/";
}

async function placeNativeTab(id, windowId, anchorId) {
  const tabs = (await chrome.tabs.query({ windowId })).sort((a, b) => a.index - b.index);
  const tab = tabs.find(item => item.id === id);
  if (!tab?.active || tab.pinned || !defaultNewTab(tab.pendingUrl || tab.url)) return;
  const others = tabs.filter(item => item.id !== id);
  const anchorIndex = others.findIndex(item => item.id === anchorId);
  if (anchorIndex < 0) return;
  const settings = await readSettings();
  const index = newTabIndex(settings.newTabPosition, { index: anchorIndex }, others);
  if (index !== tab.index) await chrome.tabs.move(id, { index });
  if (!settings.newTabActive && (await chrome.tabs.get(id)).active) {
    await chrome.tabs.update(anchorId, { active: true });
  }
}

chrome.tabs.onCreated.addListener(tab => enqueue(async () => {
  const entry = tabEntry(tab);
  const controlled = controlledCreations.delete(tab.id);
  if (!controlled && tab.active && !tab.pinned) {
    const url = tab.pendingUrl || tab.url;
    if (!url || defaultNewTab(url)) {
      // Chrome can assign the current tab as opener for both ⌘T and the + button.
      let anchor = entry.opener;
      if (anchor === null) {
        const history = (await chrome.storage.session.get(HISTORY_KEY))[HISTORY_KEY];
        anchor = history?.[tab.windowId]?.find(id => id !== tab.id);
      }
      if (anchor !== undefined) {
        if (defaultNewTab(url)) {
          entry.opener = anchor;
          await insertTab(tab.windowId, tab.index, entry);
          await placeNativeTab(tab.id, tab.windowId, anchor);
          return;
        }
        awaitingUrl.set(tab.id, anchor);
      }
    }
  }
  await insertTab(tab.windowId, tab.index, entry);
}));

chrome.tabs.onUpdated.addListener((id, change, tab) => {
  if (!change.url) return;
  // Queue even when onCreated has not yet finished its asynchronous work.
  enqueue(async () => {
    const anchor = awaitingUrl.get(id);
    awaitingUrl.delete(id);
    if (anchor === undefined || !defaultNewTab(change.url)) return;
    const layout = await readLayout(tab.windowId);
    const entry = layout.find(item => item.id === id);
    if (entry) {
      entry.opener = anchor;
      await writeLayout(tab.windowId, layout);
    }
    await placeNativeTab(id, tab.windowId, anchor);
  });
});

chrome.tabs.onMoved.addListener((id, info) => enqueue(async () => {
  const layout = await readLayout(info.windowId);
  const entry = layout.find(item => item.id === id);
  if (entry) await insertTab(info.windowId, info.toIndex, entry);
}));

async function removeFromWindow(id, windowId, applyRules) {
  awaitingUrl.delete(id);
  const layout = await readLayout(windowId);
  const index = layout.findIndex(item => item.id === id);
  const history = (await chrome.storage.session.get(HISTORY_KEY))[HISTORY_KEY];
  try {
    if (!applyRules || index < 0 || history?.[windowId]?.[0] !== id) return;
    const settings = await readSettings();
    if (settings.closeReturnTarget === "chrome-default") return;
    const tabs = await chrome.tabs.query({ windowId });
    // Resolve adjacency in the strip immediately before removal. Chrome
    // has already shifted all tabs to the right of the closed tab left.
    const before = tabs.map(tab => ({ ...tab, index: tab.index >= index ? tab.index + 1 : tab.index }))
      .sort((a, b) => a.index - b.index);
    const closed = { id, windowId, index, openerTabId: layout[index].opener };
    const target = await closeTarget(settings.closeReturnTarget, closed, before);
    if (target && !target.active) {
      const chromeChoice = tabs.find(tab => tab.active);
      await chrome.tabs.update(target.id, { active: true });
      if (chromeChoice) automaticActivations.set(windowId, chromeChoice.id);
    }
  } finally {
    await writeLayout(windowId, layout.filter(item => item.id !== id));
    await forget(id, windowId);
  }
}

chrome.tabs.onRemoved.addListener((id, info) => enqueue(async () => {
  const controlled = controlledClosures.delete(id);
  awaitingUrl.delete(id);
  if (!info.isWindowClosing) await removeFromWindow(id, info.windowId, !controlled);
}));
chrome.tabs.onDetached.addListener((id, info) =>
  enqueue(() => removeFromWindow(id, info.oldWindowId, false)));
chrome.tabs.onAttached.addListener((id, info) => enqueue(async () => {
  const tab = await chrome.tabs.get(id);
  await insertTab(info.newWindowId, info.newPosition, tabEntry(tab));
  if (tab.active) await editHistory(history => remember(history, info.newWindowId, id));
}));
chrome.tabs.onReplaced.addListener((added, removed) => enqueue(async () => {
  const tab = await chrome.tabs.get(added);
  const layout = await readLayout(tab.windowId);
  for (const entry of layout) {
    if (entry.id === removed) entry.id = added;
    if (entry.opener === removed) entry.opener = added;
  }
  await writeLayout(tab.windowId, layout);
  await editHistory(history => {
    if (history[tab.windowId]) history[tab.windowId] = history[tab.windowId].map(id => id === removed ? added : id);
  });
}));
chrome.windows.onRemoved.addListener(id => enqueue(async () => {
  automaticActivations.delete(id);
  await chrome.storage.session.remove(layoutKey(id));
  await editHistory(history => { delete history[id]; });
}));

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "eazy-new-tab") enqueue(() => runAction("new-tab", tab));
  if (command === "eazy-close-tab") enqueue(() => runAction("close-tab", tab));
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  let operation;
  if (message?.type === "run-action" && ["new-tab", "close-tab"].includes(message.action)) {
    if (!Number.isInteger(message.tabId) || !Number.isInteger(message.windowId)) return false;
    operation = () => runAction(message.action, { id: message.tabId, windowId: message.windowId });
  } else if (message?.type === "save-setting" && validSetting(message.key, message.value)) {
    operation = async () => {
      const settings = await readSettings();
      settings[message.key] = message.value;
      await chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
    };
  } else if (message?.type === "reset-settings") {
    operation = () => chrome.storage.sync.set({ [SETTINGS_KEY]: defaults });
  } else {
    return false;
  }
  enqueue(operation).then(() => respond({ ok: true }), () => respond({ ok: false }));
  return true;
});
