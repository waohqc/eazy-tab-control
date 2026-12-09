// Run the shipped worker through its Chrome event listeners, with in-memory Chrome APIs.
import { test } from "node:test";
import assert from "node:assert/strict";

function event() {
  const listeners = [];
  return {
    addListener: callback => listeners.push(callback),
    fire: (...args) => listeners.forEach(callback => callback(...args))
  };
}

function storage() {
  let values = {};
  return {
    async remove(key) { delete values[key]; },
    async get(key) { return { [key]: structuredClone(values[key]) }; },
    async set(update) { values = { ...values, ...structuredClone(update) }; }
  };
}

const tabs = new Map();
const calls = [];
globalThis.chrome = {
  runtime: { onInstalled: event(), onStartup: event(), onMessage: event() },
  commands: { onCommand: event() },
  windows: { onRemoved: event() },
  storage: { sync: storage(), session: storage() },
  tabs: {
    onCreated: event(), onMoved: event(), onUpdated: event(), onReplaced: event(), onAttached: event(),
    onActivated: event(), onRemoved: event(), onDetached: event(),
    async query({ windowId, active }) {
      return [...tabs.values()].filter(t => (windowId === undefined || t.windowId === windowId)
        && (active === undefined || t.active === active));
    },
    async update(id, options) { calls.push(["update", id, options]); },
    async create(options) { calls.push(["create", options]); return { id: 100 }; },
    async remove(id) {
      calls.push(["remove", id]);
      chrome.tabs.onRemoved.fire(id, { windowId: tabs.get(id).windowId, isWindowClosing: false });
    }
  }
};
await import("../background.js");
const { SETTINGS_KEY, normalize, defaults } = await import("../settings.js");
const historyKey = "eazyTab.activationHistory";
const message = msg => new Promise(resolve => chrome.runtime.onMessage.fire(msg, {}, resolve));
const save = (key, value) => message({ type: "save-setting", key, value });
const run = (action, tabId = 3) => message({ type: "run-action", action, tabId, windowId: 10 });

function windowTabs(count = 5) {
  tabs.clear();
  calls.length = 0;
  for (let i = 1; i <= count; i++) {
    tabs.set(i, { id: i, index: i - 1, windowId: 10, active: i === Math.min(3, count),
      pinned: i === 1, openerTabId: i === 3 ? 1 : undefined });
  }
}

test("existing 1.0 preferences survive updates and concurrent writes from two pages", async () => {
  await chrome.storage.sync.set({ [SETTINGS_KEY]: { closeLastTabAction: "close-window", newTabActive: false } });
  await Promise.all([save("newTabPosition", "last"), save("closeReturnTarget", "opener")]);
  assert.deepEqual((await chrome.storage.sync.get(SETTINGS_KEY))[SETTINGS_KEY], {
    newTabPosition: "last", closeReturnTarget: "opener", closeLastTabAction: "close-window", newTabActive: false
  });
  assert.deepEqual(normalize({ closeReturnTarget: "outdated", newTabActive: "false" }), defaults);
});

test("new tabs respect placement, focus and the pinned boundary", async () => {
  for (const [position, anchor, expected] of [
    ["first", 3, 1], ["before-current", 3, 2], ["after-current", 3, 3], ["last", 3, 5],
    ["before-current", 1, 1]
  ]) {
    windowTabs();
    await save("newTabActive", false);
    await save("newTabPosition", position);
    assert.equal((await run("new-tab", anchor)).ok, true);
    assert.deepEqual(calls, [["create", { windowId: 10, openerTabId: anchor, active: false, index: expected }]]);
  }
});

test("all return targets and missing neighbors use the correct order", async () => {
  for (const [target, expected] of [
    ["last-active", 5], ["left", 2], ["right", 4], ["first", 1], ["last", 5],
    ["opener", 1], ["chrome-default", null]
  ]) {
    windowTabs();
    chrome.tabs.onActivated.fire({ tabId: 5, windowId: 10 });
    chrome.tabs.onActivated.fire({ tabId: 3, windowId: 10 });
    await save("closeReturnTarget", target);
    assert.equal((await run("close-tab")).ok, true);
    const updates = expected ? [["update", expected, { active: true }]] : [];
    assert.deepEqual(calls, [...updates, ["remove", 3]]);
  }
  windowTabs(3);
  await save("closeReturnTarget", "right");
  await run("close-tab");
  assert.deepEqual(calls, [["update", 2, { active: true }], ["remove", 3]]);
});

test("interleaved activation, detach, and window removal preserve the other window's stack", async () => {
  await chrome.storage.session.set({ [historyKey]: {} });
  for (const [windowId, tabId] of [[10, 1], [20, 4], [10, 2], [20, 5], [10, 1]]) {
    chrome.tabs.onActivated.fire({ windowId, tabId });
  }
  chrome.tabs.onDetached.fire(2, { oldWindowId: 10 });
  await save("newTabActive", true); // Flush the event queue.
  assert.deepEqual((await chrome.storage.session.get(historyKey))[historyKey], { 10: [1], 20: [5, 4] });
  chrome.windows.onRemoved.fire(20);
  await save("newTabActive", true);
  assert.deepEqual((await chrome.storage.session.get(historyKey))[historyKey], { 10: [1] });
});

test("last tab replacement is created before removing the old tab, including on failure", async () => {
  windowTabs(1);
  await save("closeLastTabAction", "replace");
  await run("close-tab", 1);
  assert.deepEqual(calls, [["create", { windowId: 10, active: true }], ["remove", 1]]);
  calls.length = 0;
  const create = chrome.tabs.create;
  try {
    chrome.tabs.create = async () => { throw Error("window closed"); };
    assert.equal((await run("close-tab", 1)).ok, false);
    assert.deepEqual(calls, []);
  } finally {
    chrome.tabs.create = create;
  }
  await save("closeLastTabAction", "close-window");
  await run("close-tab", 1);
  assert.deepEqual(calls, [["remove", 1]]);
});

test("native new tab is placed to the left in background, ordinary links keep their placement", async () => {
  windowTabs(3);
  chrome.runtime.onInstalled.fire();
  await save("newTabActive", false);
  await save("newTabPosition", "before-current");
  tabs.get(3).active = false;
  const fresh = { id: 9, windowId: 10, index: 3, active: true, pinned: false, pendingUrl: "chrome://newtab/" };
  tabs.set(9, fresh);
  chrome.tabs.get = async id => tabs.get(id);
  chrome.tabs.move = async (id, props) => calls.push(["move", id, props]);
  chrome.tabs.onCreated.fire(fresh);
  chrome.tabs.onActivated.fire({ tabId: 9, windowId: 10 });
  await save("closeReturnTarget", "last-active");
  assert.deepEqual(calls, [["move", 9, { index: 2 }], ["update", 3, { active: true }]]);
  calls.length = 0;
  const link = { ...fresh, id: 10, index: 4, pendingUrl: "https://example.org/" };
  tabs.set(10, link);
  chrome.tabs.onCreated.fire(link);
  chrome.tabs.onUpdated.fire(10, { url: link.pendingUrl }, link);
  await save("newTabActive", true);
  assert.deepEqual(calls, []);
});

test("native close resolves shifted neighbors and leaves background closes alone", async () => {
  for (const [setting, expected] of [["left", 2], ["right", 4], ["opener", 1], ["last-active", 1], ["last", 5], ["chrome-default", null]]) {
    windowTabs();
    chrome.runtime.onInstalled.fire();
    chrome.tabs.onActivated.fire({ tabId: 1, windowId: 10 });
    chrome.tabs.onActivated.fire({ tabId: 3, windowId: 10 });
    await save("closeReturnTarget", setting);
    tabs.delete(3);
    for (const tab of tabs.values()) {
      if (tab.index > 2) tab.index--;
      tab.active = tab.id === 4;
    }
    chrome.tabs.onRemoved.fire(3, { windowId: 10, isWindowClosing: false });
    await save("newTabActive", true);
    assert.deepEqual(calls, expected && expected !== 4 ? [["update", expected, { active: true }]] : []);
    calls.length = 0;
    chrome.tabs.onRemoved.fire(2, { windowId: 10, isWindowClosing: false });
    chrome.tabs.onRemoved.fire(4, { windowId: 10, isWindowClosing: true });
    await save("newTabActive", true);
    assert.deepEqual(calls, []);
  }
});

test("native new tabs with Chrome's opener use it even without activation history", async () => {
  for (const [initialUrl, finalUrl, expected] of [
    ["chrome://newtab/", "chrome://newtab/", true],
    ["", "chrome://newtab/", true],
    ["", "https://example.org/", false],
    ["https://example.org/", "https://example.org/", false]
  ]) {
    windowTabs();
    await chrome.storage.session.set({ [historyKey]: {} });
    await save("newTabPosition", "after-current");
    await save("newTabActive", true);
    tabs.get(3).active = false;
    const fresh = { id: 77, index: 5, windowId: 10, active: true, pinned: false,
      openerTabId: 3, url: initialUrl };
    tabs.set(fresh.id, fresh);
    chrome.tabs.move = async (id, options) => calls.push(["move", id, options]);
    chrome.tabs.onCreated.fire({ ...fresh });
    await save("newTabActive", true);
    fresh.url = finalUrl;
    chrome.tabs.onUpdated.fire(fresh.id, { url: finalUrl }, fresh);
    await save("newTabActive", true);
    assert.deepEqual(calls, expected ? [["move", 77, { index: 3 }]] : []);
  }
});
