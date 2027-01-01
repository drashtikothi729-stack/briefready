(function () {
  const STORAGE_KEY = 'briefready_history_v1';
  const MAX_ITEMS = 40;

  let items = loadItems();
  let activeId = null;
  let searchQuery = '';
  let saveTimer = null;
  let lastSavedText = '';

  const drawer = document.getElementById('history-drawer');
  const backdrop = document.getElementById('history-backdrop');
  const listEl = document.getElementById('history-list');
  const closeBtn = document.getElementById('history-close');
  const searchToggleBtn = document.getElementById('history-search-toggle');
  const searchWrap = document.getElementById('history-search-wrap');
  const searchInput = document.getElementById('history-search-input');
  const clearAllBtn = document.getElementById('history-clear-all');
  const newBriefBtn = document.getElementById('history-new-brief');

  if (!drawer || !listEl) return;

  function getMainTextarea() {
    const areas = Array.from(document.querySelectorAll('textarea'));
    return (
      areas.find((el) => el.id !== 'followup-output' && !el.readOnly) ||
      areas[0] ||
      null
    );
  }

  function loadItems() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function persistItems() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
    } catch {
      // Ignore storage quota errors
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function generateTitle(text) {
    const firstLine =
      text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line.length > 0) || 'Untitled Brief';

    const cleaned = firstLine
      .replace(/^(objective|subject|project|goal)\s*:\s*/i, '')
      .replace(/^\[[^\]]+\]\s*[^:]+:\s*/i, '')
      .trim();

    const base = cleaned || firstLine;
    return base.length > 44 ? `${base.slice(0, 44).trim()}...` : base;
  }

  function recordCurrentText(rawText) {
    const trimmed = (rawText || '').trim();
    if (!trimmed) return;
    if (trimmed === lastSavedText && activeId) return;

    lastSavedText = trimmed;
    const now = Date.now();

    if (activeId) {
      const current = items.find((it) => it.id === activeId);
      if (current) {
        current.text = rawText;
        current.updatedAt = now;
        if (!current.customTitle) {
          current.title = generateTitle(rawText);
        }
        persistItems();
        renderList();
        return;
      }
    }

    const existingSame = items.find((it) => it.text.trim() === trimmed);
    if (existingSame) {
      activeId = existingSame.id;
      existingSame.updatedAt = now;
      persistItems();
      renderList();
      return;
    }

    const newItem = {
      id: `br_${now}_${Math.random().toString(36).slice(2, 7)}`,
      title: generateTitle(rawText),
      customTitle: false,
      text: rawText,
      pinned: false,
      updatedAt: now
    };

    items.unshift(newItem);
    items = items.slice(0, MAX_ITEMS);
    activeId = newItem.id;
    persistItems();
    renderList();
  }

  function scheduleSave(text) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => recordCurrentText(text), 800);
  }

  function openDrawer() {
    renderList();
    backdrop.hidden = false;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
  }

  function closeDrawer() {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    backdrop.hidden = true;
  }

  function loadHistoryItem(id) {
    const item = items.find((it) => it.id === id);
    const textarea = getMainTextarea();
    if (!item || !textarea) return;

    activeId = item.id;
    lastSavedText = item.text.trim();
    textarea.value = item.text;
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    renderList();
    closeDrawer();
  }

  function startNewBrief() {
    const textarea = getMainTextarea();
    activeId = null;
    lastSavedText = '';
    if (textarea) {
      textarea.value = '';
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.focus();
    }
    renderList();
    closeDrawer();
  }

  function togglePin(id) {
    const item = items.find((it) => it.id === id);
    if (!item) return;
    item.pinned = !item.pinned;
    persistItems();
    renderList();
  }

  function renameItem(id) {
    const item = items.find((it) => it.id === id);
    if (!item) return;
    const next = window.prompt('Rename brief history:', item.title);
    if (next && next.trim()) {
      item.title = next.trim();
      item.customTitle = true;
      persistItems();
      renderList();
    }
  }

  function deleteItem(id) {
    items = items.filter((it) => it.id !== id);
    if (activeId === id) {
      activeId = null;
      lastSavedText = '';
    }
    persistItems();
    renderList();
  }

  function clearHistory() {
    if (!items.length) return;
    const hasUnpinned = items.some((it) => !it.pinned);
    const msg = hasUnpinned
      ? 'Saari unpinned history clear karni hai? (Pinned items safe rahenge)'
      : 'Saari history (pinned items sahit) clear karni hai?';

    if (!window.confirm(msg)) return;

    items = hasUnpinned ? items.filter((it) => it.pinned) : [];
    if (!items.some((it) => it.id === activeId)) {
      activeId = null;
      lastSavedText = '';
    }
    persistItems();
    renderList();
  }

  function getPinSvg(pinned) {
    return pinned
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M16 3H8v2h1v5l-2 2v2h4v7l1 1 1-1v-7h4v-2l-2-2V5h1V3z"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4v6l2 2v2H7v-2l2-2V4"/><line x1="8" y1="4" x2="16" y2="4"/><line x1="12" y1="14" x2="12" y2="21"/></svg>`;
  }

  function getEditSvg() {
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
  }

  function getTrashSvg() {
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>`;
  }

  function renderList() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = items
      .filter(
        (it) =>
          !q ||
          it.title.toLowerCase().includes(q) ||
          it.text.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });

    if (!filtered.length) {
      listEl.innerHTML = `<div class="history-empty">${
        q
          ? 'Koi matching brief nahi mila.'
          : 'Abhi koi history nahi hai.<br/>Koi bhi brief paste ya click karo, yahan automatically save ho jayega.'
      }</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((item) => {
        const isActive = item.id === activeId;
        return `
          <div class="history-item ${isActive ? 'is-active' : ''}" data-id="${escapeHtml(item.id)}" role="listitem">
            <span class="history-item-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</span>
            <div class="history-item-actions">
              ${
                isActive
                  ? `<button class="history-row-btn" data-action="rename" title="Rename" aria-label="Rename">${getEditSvg()}</button>`
                  : ''
              }
              <button class="history-row-btn ${item.pinned ? 'is-pinned' : ''}" data-action="pin" title="${item.pinned ? 'Unpin' : 'Pin'}" aria-label="Pin">${getPinSvg(item.pinned)}</button>
              <button class="history-row-btn is-delete" data-action="delete" title="Delete" aria-label="Delete">${getTrashSvg()}</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

    function mountTriggerButton() {
    if (document.getElementById('history-open-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'history-open-btn';
    btn.type = 'button';
    btn.className = 'history-trigger-btn';
    btn.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9"></circle>
        <polyline points="12 7 12 12 15 14"></polyline>
      </svg>
      <span>History</span>
    `;
    btn.addEventListener('click', openDrawer);

    const clearBtn =
      document.querySelector('.btn-clear-icon') ||
      document.querySelector('[aria-label="Clear Workspace"]') ||
      Array.from(document.querySelectorAll('button')).find((b) =>
        /clear workspace/i.test(b.textContent || '')
      );

    if (clearBtn) {
      clearBtn.insertAdjacentElement('afterend', btn);
    } else {
      btn.classList.add('is-floating');
      document.body.appendChild(btn);
    }
  }

  // Event bindings
  closeBtn.addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);
  newBriefBtn.addEventListener('click', startNewBrief);
  clearAllBtn.addEventListener('click', clearHistory);

  searchToggleBtn.addEventListener('click', () => {
    searchWrap.hidden = !searchWrap.hidden;
    if (!searchWrap.hidden) {
      searchInput.focus();
    } else {
      searchQuery = '';
      searchInput.value = '';
      renderList();
    }
  });

  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value || '';
    renderList();
  });

  listEl.addEventListener('click', (e) => {
    const row = e.target.closest('.history-item');
    if (!row) return;
    const id = row.getAttribute('data-id');
    const actionBtn = e.target.closest('[data-action]');

    if (actionBtn) {
      e.stopPropagation();
      const action = actionBtn.getAttribute('data-action');
      if (action === 'pin') togglePin(id);
      if (action === 'rename') renameItem(id);
      if (action === 'delete') deleteItem(id);
      return;
    }

    loadHistoryItem(id);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
      closeDrawer();
    }
  });

  // Watch textarea typing & sample/clear button clicks
  const mainTextarea = getMainTextarea();
  if (mainTextarea) {
    mainTextarea.addEventListener('input', () => {
      const val = mainTextarea.value;
      if (!val.trim()) {
        activeId = null;
        lastSavedText = '';
        renderList();
        return;
      }
      scheduleSave(val);
    });

    document.addEventListener('click', (e) => {
      const clickedBtn = e.target.closest('button');
      if (!clickedBtn || drawer.contains(clickedBtn)) return;

           const clearLabel =
        clickedBtn.getAttribute('aria-label') ||
        clickedBtn.getAttribute('title') ||
        clickedBtn.textContent ||
        '';
      if (/clear workspace/i.test(clearLabel) || clickedBtn.classList.contains('btn-clear-icon')) {

        activeId = null;
        lastSavedText = '';
        renderList();
        return;
      }

      setTimeout(() => {
        const val = mainTextarea.value;
        if (val.trim() && val.trim() !== lastSavedText) {
          activeId = null;
          recordCurrentText(val);
        }
      }, 150);
    });
  }

  mountTriggerButton();
  renderList();
})();
