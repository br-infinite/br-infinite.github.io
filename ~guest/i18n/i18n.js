(function (window) {
  'use strict';

  var STORAGE_KEY = 'backrooms_guest_lang';
  var SUPPORTED_LOCALES = ['zh-Hans', 'zh-Hant', 'en'];
  var cache = Object.create(null);
  var currentLocale = 'en';
  var currentDict = null;

  function normalizeLocale(raw) {
    if (!raw || typeof raw !== 'string') {
      return null;
    }
    var tag = raw.trim().toLowerCase().replace(/_/g, '-');
    if (tag === 'zh-hans' || tag === 'zh-cn' || tag === 'zh-sg' || tag === 'zh-my' || tag === 'zh-chs') {
      return 'zh-Hans';
    }
    if (tag === 'zh-hant' || tag === 'zh-tw' || tag === 'zh-hk' || tag === 'zh-mo' || tag === 'zh-cht') {
      return 'zh-Hant';
    }
    if (tag === 'zh' || tag.indexOf('zh-') === 0) {
      if (/(hant|tw|hk|mo|cht)/.test(tag)) {
        return 'zh-Hant';
      }
      return 'zh-Hans';
    }
    if (tag === 'en' || tag.indexOf('en-') === 0) {
      return 'en';
    }
    return null;
  }

  function safeGetStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeSetStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_) {
      // Ignore storage errors in restricted browsing modes.
    }
  }

  function getQueryLocale() {
    try {
      var params = new URLSearchParams(window.location.search);
      return normalizeLocale(params.get('lang'));
    } catch (_) {
      return null;
    }
  }

  function detectBrowserLocale() {
    var list = [];
    if (Array.isArray(window.navigator.languages) && window.navigator.languages.length > 0) {
      list = window.navigator.languages;
    } else if (window.navigator.language) {
      list = [window.navigator.language];
    }
    for (var i = 0; i < list.length; i += 1) {
      var matched = normalizeLocale(list[i]);
      if (matched) {
        return matched;
      }
    }
    return 'en';
  }

  function resolveInitialLocale() {
    var queryLocale = getQueryLocale();
    if (queryLocale) {
      return queryLocale;
    }
    var storedLocale = normalizeLocale(safeGetStorage(STORAGE_KEY));
    if (storedLocale) {
      return storedLocale;
    }
    return detectBrowserLocale();
  }

  function lookup(dict, key) {
    if (!dict || !key) {
      return undefined;
    }
    var parts = key.split('.');
    var node = dict;
    for (var i = 0; i < parts.length; i += 1) {
      if (node && Object.prototype.hasOwnProperty.call(node, parts[i])) {
        node = node[parts[i]];
      } else {
        return undefined;
      }
    }
    return node;
  }

  function t(key) {
    var val = lookup(currentDict, key);
    if (typeof val === 'string') {
      return val;
    }
    return key;
  }

  function applyDomTranslations() {
    document.documentElement.lang = currentLocale;
    var title = lookup(currentDict, 'meta.title');
    if (typeof title === 'string') {
      document.title = title;
    }
    var descMeta = document.querySelector('meta[name="description"]');
    var desc = lookup(currentDict, 'meta.description');
    if (descMeta && typeof desc === 'string') {
      descMeta.setAttribute('content', desc);
    }

    var textNodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < textNodes.length; i += 1) {
      var el = textNodes[i];
      var key = el.getAttribute('data-i18n');
      var text = lookup(currentDict, key);
      if (typeof text === 'string') {
        el.textContent = text;
      }
    }

    var placeholders = document.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < placeholders.length; j += 1) {
      var input = placeholders[j];
      var pKey = input.getAttribute('data-i18n-placeholder');
      var pText = lookup(currentDict, pKey);
      if (typeof pText === 'string') {
        input.setAttribute('placeholder', pText);
      }
    }

    var ariaNodes = document.querySelectorAll('[data-i18n-aria]');
    for (var k = 0; k < ariaNodes.length; k += 1) {
      var aEl = ariaNodes[k];
      var aKey = aEl.getAttribute('data-i18n-aria');
      var aText = lookup(currentDict, aKey);
      if (typeof aText === 'string') {
        aEl.setAttribute('aria-label', aText);
      }
    }

    var altNodes = document.querySelectorAll('[data-i18n-alt]');
    for (var m = 0; m < altNodes.length; m += 1) {
      var img = altNodes[m];
      var altKey = img.getAttribute('data-i18n-alt');
      var altText = lookup(currentDict, altKey);
      if (typeof altText === 'string') {
        img.setAttribute('alt', altText);
      }
    }

    var langButtons = document.querySelectorAll('[data-lang]');
    for (var n = 0; n < langButtons.length; n += 1) {
      var btn = langButtons[n];
      var isActive = btn.getAttribute('data-lang') === currentLocale;
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      if (isActive) {
        btn.classList.add('is-active');
      } else {
        btn.classList.remove('is-active');
      }
    }
  }

  function loadLocale(locale) {
    if (cache[locale]) {
      return Promise.resolve(cache[locale]);
    }
    return window.fetch('./i18n/' + locale + '.json', { cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) {
          throw new Error('Failed to load locale: ' + locale + ' (' + res.status + ')');
        }
        return res.json();
      })
      .then(function (dict) {
        cache[locale] = dict;
        return dict;
      });
  }

  function setLocale(locale, options) {
    var normalized = normalizeLocale(locale) || 'en';
    var persist = !options || options.persist !== false;

    return loadLocale(normalized)
      .catch(function (err) {
        if (normalized !== 'en') {
          return loadLocale('en').then(function (fallbackDict) {
            normalized = 'en';
            return fallbackDict;
          });
        }
        throw err;
      })
      .then(function (dict) {
        currentLocale = normalized;
        currentDict = dict;
        if (persist) {
          safeSetStorage(STORAGE_KEY, currentLocale);
        }
        applyDomTranslations();
        window.dispatchEvent(new CustomEvent('backrooms:localechange', {
          detail: { locale: currentLocale }
        }));
        return currentLocale;
      });
  }

  function bindLanguageButtons() {
    var buttons = document.querySelectorAll('[data-lang]');
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener('click', function (evt) {
        var targetLang = evt.currentTarget.getAttribute('data-lang');
        if (targetLang && targetLang !== currentLocale) {
          setLocale(targetLang, { persist: true });
        }
      });
    }
  }

  function init() {
    bindLanguageButtons();
    var initial = resolveInitialLocale();
    return setLocale(initial, { persist: false });
  }

  window.BackroomsI18n = {
    SUPPORTED_LOCALES: SUPPORTED_LOCALES.slice(),
    init: init,
    setLocale: setLocale,
    getLocale: function () { return currentLocale; },
    t: t,
    detectBrowserLocale: detectBrowserLocale
  };
}(window));
