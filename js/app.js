(() => {
  'use strict';

  const DRAFTS_STORAGE_KEY = 'briefready_drafts_v1';
  const MAX_DRAFTS = 20;

  const STATUS_ICONS = {
    confirmed: '✓',
    unclear: '▲',
    missing: '■'
  };

  const HIGHLIGHT_CLASSES = {
    vague: 'hl-vague',
    critical: 'hl-critical',
    confirmed: 'hl-confirmed',
    excluded: 'hl-excluded'
  };

  const state = {
    rulesConfig: null,
    samples: [],
    currentBrief: null,
    activeSampleId: null,
    drafts: [],
    debounceTimer: null,
    toastTimer: null,
    isApplyingTab: false
  };

  const els = {
    howItWorksBtn: document.getElementById('how-it-works-btn'),
    sampleButtons: document.getElementById('sample-buttons'),
    clearBtn: document.getElementById('clear-btn'),
    openDraftsBtn: document.getElementById('open-drafts-btn'),
    draftsCount: document.getElementById('drafts-count'),
    noticeBanner: document.getElementById('notice-banner'),
    printTimestamp: document.getElementById('print-timestamp'),
    highlightBackdrop: document.getElementById('highlight-backdrop'),
    chatInput: document.getElementById('chat-input'),
    diagChips: document.getElementById('diag-chips'),
    followupOutput: document.getElementById('followup-output'),
    copyFollowupBtn: document.getElementById('copy-followup-btn'),
    sumConfirmed: document.getElementById('sum-confirmed'),
    sumUnclear: document.getElementById('sum-unclear'),
    sumMissing: document.getElementById('sum-missing'),
    metaConfirmedTitle: document.getElementById('meta-confirmed-title'),
    metaConfirmedSub: document.getElementById('meta-confirmed-sub'),
    metaTimelineTitle: document.getElementById('meta-timeline-title'),
    metaTimelineSub: document.getElementById('meta-timeline-sub'),
    metaUnclearTitle: document.getElementById('meta-unclear-title'),
    metaUnclearSub: document.getElementById('meta-unclear-sub'),
    metaBudgetTitle: document.getElementById('meta-budget-title'),
    metaBudgetSub: document.getElementById('meta-budget-sub'),
    briefSections: document.getElementById('brief-sections'),
    checklistWrap: document.getElementById('checklist-wrap'),
    briefChecklist: document.getElementById('brief-checklist'),
    copyMarkdownBtn: document.getElementById('copy-markdown-btn'),
    exportPdfBtn: document.getElementById('export-pdf-btn'),
    saveDraftBtn: document.getElementById('save-draft-btn'),
    howItWorksModal: document.getElementById('how-it-works-modal'),
    closeHowModalBtn: document.getElementById('close-how-modal-btn'),
    draftsModal: document.getElementById('drafts-modal'),
    closeDraftsModalBtn: document.getElementById('close-drafts-modal-btn'),
    draftsList: document.getElementById('drafts-list'),
    toast: document.getElementById('toast')
  };

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeStatus(status) {
    return Object.prototype.hasOwnProperty.call(STATUS_ICONS, status) ? status : 'unclear';
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, 2300);
  }

  function showNotice(message, isError = false) {
    els.noticeBanner.textContent = message;
    els.noticeBanner.classList.toggle('is-error', isError);
    els.noticeBanner.hidden = false;
  }

  function clearNotice() {
    els.noticeBanner.hidden = true;
    els.noticeBanner.textContent = '';
    els.noticeBanner.classList.remove('is-error');
  }

  function syncHighlightScroll() {
    els.highlightBackdrop.scrollTop = els.chatInput.scrollTop;
    els.highlightBackdrop.scrollLeft = els.chatInput.scrollLeft;
  }

  function renderHighlights(text, spans) {
    if (!text) {
      els.highlightBackdrop.innerHTML = '';
      return;
    }

    const sorted = Array.isArray(spans)
      ? [...spans]
          .filter((s) => s && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start)
          .sort((a, b) => a.start - b.start || b.end - a.end)
      : [];

    let cursor = 0;
    let html = '';

    for (const span of sorted) {
      const start = Math.max(0, Math.min(text.length, span.start));
      const end = Math.max(start, Math.min(text.length, span.end));
      if (start < cursor || end <= start) continue;

      const cls = HIGHLIGHT_CLASSES[span.kind];
      if (!cls) continue;

      if (start > cursor) {
        html += escapeHtml(text.slice(cursor, start));
      }
      html += `<mark class="${cls}">${escapeHtml(text.slice(start, end))}</mark>`;
      cursor = end;
    }

    if (cursor < text.length) {
      html += escapeHtml(text.slice(cursor));
    }

    if (text.endsWith('\n')) {
      html += '\n';
    }

    els.highlightBackdrop.innerHTML = html;
    syncHighlightScroll();
  }

  function renderDiagnostics(diagnostics) {
    const chips = diagnostics && Array.isArray(diagnostics.chips) ? diagnostics.chips : [];
    if (chips.length === 0) {
      els.diagChips.innerHTML = '<span class="pill pill-muted">Waiting for input…</span>';
      return;
    }

    els.diagChips.innerHTML = chips
      .map((chip) => {
        const kind = safeStatus(chip.kind);
        const pillClass =
          kind === 'confirmed'
            ? 'pill-confirmed'
            : kind === 'missing'
              ? 'pill-missing'
              : 'pill-unclear';
        const icon = STATUS_ICONS[kind];
        return `<span class="pill ${pillClass}"><span aria-hidden="true">${icon}</span> ${escapeHtml(chip.label)}</span>`;
      })
      .join('');
  }

  function renderSummary(summary) {
    els.sumConfirmed.textContent = String(summary ? summary.confirmed : 0);
    els.sumUnclear.textContent = String(summary ? summary.unclear : 0);
    els.sumMissing.textContent = String(summary ? summary.missing : 0);
  }

  function setMetaIconStatus(titleEl, status) {
    const icon = titleEl && titleEl.closest('.meta-item')?.querySelector('.meta-icon');
    if (!icon) return;
    icon.classList.remove('is-confirmed', 'is-unclear', 'is-missing');
    if (status) icon.classList.add(`is-${status}`);
  }

  function renderMetaGrid(brief) {
    if (!els.metaConfirmedTitle) return;

    if (!brief) {
      els.metaConfirmedTitle.textContent = '0 Confirmed';
      els.metaConfirmedSub.textContent = 'Clear project goals & scope';
      setMetaIconStatus(els.metaConfirmedTitle, 'confirmed');

      els.metaTimelineTitle.textContent = 'Timeline Pending';
      els.metaTimelineSub.textContent = 'Launch date & duration';
      setMetaIconStatus(els.metaTimelineTitle, null);

      els.metaUnclearTitle.textContent = '0 Unclear';
      els.metaUnclearSub.textContent = 'Vague points needing clarity';
      setMetaIconStatus(els.metaUnclearTitle, 'unclear');

      els.metaBudgetTitle.textContent = 'Budget Pending';
      els.metaBudgetSub.textContent = 'Range & milestone terms';
      setMetaIconStatus(els.metaBudgetTitle, 'missing');
      return;
    }

    const summary = brief.summary || { confirmed: 0, unclear: 0, missing: 0 };
    const sections = Array.isArray(brief.sections) ? brief.sections : [];
    const timelineSec = sections.find((s) => s.id === 'timeline');
    const budgetSec = sections.find((s) => s.id === 'budget');

    els.metaConfirmedTitle.textContent = `${summary.confirmed} Confirmed`;
    els.metaConfirmedSub.textContent =
      summary.confirmed > 0 ? 'Clear project goals & scope' : 'No confirmed details yet';
    setMetaIconStatus(els.metaConfirmedTitle, summary.confirmed > 0 ? 'confirmed' : null);

    if (timelineSec && timelineSec.status === 'confirmed') {
      els.metaTimelineTitle.textContent = 'Timeline Set';
      els.metaTimelineSub.textContent = 'Dates & schedule noted';
      setMetaIconStatus(els.metaTimelineTitle, 'confirmed');
    } else if (timelineSec && timelineSec.status === 'unclear') {
      els.metaTimelineTitle.textContent = 'Timeline Unclear';
      els.metaTimelineSub.textContent = 'Needs firm launch date';
      setMetaIconStatus(els.metaTimelineTitle, 'unclear');
    } else {
      els.metaTimelineTitle.textContent = 'Timeline Missing';
      els.metaTimelineSub.textContent = 'No launch date mentioned';
      setMetaIconStatus(els.metaTimelineTitle, 'missing');
    }

    els.metaUnclearTitle.textContent = `${summary.unclear} Unclear`;
    els.metaUnclearSub.textContent =
      summary.unclear > 0 ? 'Vague points needing clarity' : 'No vague scope wording';
    setMetaIconStatus(els.metaUnclearTitle, summary.unclear > 0 ? 'unclear' : 'confirmed');

    if (budgetSec && budgetSec.status === 'confirmed') {
      els.metaBudgetTitle.textContent = 'Budget Noted';
      els.metaBudgetSub.textContent = 'Range or terms mentioned';
      setMetaIconStatus(els.metaBudgetTitle, 'confirmed');
    } else if (budgetSec && budgetSec.status === 'unclear') {
      els.metaBudgetTitle.textContent = 'Budget Unclear';
      els.metaBudgetSub.textContent = 'Needs fixed cap & terms';
      setMetaIconStatus(els.metaBudgetTitle, 'unclear');
    } else {
      els.metaBudgetTitle.textContent = 'Budget Missing';
      els.metaBudgetSub.textContent = 'No budget range shared';
      setMetaIconStatus(els.metaBudgetTitle, 'missing');
    }
  }

  function renderBriefSections(sections) {
    if (!Array.isArray(sections) || sections.length === 0) {
      els.briefSections.innerHTML =
        '<p class="empty-brief-msg">Click a sample button above or paste a client message to generate a structured, editable project brief.</p>';
      return;
    }

    els.briefSections.innerHTML = '';

    sections.forEach((section, index) => {
      const status = safeStatus(section.status);
      const icon = STATUS_ICONS[status];

      const card = document.createElement('article');
      card.className = `brief-section is-${status}`;

      const top = document.createElement('div');
      top.className = 'section-top';

      const badge = document.createElement('span');
      badge.className = 'section-badge';
      badge.innerHTML = `<span aria-hidden="true">${icon}</span> ${escapeHtml(section.badgeLabel || status)}`;

      const title = document.createElement('span');
      title.className = 'section-title';
      title.textContent = section.title || 'Section';

      top.appendChild(badge);
      top.appendChild(title);

      const editor = document.createElement('div');
      editor.className = 'section-editor';
      editor.contentEditable = 'true';
      editor.setAttribute('role', 'textbox');
      editor.setAttribute('aria-multiline', 'true');
      editor.setAttribute('aria-label', `Edit ${section.title || 'section'}`);
      editor.textContent = section.content || '';

      editor.addEventListener('input', () => {
        if (state.currentBrief && state.currentBrief.sections[index]) {
          state.currentBrief.sections[index].content = editor.innerText.replace(/\r?\n$/, '');
        }
      });

      card.appendChild(top);
      card.appendChild(editor);
      els.briefSections.appendChild(card);
    });
  }

  function getConflictCardEl() {
    let el = document.getElementById('conflict-detector-card');
    if (!el && els.briefSections && els.briefSections.parentNode) {
      el = document.createElement('section');
      el.id = 'conflict-detector-card';
      el.className = 'conflict-detector-card';
      el.setAttribute('aria-label', 'Potential Requirement Conflicts');
      el.hidden = true;
      els.briefSections.insertAdjacentElement('beforebegin', el);
    }
    return el;
  }

  function renderConflicts(conflicts) {
    const container = getConflictCardEl();
    if (!container) return;

    if (!Array.isArray(conflicts) || conflicts.length === 0) {
      container.hidden = true;
      container.innerHTML = '';
      return;
    }

    container.innerHTML = `
      <div class="conflict-header">
        <span class="conflict-header-icon" aria-hidden="true">⚠</span>
        <h3 class="conflict-header-title">Potential Requirement Conflict${conflicts.length === 1 ? '' : 's'} (${conflicts.length})</h3>
      </div>
      <div class="conflict-list">
        ${conflicts
          .map(
            (c) => `
          <article class="conflict-item is-${c.kind === 'feasibility' ? 'feasibility' : 'logical'}">
            <div class="conflict-item-top">
              <span class="conflict-kind-badge">${escapeHtml(c.badge)}</span>
              <strong class="conflict-item-title">${escapeHtml(c.title)}</strong>
            </div>
            <div class="conflict-pair">
              <div class="conflict-quote">
                <span class="conflict-quote-label">Requirement A</span>
                <p>"${escapeHtml(c.reqA)}"</p>
              </div>
              <div class="conflict-quote">
                <span class="conflict-quote-label">Requirement B</span>
                <p>"${escapeHtml(c.reqB)}"</p>
              </div>
            </div>
            ${
              c.question
                ? `<div class="conflict-clarify">
                    <span class="conflict-clarify-label">Suggested Clarification</span>
                    <p>"${escapeHtml(c.question)}"</p>
                  </div>`
                : ''
            }
          </article>
        `
          )
          .join('')}
      </div>
    `;
    container.hidden = false;
  }

  function getTechScopeEl() {
    let el = document.getElementById('tech-scope-card');
    if (!el && els.briefSections && els.briefSections.parentNode) {
      el = document.createElement('section');
      el.id = 'tech-scope-card';
      el.className = 'tech-scope-card';
      el.setAttribute('aria-label', 'Tech Stack and Implied Modules');
      el.hidden = true;
      els.briefSections.insertAdjacentElement('afterend', el);
    }
    return el;
  }

  function renderTechScope(techScope) {
    const container = getTechScopeEl();
    if (!container) return;

    if (!techScope || !techScope.visible) {
      container.hidden = true;
      container.innerHTML = '';
      return;
    }

    const mentioned = Array.isArray(techScope.mentionedTech) ? techScope.mentionedTech : [];
    const excluded = Array.isArray(techScope.excludedTech) ? techScope.excludedTech : [];
    const modules = Array.isArray(techScope.impliedModules) ? techScope.impliedModules : [];
    const recs = Array.isArray(techScope.recommendedStack) ? techScope.recommendedStack : [];

    const mentionedHtml =
      mentioned.length > 0
        ? `<div class="tech-chip-list">${mentioned
            .map(
              (item) =>
                `<span class="tech-chip is-mentioned">${escapeHtml(item.label)} <small>${escapeHtml(item.category)}</small></span>`
            )
            .join('')}</div>`
        : '<p class="tech-empty-note">None specified in message — open to your preferred stack.</p>';

    const excludedHtml =
      excluded.length > 0
        ? `<p class="tech-excluded-note"><strong>Excluded by client:</strong> ${escapeHtml(excluded.join(', '))}</p>`
        : '';

    const modulesHtml =
      modules.length > 0
        ? `<ul class="tech-module-list">${modules
            .map(
              (mod) =>
                `<li><span class="tech-module-name">${escapeHtml(mod.name)}</span><span class="tech-module-trigger">from "${escapeHtml(mod.trigger)}"</span></li>`
            )
            .join('')}</ul>`
        : '<p class="tech-empty-note">No hidden technical modules detected yet.</p>';

    const recsHtml =
      recs.length > 0
        ? `<div class="tech-rec-block">
            <h4 class="tech-sub-heading">Suggested Stack Options</h4>
            <ul class="tech-rec-list">${recs
              .map(
                (rec) =>
                  `<li><strong>${escapeHtml(rec.layer)}:</strong> ${escapeHtml(rec.options)}</li>`
              )
              .join('')}</ul>
          </div>`
        : '';

    container.innerHTML = `
      <div class="tech-scope-header">
        <span class="tech-scope-badge">Tech &amp; Scope</span>
        <h3 class="tech-scope-title">Technical Stack &amp; Implied Modules</h3>
      </div>
      <div class="tech-scope-grid">
        <div class="tech-group">
          <h4 class="tech-group-title">Client-Mentioned Tech</h4>
          ${mentionedHtml}
          ${excludedHtml}
        </div>
        <div class="tech-group">
          <h4 class="tech-group-title">Implied Modules to Scope</h4>
          ${modulesHtml}
          ${recsHtml}
        </div>
      </div>
    `;
    container.hidden = false;
  }

  function renderChecklist(checklist) {
    if (!Array.isArray(checklist) || checklist.length === 0) {
      els.checklistWrap.hidden = true;
      els.briefChecklist.innerHTML = '';
      return;
    }

    els.checklistWrap.hidden = false;
    els.briefChecklist.innerHTML = '';

    checklist.forEach((item, index) => {
      const li = document.createElement('li');
      li.className = `checklist-item${item.done ? ' is-done' : ''}`;

      const checkboxId = `chk-${index}-${String(item.id || 'item').replace(/[^a-zA-Z0-9_-]/g, '')}`;
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = checkboxId;
      checkbox.checked = Boolean(item.done);

      const label = document.createElement('label');
      label.htmlFor = checkboxId;
      label.textContent = item.text || '';

      checkbox.addEventListener('change', () => {
        if (state.currentBrief && state.currentBrief.checklist[index]) {
          state.currentBrief.checklist[index].done = checkbox.checked;
        }
        li.classList.toggle('is-done', checkbox.checked);
      });

      li.appendChild(checkbox);
      li.appendChild(label);
      els.briefChecklist.appendChild(li);
    });
  }

  function setActionButtonsEnabled(hasBrief) {
    els.copyMarkdownBtn.disabled = !hasBrief;
    els.exportPdfBtn.disabled = !hasBrief;
    els.saveDraftBtn.disabled = !hasBrief;
    els.copyFollowupBtn.disabled = els.followupOutput.value.trim().length === 0;
  }

  function updateSampleActiveState() {
    els.sampleButtons.querySelectorAll('.sample-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.sampleId === state.activeSampleId);
    });
  }

  function renderSampleButtons() {
    els.sampleButtons.innerHTML = '';
    state.samples.forEach((sample) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sample-btn';
      btn.dataset.sampleId = sample.id;
      btn.textContent = sample.label;
      btn.addEventListener('click', () => {
        state.activeSampleId = sample.id;
        updateSampleActiveState();
        els.chatInput.value = sample.text || '';
        els.chatInput.scrollTop = 0;
        runAnalysis();
      });
      els.sampleButtons.appendChild(btn);
    });
  }

  function renderEmptyWorkspace() {
    state.currentBrief = null;
    state.activeSampleId = null;
    updateSampleActiveState();
    els.highlightBackdrop.innerHTML = '';
    els.followupOutput.value = '';
    renderDiagnostics(null);
    renderSummary(null);
    renderMetaGrid(null);
    renderConflicts([]);
    renderBriefSections([]);
    renderTechScope(null);
    renderChecklist([]);
    setActionButtonsEnabled(false);
  }

  function applyBriefToView(brief, rawText) {
    state.currentBrief = {
      rawInput: rawText,
      highlights: Array.isArray(brief.highlights) ? brief.highlights.map((h) => ({ ...h })) : [],
      diagnostics: brief.diagnostics ? { ...brief.diagnostics, chips: [...(brief.diagnostics.chips || [])] } : { chips: [] },
      summary: brief.summary ? { ...brief.summary } : { confirmed: 0, unclear: 0, missing: 0 },
      sections: Array.isArray(brief.sections) ? brief.sections.map((s) => ({ ...s })) : [],
      checklist: Array.isArray(brief.checklist) ? brief.checklist.map((c) => ({ ...c })) : [],
      followupMessage: brief.followupMessage || '',
      techScope: brief.techScope ? JSON.parse(JSON.stringify(brief.techScope)) : null,
      conflicts: Array.isArray(brief.conflicts) ? brief.conflicts.map((c) => ({ ...c })) : []
    };

    renderHighlights(rawText, state.currentBrief.highlights);
    renderDiagnostics(state.currentBrief.diagnostics);
    renderSummary(state.currentBrief.summary);
    renderMetaGrid(state.currentBrief);
    renderConflicts(state.currentBrief.conflicts);
    renderBriefSections(state.currentBrief.sections);
    renderTechScope(state.currentBrief.techScope);
    renderChecklist(state.currentBrief.checklist);
    els.followupOutput.value = state.currentBrief.followupMessage;
    setActionButtonsEnabled(true);
  }

  function runAnalysis() {
    if (!state.rulesConfig) return;
    if (!window.BriefEngine || typeof window.BriefEngine.analyze !== 'function') {
      showNotice('Analysis engine is not loaded yet. Make sure js/engine.js is saved.', true);
      return;
    }

    const rawText = els.chatInput.value;
    if (!rawText.trim()) {
      renderEmptyWorkspace();
      return;
    }

    const analysis = window.BriefEngine.analyze(rawText, state.rulesConfig);
    applyBriefToView(analysis, rawText);
  }

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      temp.remove();
      showToast(successMsg);
    }
  }

  function handleCopyFollowup() {
    const message = els.followupOutput.value.trim();
    if (!message) return;
    copyText(message, 'Follow-up message copied to clipboard');
  }

  function handleCopyMarkdown() {
    if (!state.currentBrief) return;
    const payload = {
      ...state.currentBrief,
      followupMessage: els.followupOutput.value.trim()
    };

    const markdown =
      window.BriefEngine && typeof window.BriefEngine.toMarkdown === 'function'
        ? window.BriefEngine.toMarkdown(payload)
        : buildFallbackMarkdown(payload);

    copyText(markdown, 'Project brief copied as Markdown');
  }

  function buildFallbackMarkdown(brief) {
    const lines = ['# Actionable Project Brief', ''];
    for (const section of brief.sections || []) {
      lines.push(`## [${(section.badgeLabel || section.status).toUpperCase()}] ${section.title}`);
      lines.push(section.content || '');
      lines.push('');
    }
    if (brief.checklist && brief.checklist.length) {
      lines.push('## Action Checklist');
      for (const item of brief.checklist) {
        lines.push(`- [${item.done ? 'x' : ' '}] ${item.text}`);
      }
      lines.push('');
    }
    return lines.join('\n').trim();
  }

  function handleExportPdf() {
    if (!state.currentBrief) return;
    const formattedDate = new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date());
    els.printTimestamp.textContent = `Generated ${formattedDate}`;
    window.print();
  }

  /* Local Drafts Storage */
  function readDraftsFromStorage() {
    try {
      const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeDraftsToStorage() {
    try {
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(state.drafts));
      return true;
    } catch {
      showToast('Could not save draft in browser storage');
      return false;
    }
  }

  function updateDraftsButton() {
    const count = state.drafts.length;
    els.draftsCount.textContent = String(count);
    els.openDraftsBtn.hidden = count === 0;
  }

  function makeDraftTitle(rawInput) {
    const firstLine = String(rawInput || '').trim().split(/\r?\n/)[0] || 'Untitled Brief';
    return firstLine.length > 44 ? `${firstLine.slice(0, 44).trim()}…` : firstLine;
  }

  function formatDraftDate(iso) {
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso));
    } catch {
      return '';
    }
  }

  function handleSaveDraft() {
    if (!state.currentBrief) return;

    const draft = {
      id: `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: makeDraftTitle(els.chatInput.value),
      savedAt: new Date().toISOString(),
      rawInput: els.chatInput.value,
      highlights: state.currentBrief.highlights.map((h) => ({ ...h })),
      diagnostics: {
        ...state.currentBrief.diagnostics,
        chips: [...(state.currentBrief.diagnostics.chips || [])]
      },
      summary: { ...state.currentBrief.summary },
      sections: state.currentBrief.sections.map((s) => ({ ...s })),
      checklist: state.currentBrief.checklist.map((c) => ({ ...c })),
      followupMessage: els.followupOutput.value,
      techScope: state.currentBrief.techScope ? JSON.parse(JSON.stringify(state.currentBrief.techScope)) : null,
      conflicts: (state.currentBrief.conflicts || []).map((c) => ({ ...c }))
    };

    state.drafts.unshift(draft);
    state.drafts = state.drafts.slice(0, MAX_DRAFTS);

    if (writeDraftsToStorage()) {
      updateDraftsButton();
      showToast('Draft saved locally');
    }
  }

  function renderDraftsModalList() {
    if (state.drafts.length === 0) {
      els.draftsList.innerHTML = '<p class="drafts-empty">No saved drafts yet.</p>';
      return;
    }

    els.draftsList.innerHTML = '';

    state.drafts.forEach((draft) => {
      const row = document.createElement('div');
      row.className = 'draft-item';

      const info = document.createElement('div');
      info.className = 'draft-item-info';

      const title = document.createElement('p');
      title.className = 'draft-item-title';
      title.textContent = draft.title || 'Untitled Brief';

      const summary = draft.summary || { confirmed: 0, unclear: 0, missing: 0 };
      const meta = document.createElement('p');
      meta.className = 'draft-item-meta';
      meta.textContent = `${formatDraftDate(draft.savedAt)} · ${summary.confirmed} confirmed, ${summary.unclear} unclear, ${summary.missing} missing`;

      info.appendChild(title);
      info.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'draft-item-actions';

      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn btn-outline btn-sm';
      loadBtn.textContent = 'Load';
      loadBtn.addEventListener('click', () => {
        state.activeSampleId = null;
        updateSampleActiveState();
        els.chatInput.value = draft.rawInput || '';
        applyBriefToView(draft, draft.rawInput || '');
        closeModal(els.draftsModal);
        showToast('Draft loaded');
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-outline btn-sm';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', () => {
        state.drafts = state.drafts.filter((d) => d.id !== draft.id);
        writeDraftsToStorage();
        updateDraftsButton();
        renderDraftsModalList();
        showToast('Draft deleted');
      });

      actions.appendChild(loadBtn);
      actions.appendChild(deleteBtn);

      row.appendChild(info);
      row.appendChild(actions);
      els.draftsList.appendChild(row);
    });
  }

  /* Modals */
  function openModal(modalEl) {
    modalEl.hidden = false;
  }

  function closeModal(modalEl) {
    modalEl.hidden = true;
  }

  function wireModal(modalEl, openBtn, closeBtn, onOpen) {
    if (openBtn) {
      openBtn.addEventListener('click', () => {
        if (onOpen) onOpen();
        openModal(modalEl);
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', () => closeModal(modalEl));
    }
    modalEl.addEventListener('click', (event) => {
      if (event.target === modalEl) closeModal(modalEl);
    });
  }

  function bindEvents() {
    els.chatInput.addEventListener('input', () => {
      if (state.isApplyingTab) return;
      state.activeSampleId = null;
      updateSampleActiveState();
      clearTimeout(state.debounceTimer);
      debounceAnalyze();
    });

    els.chatInput.addEventListener('scroll', syncHighlightScroll);

    els.followupOutput.addEventListener('input', () => {
      if (state.currentBrief) {
        state.currentBrief.followupMessage = els.followupOutput.value;
      }
      els.copyFollowupBtn.disabled = els.followupOutput.value.trim().length === 0;
    });

    els.clearBtn.addEventListener('click', () => {
      els.chatInput.value = '';
      renderEmptyWorkspace();
      els.chatInput.focus();
      showToast('Workspace cleared');
    });

    els.copyFollowupBtn.addEventListener('click', handleCopyFollowup);
    els.copyMarkdownBtn.addEventListener('click', handleCopyMarkdown);
    els.exportPdfBtn.addEventListener('click', handleExportPdf);
    els.saveDraftBtn.addEventListener('click', handleSaveDraft);

    wireModal(els.howItWorksModal, els.howItWorksBtn, els.closeHowModalBtn);
    wireModal(els.draftsModal, els.openDraftsBtn, els.closeDraftsModalBtn, renderDraftsModalList);

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (!els.howItWorksModal.hidden) closeModal(els.howItWorksModal);
      if (!els.draftsModal.hidden) closeModal(els.draftsModal);
    });
  }

  function debounceAnalyze() {
    state.debounceTimer = setTimeout(runAnalysis, 150);
  }

  async function init() {
    state.drafts = readDraftsFromStorage();
    updateDraftsButton();
    bindEvents();

    try {
      const [rulesRes, samplesRes] = await Promise.all([
        fetch('./data/rules.json'),
        fetch('./tests/samples.json')
      ]);

      if (!rulesRes.ok || !samplesRes.ok) {
        throw new Error('Could not load JSON data files.');
      }

      state.rulesConfig = await rulesRes.json();
      const samplesData = await samplesRes.json();
      state.samples = Array.isArray(samplesData.samples) ? samplesData.samples : [];

      clearNotice();
      renderSampleButtons();
      renderEmptyWorkspace();
      document.dispatchEvent(new CustomEvent('briefready:ready'));
    } catch (err) {
      console.error(err);
      showNotice(
        'Could not load data/rules.json or tests/samples.json. Open this folder with VS Code Live Server or run "python -m http.server 8000" and refresh.',
        true
      );
    }
  }

  window.BriefReadyApp = {
    isReady() {
      return Boolean(state.rulesConfig);
    },
    getSnapshot() {
      return {
        rawInput: els.chatInput.value,
        brief: state.currentBrief
          ? {
              ...state.currentBrief,
              followupMessage: els.followupOutput.value
            }
          : null
      };
    },
    loadSnapshot(rawInput, cachedBrief) {
      clearTimeout(state.debounceTimer);
      state.isApplyingTab = true;
      try {
        els.chatInput.value = rawInput || '';
        if (cachedBrief && rawInput && rawInput.trim()) {
          applyBriefToView(cachedBrief, rawInput);
        } else if (rawInput && rawInput.trim()) {
          runAnalysis();
        } else {
          renderEmptyWorkspace();
        }
        els.chatInput.dispatchEvent(new Event('input', { bubbles: true }));
      } finally {
        state.isApplyingTab = false;
      }
    }
  };

  init();
})();
