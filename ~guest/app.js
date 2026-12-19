(function () {
  'use strict';

  var APPLIED_KEY = 'backrooms_guest_applied';
  var GUESTBOOK_KEY = 'backrooms_guest_entries';
  var COUNTER_VALUE = '000041';

  var applyBtn = document.getElementById('apply-btn');
  var appliedNote = document.getElementById('applied-note');
  var counterEl = document.getElementById('visitor-counter');
  var albumList = document.getElementById('album-list');
  var guestbookEntriesEl = document.getElementById('guestbook-entries');
  var guestbookForm = document.getElementById('guestbook-form');
  var gbNameInput = document.getElementById('gb-name');
  var gbMessageInput = document.getElementById('gb-message');
  var gbFeedback = document.getElementById('gb-feedback');

  var navLinks = document.querySelectorAll('.nav-link[data-view]');
  var views = {
    home: document.getElementById('view-home'),
    album: document.getElementById('view-album'),
    guestbook: document.getElementById('view-guestbook')
  };

  var applyState = 'initial'; // 'initial' | 'submitting' | 'received'
  var lastFeedbackKey = '';
  var lastFeedbackError = false;
  var bootLogged = false;

  function safeGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeSet(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch (_) {
      // Ignore restricted storage errors.
    }
  }

  function safeRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (_) {
      // Ignore restricted storage errors.
    }
  }

  function t(key) {
    return window.BackroomsI18n ? window.BackroomsI18n.t(key) : key;
  }

  function parseQueryFlags() {
    try {
      var params = new URLSearchParams(window.location.search);
      if (params.get('reset') === '1') {
        safeRemove(APPLIED_KEY);
        safeRemove(GUESTBOOK_KEY);
      }
      if (params.get('applied') === '1') {
        return true;
      }
    } catch (_) {
      // Ignore invalid URLSearchParams edge cases.
    }
    return safeGet(APPLIED_KEY) === '1';
  }

  function renderApplyButton() {
    if (!applyBtn) {
      return;
    }
    applyBtn.classList.remove('is-submitting', 'is-applied');
    if (applyState === 'submitting') {
      applyBtn.disabled = true;
      applyBtn.classList.add('is-submitting');
      applyBtn.textContent = t('home.buttonSubmitting');
      if (appliedNote) {
        appliedNote.hidden = true;
      }
    } else if (applyState === 'received') {
      applyBtn.disabled = true;
      applyBtn.classList.add('is-applied');
      applyBtn.textContent = t('home.buttonReceived');
      if (appliedNote) {
        appliedNote.hidden = false;
      }
    } else {
      applyBtn.disabled = false;
      applyBtn.textContent = t('home.buttonInitial');
      if (appliedNote) {
        appliedNote.hidden = true;
      }
    }
  }

  function runFlickerAndGlitch() {
    document.body.classList.remove('is-flickering');
    void document.body.offsetWidth;
    document.body.classList.add('is-flickering');

    if (counterEl) {
      counterEl.textContent = '000000';
      window.setTimeout(function () {
        counterEl.textContent = COUNTER_VALUE;
      }, 220);
    }
  }

  function handleApplyClick() {
    if (applyState !== 'initial') {
      return;
    }
    applyState = 'submitting';
    renderApplyButton();
    runFlickerAndGlitch();

    window.setTimeout(function () {
      applyState = 'received';
      safeSet(APPLIED_KEY, '1');
      renderApplyButton();
    }, 450);
  }

  function createEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (typeof text === 'string') {
      el.textContent = text;
    }
    return el;
  }

  function renderAlbum() {
    if (!albumList) {
      return;
    }
    albumList.innerHTML = '';

    var items = [
      {
        titleKey: 'album.img004Title',
        metaKey: 'album.img004Meta',
        noteKey: 'album.img004Note',
        archived: true
      },
      {
        titleKey: 'album.img003Title',
        metaKey: 'album.img003Meta',
        errorKey: 'album.img003Error',
        noteKey: 'album.img003Note',
        archived: false
      },
      {
        titleKey: 'album.img002Title',
        metaKey: 'album.img002Meta',
        errorKey: 'album.img002Error',
        noteKey: 'album.img002Note',
        archived: false
      },
      {
        titleKey: 'album.img001Title',
        metaKey: 'album.img001Meta',
        errorKey: 'album.img001Error',
        noteKey: 'album.img001Note',
        archived: false
      }
    ];

    for (var i = 0; i < items.length; i += 1) {
      var item = items[i];
      var card = createEl('article', 'album-card');

      var header = createEl('div', 'album-card-header');
      header.appendChild(createEl('span', 'album-card-title', t(item.titleKey)));
      header.appendChild(
        createEl(
          'span',
          item.archived ? 'album-status-ok' : 'album-status-err',
          t(item.archived ? 'album.statusArchived' : 'album.statusCorrupted')
        )
      );
      card.appendChild(header);

      if (item.archived) {
        var box = createEl('div', 'album-photo-box');
        var img = document.createElement('img');
        img.src = './assets/img_004.jpg';
        img.width = 2000;
        img.height = 1125;
        img.className = 'level-photo';
        img.alt = t('home.photoAlt');
        box.appendChild(img);
        card.appendChild(box);
      } else {
        card.appendChild(createEl('div', 'album-corrupt-box', t(item.errorKey)));
      }

      card.appendChild(createEl('p', 'album-meta', t(item.metaKey)));
      card.appendChild(createEl('p', 'album-note', t(item.noteKey)));
      albumList.appendChild(card);
    }
  }

  function loadUserEntries() {
    var raw = safeGet(GUESTBOOK_KEY);
    if (!raw) {
      return [];
    }
    try {
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveUserEntries(entries) {
    safeSet(GUESTBOOK_KEY, JSON.stringify(entries.slice(0, 20)));
  }

  function formatNow() {
    var d = new Date();
    function pad(n) { return n < 10 ? '0' + n : String(n); }
    return (
      d.getFullYear() + '-' +
      pad(d.getMonth() + 1) + '-' +
      pad(d.getDate()) + ' ' +
      pad(d.getHours()) + ':' +
      pad(d.getMinutes())
    );
  }

  function renderGuestbook() {
    if (!guestbookEntriesEl) {
      return;
    }
    guestbookEntriesEl.innerHTML = '';

    var userEntries = loadUserEntries();
    for (var u = 0; u < userEntries.length; u += 1) {
      var ue = userEntries[u];
      var uCard = createEl('article', 'gb-entry is-user');
      var uHead = createEl('div', 'gb-entry-head');
      uHead.appendChild(createEl('span', 'gb-entry-author', ue.author || t('guestbook.defaultVisitorName')));
      uHead.appendChild(createEl('span', 'gb-entry-date', ue.date || ''));
      uCard.appendChild(uHead);
      uCard.appendChild(createEl('p', 'gb-entry-body', ue.body || ''));
      guestbookEntriesEl.appendChild(uCard);
    }

    var presetKeys = [4, 3, 2, 1];
    for (var i = 0; i < presetKeys.length; i += 1) {
      var n = presetKeys[i];
      var card = createEl('article', 'gb-entry');
      var head = createEl('div', 'gb-entry-head');
      head.appendChild(createEl('span', 'gb-entry-author', t('guestbook.entry' + n + 'Author')));
      head.appendChild(createEl('span', 'gb-entry-date', t('guestbook.entry' + n + 'Date')));
      card.appendChild(head);
      card.appendChild(createEl('p', 'gb-entry-body', t('guestbook.entry' + n + 'Body')));
      guestbookEntriesEl.appendChild(card);
    }

    if (gbFeedback && lastFeedbackKey) {
      gbFeedback.textContent = t(lastFeedbackKey);
      gbFeedback.classList.toggle('is-error', lastFeedbackError);
    }
  }

  function handleGuestbookSubmit(evt) {
    evt.preventDefault();
    var body = gbMessageInput ? gbMessageInput.value.trim() : '';
    if (!body) {
      lastFeedbackKey = 'guestbook.emptyError';
      lastFeedbackError = true;
      if (gbFeedback) {
        gbFeedback.textContent = t(lastFeedbackKey);
        gbFeedback.classList.add('is-error');
      }
      if (gbMessageInput) {
        gbMessageInput.focus();
      }
      return;
    }

    var author = gbNameInput && gbNameInput.value.trim()
      ? gbNameInput.value.trim()
      : t('guestbook.defaultVisitorName');

    var entries = loadUserEntries();
    entries.unshift({
      author: author,
      date: formatNow(),
      body: body
    });
    saveUserEntries(entries);

    if (gbMessageInput) {
      gbMessageInput.value = '';
    }
    lastFeedbackKey = 'guestbook.submitSuccess';
    lastFeedbackError = false;
    if (gbFeedback) {
      gbFeedback.textContent = t(lastFeedbackKey);
      gbFeedback.classList.remove('is-error');
    }
    renderGuestbook();
  }

  function resolveRoute() {
    var hash = (window.location.hash || '').replace(/^#/, '').toLowerCase();
    if (hash === 'album' || hash === 'guestbook') {
      return hash;
    }
    return 'home';
  }

  function applyRoute() {
    var active = resolveRoute();
    Object.keys(views).forEach(function (key) {
      if (views[key]) {
        views[key].hidden = key !== active;
      }
    });
    for (var i = 0; i < navLinks.length; i += 1) {
      var link = navLinks[i];
      var isCurrent = link.getAttribute('data-view') === active;
      link.classList.toggle('is-active', isCurrent);
      if (isCurrent) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }

  function renderDynamicContent() {
    renderApplyButton();
    renderAlbum();
    renderGuestbook();
  }

  applyState = parseQueryFlags() ? 'received' : 'initial';
  applyRoute();

  if (applyBtn) {
    applyBtn.addEventListener('click', handleApplyClick);
  }
  if (guestbookForm) {
    guestbookForm.addEventListener('submit', handleGuestbookSubmit);
  }
  window.addEventListener('hashchange', applyRoute);
  window.addEventListener('backrooms:localechange', function () {
    renderDynamicContent();
    if (!bootLogged && window.console && typeof window.console.log === 'function') {
      bootLogged = true;
      window.console.log(t('console.boot'));
    }
  });

  if (window.BackroomsI18n && typeof window.BackroomsI18n.init === 'function') {
    window.BackroomsI18n.init().catch(function (err) {
      if (window.console && typeof window.console.error === 'function') {
        window.console.error(err);
      }
      renderDynamicContent();
    });
  } else {
    renderDynamicContent();
  }
}());
