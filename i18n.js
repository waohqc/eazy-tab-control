(function () {
  const fallbackMessages = {
    shortcutDisabled: "未启用",
    toastSaved: "已保存",
    toastReset: "已恢复默认设置",
    toastShortcutsOpened: "已打开快捷键激活页",
    toastShortcutsCopied: "已复制地址，请粘贴到地址栏打开"
  };

  function hasChromeI18n() {
    return typeof chrome !== "undefined" && chrome.i18n && chrome.i18n.getMessage;
  }

  function normalizeLocale(locale) {
    return (locale || "zh-CN").replace(/_/g, "-");
  }

  function message(key, substitutions) {
    if (!key) {
      return "";
    }

    if (hasChromeI18n()) {
      const translated = chrome.i18n.getMessage(key, substitutions);
      if (translated) {
        return translated;
      }
    }

    return fallbackMessages[key] || "";
  }

  function t(key, fallback, substitutions) {
    return message(key, substitutions) || fallback || key;
  }

  function applyAttribute(root, selector, attributeName, dataKey) {
    root.querySelectorAll(selector).forEach((element) => {
      const translated = message(element.dataset[dataKey]);
      if (translated) {
        element.setAttribute(attributeName, translated);
      }
    });
  }

  function apply(root = document) {
    if (hasChromeI18n() && chrome.i18n.getUILanguage) {
      document.documentElement.lang = normalizeLocale(chrome.i18n.getUILanguage());
    }

    root.querySelectorAll("[data-i18n]").forEach((element) => {
      const translated = message(element.dataset.i18n);
      if (translated) {
        element.textContent = translated;
      }
    });

    applyAttribute(root, "[data-i18n-aria-label]", "aria-label", "i18nAriaLabel");
    applyAttribute(root, "[data-i18n-title]", "title", "i18nTitle");
    applyAttribute(root, "[data-i18n-alt]", "alt", "i18nAlt");
  }

  window.EazyI18n = {
    apply,
    message,
    t
  };
})();
