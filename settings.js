export const SETTINGS_KEY = "eazyTab.settings";

// Keep the 1.0 storage key and values so an update preserves existing choices.
export const choices = {
  newTabPosition: {
    "after-current": "positionAfterCurrent", "before-current": "positionBeforeCurrent",
    first: "positionFirst", last: "positionLast"
  },
  closeReturnTarget: {
    "last-active": "returnLastActive", left: "returnLeft", right: "returnRight",
    opener: "returnOpener", first: "returnFirst", last: "returnLast",
    "chrome-default": "returnChromeDefault"
  },
  closeLastTabAction: { replace: "lastTabReplace", "close-window": "lastTabCloseWindow" }
};

export const defaults = {
  newTabPosition: "after-current", newTabActive: true,
  closeReturnTarget: "last-active", closeLastTabAction: "replace"
};

export function validSetting(key, value) {
  if (key === "newTabActive") return typeof value === "boolean";
  return Object.hasOwn(choices, key) && typeof value === "string" && Object.hasOwn(choices[key], value);
}

export function normalize(stored) {
  const settings = { ...defaults };
  for (const key of Object.keys(settings)) {
    if (validSetting(key, stored?.[key])) settings[key] = stored[key];
  }
  return settings;
}

export async function readSettings() {
  return normalize((await chrome.storage.sync.get(SETTINGS_KEY))[SETTINGS_KEY]);
}
