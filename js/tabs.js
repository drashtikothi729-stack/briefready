(() => {
  'use strict';

  const STORAGE_KEY = 'briefready_workspace_tabs_v1';
  const MAX_TABS = 8;

  const barEl = document.getElementById('brief-tabs-bar');
  const chatInput = document.getElementById('chat-input');
  const followupOutput = document.getElementById('followup-output');
  const briefSections = document.getElementById('brief-sections');
  const briefChecklist = document.getElementById('brief-checklist');
  const sampleButtons = document.getElementById('sample-buttons');
  const clearBtn = document.getElementById('clear-btn');
  const draftsList = document.getElementById('drafts-list');
  const historyList = document.getElementById('history-list');
  const sumConfirmed = document.getElementById('sum-confirmed');
  const sumUnclear = document.getElementById('sum-unclear');
  const sumMissing = document.getElementById('sum-missing');
  const toastEl = document.getElementById('toast');

  if (!barEl || !chatInput) return;

  let tabs = [];
  let activeTabId = null;
  let tabCounter = 1;
  let isRestoring = false;
  let restoreTimer = null;
  let toastTimer = null;
  let hydrated = false;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2200);
  }

  function makeId() {
    return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function createTabObject(overrides = {}) {
    const number = tabCounter++;
    return {
      id: makeId(),
      defaultName: `Brief ${number}`,
      title: `Brief ${number}`,
      customTitle: false,
      rawInput: '',
      followupCustom: false,
      followupText: '',
      sectionEdits: {},
      checklistDone: {},
      status: 'empty',
      scrollTop: 0,
      ...overrides
    };
  }

  function deriveAutoTitle(rawText, fallback) {
    const clean = String(rawText || '').trim();
    if (!clean) return fallback;

    const firstLine = clean
      .split(/\r?\n/)[0]
      .replace(/^(hi|hey|hello|dear|good\s+(morning|afternoon|evening))\b[^.!?\n]{0,28}[,!.\-:]?\s*/i, '')
      .trim();

    const source = firstLine || clean;
    return source.length > 24 ? `${source.slice(0, 24).trim()}…` : source;
  }

  function readStatusFromDom(rawText) {
    if (!String(rawText || '').trim()) return 'empty';
    const missing = Number(sumMissing ? sumMissing.textContent : 0) || 0;
    const unclear = Number(sumUnclear ? sumUnclear.textContent : 0) || 0;
    const confirmed = Number(sumConfirmed ? sumConfirmed.textContent : 0) || 0;
    if (missing > 0) return 'missing';
    if (unclear > 0) return 'unclear';
    if (confirmed > 0) return 'confirmed';
    return 'empty';
  }

  function loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.tabs) || parsed.tabs.length === 0) return false;

      tabs = parsed.tabs.slice(0, MAX_TABS).map((t, idx) => ({
        id: t.id || makeId(),
        defaultName: t.defaultName || `Brief ${idx + 1}`,
        title: t.title || t.defaultName || `Brief ${idx + 1}`,
        customTitle: Boolean(t.customTitle),
        rawInput: typeof t.rawInput === 'string' ? t.rawInput : '',
        followupCustom: Boolean(t.followupCustom),
        followupText: typeof t.followupText === 'string' ? t.followupText : '',
        sectionEdits: t.sectionEdits && typeof t.sectionEdits === 'object' ? t.sectionEdits : {},
        checklistDone: t.checklistDone && typeof t.checklistDone === 'object' ? t.checklistDone : {},
        status: t.status || 'empty',
        scrollTop: Number(t.scrollTop) || 0
      }));
      tabCounter = Math.max(Number(parsed.tabCounter) || tabs.length + 1, tabs.length + 1);
      activeTabId = tabs.some((t) => t.id === parsed.activeTabId) ? parsed.activeTabId : tabs[0].id;
      return true;
    } catch {
      return false;
    }
  }

  function saveToStorage() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          tabs,
          activeTabId,
          tabCounter
        })
      );
    } catch {
      /* Ignore storage quota errors */
    }
  }

  function getActiveTab() {
    return tabs.find((t) => t.id === activeTabId) || tabs[0];
  }

  function syncActiveTabFromDom(resetOverrides = false) {
    if (isRestoring) return;
    const tab = getActiveTab();
    if (!tab) return;

    const currentText = chatInput.value;
    const textChanged = currentText !== tab.rawInput;
    tab.rawInput = currentText;
    tab.scrollTop = chatInput.scrollTop;

    if (resetOverrides || textChanged) {
      tab.followupCustom = false;
      tab.followupText = '';
      tab.sectionEdits = {};
      tab.checklistDone = {};
    }

    if (!tab.customTitle) {
      tab.title = deriveAutoTitle(currentText, tab.defaultName);
    }

    tab.status = readStatusFromDom(currentText);
    saveToStorage();
    renderTabBar();
  }

  function applyTabToWorkspace(tab, focusInput = false) {
    if (!tab) return;
    clearTimeout(restoreTimer);
    isRestoring = true;

    chatInput.value = tab.rawInput || '';
    chatInput.scrollTop = tab.scrollTop || 0;
    chatInput.dispatchEvent(new Event('input', { bubbles: true }));

    if (focusInput) {
      chatInput.focus();
    }

    /* Wait past app.js's 150ms debounce, then reapply any manual edits for this tab */
    restoreTimer = setTimeout(() => {
      try {
        if (tab.rawInput && tab.rawInput.trim()) {
          if (tab.followupCustom && followupOutput) {
            followupOutput.value = tab.followupText;
            followupOutput.dispatchEvent(new Event('input', { bubbles: true }));
          }

          if (briefSections && tab.sectionEdits) {
            const editors = briefSections.querySelectorAll('.section-editor');
            editors.forEach((editor, idx) => {
              if (Object.prototype.hasOwnProperty.call(tab.sectionEdits, idx)) {
                editor.textContent = tab.sectionEdits[idx];
                editor.dispatchEvent(new Event('input', { bubbles: true }));
              }
            });
          }

          if (briefChecklist && tab.checklistDone) {
            const boxes = briefChecklist.querySelectorAll('input[type="checkbox"]');
            boxes.forEach((box, idx) => {
              const key = box.id || String(idx);
              if (Object.prototype.hasOwnProperty.call(tab.checklistDone, key)) {
                box.checked = Boolean(tab.checklistDone[key]);
                box.dispatchEvent(new Event('change', { bubbles: true }));
              }
            });
          }
        }

        tab.status = readStatusFromDom(tab.rawInput);
        saveToStorage();
      } finally {
        isRestoring = false;
        renderTabBar();
      }
    }, 220);
  }

  function switchTab(id) {
    if (id === activeTabId) return;
    syncActiveTabFromDom(false);
    const target = tabs.find((t) => t.id === id);
    if (!target) return;

    activeTabId = target.id;
    saveToStorage();
    renderTabBar();
    applyTabToWorkspace(target, false);
  }

  function addNewTab(initialText = '', customTitle = '') {
    if (tabs.length >= MAX_TABS) {
      showToast(`Maximum ${MAX_TABS} open briefs reached — close one to add another`);
      return;
    }

    syncActiveTabFromDom(false);
    const newTab = createTabObject({
      rawInput: initialText,
      customTitle: Boolean(customTitle),
      title: customTitle || undefined
    });
    if (!customTitle) {
      newTab.title = deriveAutoTitle(initialText, newTab.defaultName);
    }

    tabs.push(newTab);
    activeTabId = newTab.id;
    saveToStorage();
    renderTabBar();
    applyTabToWorkspace(newTab, !initialText);
    if (!initialText) {
      showToast(`Opened ${newTab.defaultName}`);
    }
  }

  function closeTab(id) {
    if (tabs.length <= 1) return;

    const index = tabs.findIndex((t) => t.id === id);
    if (index === -1) return;

    const wasActive = id === activeTabId;
    tabs.splice(index, 1);

    if (wasActive) {
      const nextTab = tabs[Math.min(index, tabs.length - 1)];
      activeTabId = nextTab.id;
      saveToStorage();
      renderTabBar();
      applyTabToWorkspace(nextTab, false);
    } else {
      saveToStorage();
      renderTabBar();
    }
  }

  function startInlineRename(tab, labelEl) {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'brief-tab-rename-input';
    input.value = tab.title;
    input.maxLength = 36;
    input.setAttribute('aria-label', 'Rename brief tab');

    labelEl.replaceWith(input);
    input.focus();
    input.select();

    let finished = false;
    function finish(commit) {
      if (finished) return;
      finished = true;
      if (commit) {
        const next = input.value.trim();
        if (next) {
          tab.title = next;
          tab.customTitle = true;
        } else {
          tab.customTitle = false;
          tab.title = deriveAutoTitle(tab.rawInput, tab.defaultName);
        }
        saveToStorage();
      }
      renderTabBar();
    }

    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        finish(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      }
    });
    input.addEventListener('blur', () => finish(true));
  }

  function renderTabBar() {
    barEl.innerHTML = '';

    const list = document.createElement('div');
    list.className = 'brief-tabs-list';
    list.setAttribute('role', 'tablist');

    tabs.forEach((tab) => {
      const isActive = tab.id === activeTabId;

      const tabBtn = document.createElement('div');
      tabBtn.className = `brief-tab${isActive ? ' is-active' : ''}`;
      tabBtn.setAttribute('role', 'tab');
      tabBtn.setAttribute('aria-selected', String(isActive));
      tabBtn.setAttribute('tabindex', isActive ? '0' : '-1');
      tabBtn.title = `${tab.title} (Double-click to rename)`;

      const dot = document.createElement('span');
      dot.className = `brief-tab-dot${tab.status && tab.status !== 'empty' ? ` is-${tab.status}` : ''}`;
      dot.setAttribute('aria-hidden', 'true');

      const label = document.createElement('span');
      label.className = 'brief-tab-label';
      label.textContent = tab.title;

      label.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        startInlineRename(tab, label);
      });

      tabBtn.appendChild(dot);
      tabBtn.appendChild(label);

      if (tabs.length > 1) {
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'brief-tab-close';
        closeBtn.textContent = '×';
        closeBtn.title = `Close ${tab.title}`;
        closeBtn.setAttribute('aria-label', `Close ${tab.title}`);
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeTab(tab.id);
        });
        tabBtn.appendChild(closeBtn);
      }

      tabBtn.addEventListener('click', () => switchTab(tab.id));
      tabBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          switchTab(tab.id);
        }
      });

      list.appendChild(tabBtn);
    });

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'brief-tab-add';
    addBtn.id = 'new-brief-tab-btn';
    addBtn.disabled = tabs.length >= MAX_TABS;
    addBtn.innerHTML = '<span aria-hidden="true">+</span> New Brief';
    addBtn.addEventListener('click', () => addNewTab());

    barEl.appendChild(list);
    barEl.appendChild(addBtn);
  }

  function bindEvents() {
    chatInput.addEventListener('input', () => {
      if (isRestoring) return;
      syncActiveTabFromDom(true);
    });

    if (followupOutput) {
      followupOutput.addEventListener('input', () => {
        if (isRestoring) return;
        const tab = getActiveTab();
        if (!tab) return;
        tab.followupCustom = true;
        tab.followupText = followupOutput.value;
        saveToStorage();
      });
    }

    if (briefSections) {
      briefSections.addEventListener('input', (e) => {
        if (isRestoring) return;
        const editor = e.target.closest('.section-editor');
        if (!editor) return;
        const tab = getActiveTab();
        if (!tab) return;
        const editors = Array.from(briefSections.querySelectorAll('.section-editor'));
        const idx = editors.indexOf(editor);
        if (idx !== -1) {
          tab.sectionEdits[idx] = editor.innerText.replace(/\r?\n$/, '');
          saveToStorage();
        }
      });

      /* Keep tab status dot & auto-title synced after app.js renders (samples, drafts, history, share) */
      const sectionsObserver = new MutationObserver(() => {
        if (isRestoring || !hydrated) return;
        const tab = getActiveTab();
        if (!tab) return;
        const currentText = chatInput.value;
        if (currentText !== tab.rawInput) {
          tab.rawInput = currentText;
          tab.followupCustom = false;
          tab.sectionEdits = {};
          tab.checklistDone = {};
          if (!tab.customTitle) {
            tab.title = deriveAutoTitle(currentText, tab.defaultName);
          }
        }
        const nextStatus = readStatusFromDom(currentText);
        if (tab.status !== nextStatus) {
          tab.status = nextStatus;
        }
        saveToStorage();
        renderTabBar();
      });
      sectionsObserver.observe(briefSections, { childList: true });
    }

    if (briefChecklist) {
      briefChecklist.addEventListener('change', (e) => {
        if (isRestoring) return;
        const box = e.target.closest('input[type="checkbox"]');
        if (!box) return;
        const tab = getActiveTab();
        if (!tab) return;
        const boxes = Array.from(briefChecklist.querySelectorAll('input[type="checkbox"]'));
        const key = box.id || String(boxes.indexOf(box));
        tab.checklistDone[key] = box.checked;
        saveToStorage();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        setTimeout(() => {
          const tab = getActiveTab();
          if (!tab) return;
          tab.rawInput = '';
          tab.followupCustom = false;
          tab.followupText = '';
          tab.sectionEdits = {};
          tab.checklistDone = {};
          tab.status = 'empty';
          tab.scrollTop = 0;
          if (!tab.customTitle) {
            tab.title = tab.defaultName;
          }
          saveToStorage();
          renderTabBar();
        }, 0);
      });
    }

    const externalLoadTargets = [sampleButtons, draftsList, historyList].filter(Boolean);
    externalLoadTargets.forEach((container) => {
      container.addEventListener('click', () => {
        setTimeout(() => syncActiveTabFromDom(true), 30);
      });
    });

    window.addEventListener('beforeunload', () => {
      syncActiveTabFromDom(false);
    });
  }

  function hydrateInitialTab() {
    if (hydrated) return;
    hydrated = true;

    const existingInput = chatInput.value.trim();
    const active = getActiveTab();

    /* If a #share link already loaded text into the editor, open it cleanly without losing Tab 1 */
    if (existingInput) {
      if (!active.rawInput.trim() || active.rawInput.trim() === existingInput) {
        active.rawInput = chatInput.value;
        if (!active.customTitle) {
          active.title = deriveAutoTitle(active.rawInput, active.defaultName);
        }
        active.status = readStatusFromDom(active.rawInput);
        saveToStorage();
        renderTabBar();
      } else if (tabs.length < MAX_TABS) {
        const sharedTab = createTabObject({
          rawInput: chatInput.value,
          title: deriveAutoTitle(chatInput.value, 'Shared Brief'),
          status: readStatusFromDom(chatInput.value)
        });
        tabs.push(sharedTab);
        activeTabId = sharedTab.id;
        saveToStorage();
        renderTabBar();
      }
      return;
    }

    if (active && active.rawInput.trim()) {
      applyTabToWorkspace(active, false);
    }
  }

  function init() {
    if (!loadFromStorage()) {
      const firstTab = createTabObject();
      tabs = [firstTab];
      activeTabId = firstTab.id;
      saveToStorage();
    }

    renderTabBar();
    bindEvents();

    /* Wait until app.js finishes async fetch + renderEmptyWorkspace() before hydrating saved tab */
    if (sampleButtons && sampleButtons.children.length === 0) {
      const initObserver = new MutationObserver(() => {
        if (sampleButtons.children.length > 0) {
          initObserver.disconnect();
          setTimeout(hydrateInitialTab, 120);
        }
      });
      initObserver.observe(sampleButtons, { childList: true });
      setTimeout(() => {
        initObserver.disconnect();
        hydrateInitialTab();
      }, 900);
    } else {
      setTimeout(hydrateInitialTab, 120);
    }
  }

  init();
})();
