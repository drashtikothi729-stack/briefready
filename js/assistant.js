(function () {
  const RULES_URL = './data/assistant-rules.json';
  let rulesData = { quickTags: [], problemRules: [], coachRules: [] };
  let activeCategory = 'All';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    let toast = document.getElementById('brAssistantToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'brAssistantToast';
      toast.className = 'br-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove('is-visible'), 2400);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast('Copied to clipboard'),
        () => showToast('Copy failed — please copy manually')
      );
    } else {
      const temp = document.createElement('textarea');
      temp.value = text;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      showToast('Copied to clipboard');
    }
  }

  // Finds BriefReady's existing Client Follow-up Questions box automatically
  function addQuestionToMainSheet(questionText) {
    const clean = questionText.trim();
    if (!clean) return;

    const targetBox =
      document.querySelector('textarea[placeholder*="Suggested questions"]') ||
      document.querySelector('textarea[id*="question" i]') ||
      document.querySelector('textarea[id*="followup" i]');

    if (targetBox) {
      const prefix = targetBox.value.trim() ? '\n\n• ' : '• ';
      targetBox.value = targetBox.value.trim() + prefix + clean;
      targetBox.dispatchEvent(new Event('input', { bubbles: true }));
      targetBox.scrollTop = targetBox.scrollHeight;
      showToast('Added to Client Follow-up Questions');
      return;
    }

    copyText(clean);
    showToast('Copied! Paste it into your Client Follow-up Questions box');
  }

  function buildUI() {
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'br-assistant-fab';
    fab.id = 'brAssistantFab';
    fab.innerHTML = '<span>⚡</span><span>Smart Assistant</span>';

    const backdrop = document.createElement('div');
    backdrop.className = 'br-assistant-backdrop';
    backdrop.id = 'brAssistantBackdrop';

    const drawer = document.createElement('aside');
    drawer.className = 'br-assistant-drawer';
    drawer.id = 'brAssistantDrawer';
    drawer.setAttribute('aria-label', 'BriefReady Smart Rule-Based Assistant');
    drawer.innerHTML = `
      <div class="br-assistant-header">
        <div>
          <h2>Smart Rule-Based Assistant</h2>
          <p>Peer-tested freelancer questions & live coaching — 100% local</p>
        </div>
        <button type="button" class="br-assistant-close" id="brAssistantClose" aria-label="Close">&times;</button>
      </div>

      <div class="br-assistant-tabs">
        <button type="button" class="br-assistant-tab is-active" data-tab="search">Search Problems</button>
        <button type="button" class="br-assistant-tab" data-tab="coach">Question Coach</button>
      </div>

      <div class="br-assistant-body">
        <!-- TAB 1: SEARCH REAL FREELANCER PROBLEMS -->
        <section class="br-panel is-active" id="brPanelSearch">
          <input
            type="text"
            class="br-search-input"
            id="brProblemSearch"
            placeholder="Describe client problem (e.g., fixed price, make it pop, agency, silent, ASAP)..."
          />
          <div class="br-chip-row" id="brChipRow"></div>
          <div id="brProblemResults"></div>
        </section>

        <!-- TAB 2: LIVE QUESTION COACH -->
        <section class="br-panel" id="brPanelCoach">
          <p class="br-helper-note">
            Draft your own question for the client below. The assistant checks real freelancer precedents and gives opt-in suggestions — it never rewrites your text without permission.
          </p>
          <textarea
            class="br-coach-textarea"
            id="brCoachInput"
            placeholder="Example: What is your budget? When are you free? Do you like it?"
          ></textarea>
          <div class="br-card-actions" style="margin: 10px 0 14px;">
            <button type="button" class="br-btn br-btn-primary" id="brCoachAddSheet">+ Add Draft to Sheet</button>
            <button type="button" class="br-btn" id="brCoachCopy">Copy Draft</button>
            <button type="button" class="br-btn" id="brCoachClear">Clear</button>
          </div>
          <div id="brCoachFeedback"></div>
        </section>
      </div>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    function openDrawer() {
      backdrop.classList.add('is-open');
      drawer.classList.add('is-open');
    }

    function closeDrawer() {
      backdrop.classList.remove('is-open');
      drawer.classList.remove('is-open');
    }

    fab.addEventListener('click', openDrawer);
    backdrop.addEventListener('click', closeDrawer);
    drawer.querySelector('#brAssistantClose').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDrawer();
    });

    // Tab switching
    drawer.querySelectorAll('.br-assistant-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const target = tabBtn.dataset.tab;
        drawer.querySelectorAll('.br-assistant-tab').forEach((b) => b.classList.remove('is-active'));
        tabBtn.classList.add('is-active');
        drawer.querySelector('#brPanelSearch').classList.toggle('is-active', target === 'search');
        drawer.querySelector('#brPanelCoach').classList.toggle('is-active', target === 'coach');
      });
    });

    // Search input listener
    const searchInput = drawer.querySelector('#brProblemSearch');
    searchInput.addEventListener('input', () => renderProblemResults(searchInput.value));

    // Coach input listener
    const coachInput = drawer.querySelector('#brCoachInput');
    coachInput.addEventListener('input', () => runQuestionCoach(coachInput.value));

    drawer.querySelector('#brCoachAddSheet').addEventListener('click', () => {
      addQuestionToMainSheet(coachInput.value);
    });
    drawer.querySelector('#brCoachCopy').addEventListener('click', () => {
      if (coachInput.value.trim()) copyText(coachInput.value.trim());
    });
    drawer.querySelector('#brCoachClear').addEventListener('click', () => {
      coachInput.value = '';
      runQuestionCoach('');
    });
  }

  function renderChips() {
    const chipRow = document.getElementById('brChipRow');
    if (!chipRow) return;

    const tags = ['All', ...(rulesData.quickTags || [])];
    chipRow.innerHTML = tags
      .map(
        (tag) =>
          `<button type="button" class="br-chip ${tag === activeCategory ? 'is-active' : ''}" data-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`
      )
      .join('');

    chipRow.querySelectorAll('.br-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        activeCategory = chip.dataset.tag;
        renderChips();
        const query = document.getElementById('brProblemSearch')?.value || '';
        renderProblemResults(query);
      });
    });
  }

  function renderProblemResults(rawQuery) {
    const container = document.getElementById('brProblemResults');
    if (!container) return;

    const query = (rawQuery || '').trim().toLowerCase();
    const tokens = query ? query.split(/\s+/).filter(Boolean) : [];

    const matches = (rulesData.problemRules || []).filter((rule) => {
      if (activeCategory !== 'All' && rule.category !== activeCategory) {
        return false;
      }
      if (!tokens.length) return true;

      const haystack = [
        rule.category,
        rule.title,
        rule.risk,
        rule.clientQuestion,
        ...(rule.keywords || [])
      ]
        .join(' ')
        .toLowerCase();

      return tokens.every((t) => haystack.includes(t)) ||
        (rule.keywords || []).some((kw) => query.includes(kw.toLowerCase()));
    });

    if (!matches.length) {
      container.innerHTML =
        '<div class="br-empty">No matching scenario found. Try keywords like <strong>fixed price</strong>, <strong>ASAP</strong>, <strong>revisions</strong>, <strong>agency</strong>, or <strong>make it pop</strong>.</div>';
      return;
    }

    container.innerHTML = matches
      .map(
        (rule) => `
        <article class="br-card">
          <span class="br-badge">${escapeHtml(rule.category)}</span>
          <h3 class="br-card-title">${escapeHtml(rule.title)}</h3>
          <p class="br-card-risk"><strong>Hidden Risk:</strong> ${escapeHtml(rule.risk)}</p>

          <div class="br-question-box">
            <span class="br-question-label">Peer-Tested Client Question</span>
            ${escapeHtml(rule.clientQuestion)}
          </div>

          <div class="br-peer-box">
            <strong>Real Freelancer Tip:</strong> ${escapeHtml(rule.peerSuggestion)}
          </div>

          <div class="br-card-actions">
            <button type="button" class="br-btn br-btn-primary" data-action="add" data-q="${escapeHtml(rule.clientQuestion)}">+ Add to Sheet</button>
            <button type="button" class="br-btn" data-action="copy" data-q="${escapeHtml(rule.clientQuestion)}">Copy Question</button>
          </div>
        </article>
      `
      )
      .join('');

    container.querySelectorAll('button[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.getAttribute('data-q');
        if (btn.dataset.action === 'add') addQuestionToMainSheet(text);
        if (btn.dataset.action === 'copy') copyText(text);
      });
    });
  }

  function runQuestionCoach(draft) {
    const feedbackEl = document.getElementById('brCoachFeedback');
    const coachInput = document.getElementById('brCoachInput');
    if (!feedbackEl) return;

    const text = (draft || '').trim();
    if (!text) {
      feedbackEl.innerHTML =
        '<div class="br-empty">Start typing a client question above to see real-world freelancer suggestions.</div>';
      return;
    }

    const warnings = [];
    const questionMarks = (text.match(/\?/g) || []).length;

    (rulesData.coachRules || []).forEach((rule) => {
      let triggered = false;

      if (rule.maxQuestionMarks && questionMarks > rule.maxQuestionMarks) {
        triggered = true;
      }

      if (rule.patterns && rule.patterns.length) {
        const patternHit = rule.patterns.some((p) => new RegExp(p, 'i').test(text));
        if (rule.minLength) {
          if (text.length >= rule.minLength && patternHit) triggered = true;
        } else if (patternHit) {
          triggered = true;
        }
      }

      if (triggered) warnings.push(rule);
    });

    if (!warnings.length) {
      feedbackEl.innerHTML = `
        <article class="br-card">
          <span class="br-badge br-badge-ok">Looks Good</span>
          <h3 class="br-card-title">Clear, polite & client-friendly draft</h3>
          <p class="br-card-risk">
            No red-flag phrasing detected. Keep it concise (2–3 questions max before quoting) and frame it around shared project goals.
          </p>
        </article>
      `;
      return;
    }

    feedbackEl.innerHTML = warnings
      .map(
        (w) => `
        <article class="br-card">
          <span class="br-badge br-badge-warn">Peer Suggestion</span>
          <h3 class="br-card-title">${escapeHtml(w.title)}</h3>
          <p class="br-card-risk"><strong>What happened to real freelancers:</strong> ${escapeHtml(w.precedent)}</p>
          <div class="br-peer-box">
            <strong>Better Approach:</strong> ${escapeHtml(w.tip)}
          </div>
          <div class="br-question-box">
            <span class="br-question-label">Optional Rewrite (Opt-In)</span>
            ${escapeHtml(w.suggestedRewrite)}
          </div>
          <div class="br-card-actions">
            <button type="button" class="br-btn br-btn-primary" data-apply="${escapeHtml(w.suggestedRewrite)}">Use This Suggestion</button>
            <button type="button" class="br-btn" data-add-rewrite="${escapeHtml(w.suggestedRewrite)}">+ Add Directly to Sheet</button>
          </div>
        </article>
      `
      )
      .join('');

    feedbackEl.querySelectorAll('button[data-apply]').forEach((btn) => {
      btn.addEventListener('click', () => {
        coachInput.value = btn.getAttribute('data-apply');
        runQuestionCoach(coachInput.value);
        showToast('Suggestion applied to your draft');
      });
    });

    feedbackEl.querySelectorAll('button[data-add-rewrite]').forEach((btn) => {
      btn.addEventListener('click', () => {
        addQuestionToMainSheet(btn.getAttribute('data-add-rewrite'));
      });
    });
  }

  async function init() {
    buildUI();
    try {
      const res = await fetch(RULES_URL);
      if (!res.ok) throw new Error('Failed to load rules');
      rulesData = await res.json();
      renderChips();
      renderProblemResults('');
      runQuestionCoach('');
    } catch (err) {
      const container = document.getElementById('brProblemResults');
      if (container) {
        container.innerHTML =
          '<div class="br-empty">Could not load <code>data/assistant-rules.json</code>. Please open BriefReady using VS Code <strong>Live Server</strong> (<code>http://127.0.0.1:5500</code>).</div>';
      }
      console.error('BriefReady Assistant:', err);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
