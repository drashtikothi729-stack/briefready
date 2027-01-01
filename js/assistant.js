(function () {
  const RULES_URL = './data/assistant-rules.json';
  const MEMORY_KEY = 'briefready_assistant_memory_v1';

  let rulesData = { quickTags: [], problemRules: [], coachRules: [] };
  let activeCategory = 'All';
  let historyAffinity = {};
  let currentBriefText = '';
  let briefLearnTimer = null;
  let followupLearnTimer = null;

  function createDefaultMemory() {
    return {
      ruleUsage: {},
      ruleDismissed: {},
      categoryHits: {},
      seenBriefSignatures: [],
      styleStats: {
        conciseCount: 0,
        detailedCount: 0,
        collaborativeCount: 0,
        directCount: 0,
        samples: 0
      },
      customRules: []
    };
  }

  function loadMemory() {
    try {
      const raw = localStorage.getItem(MEMORY_KEY);
      if (!raw) return createDefaultMemory();
      const parsed = JSON.parse(raw);
      return {
        ...createDefaultMemory(),
        ...parsed,
        styleStats: {
          ...createDefaultMemory().styleStats,
          ...(parsed.styleStats || {})
        },
        customRules: Array.isArray(parsed.customRules) ? parsed.customRules : []
      };
    } catch {
      return createDefaultMemory();
    }
  }

  let memory = loadMemory();

  function saveMemory() {
    try {
      localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
    } catch (err) {
      console.warn('BriefReady Assistant memory save skipped:', err);
    }
  }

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
    toast._timer = setTimeout(() => toast.classList.remove('is-visible'), 2500);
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

  function getAllProblemRules() {
    return [...(memory.customRules || []), ...(rulesData.problemRules || [])];
  }

  function matchesRuleInText(rule, text) {
    const lower = (text || '').toLowerCase();
    if (!lower.trim()) return false;
    return (rule.keywords || []).some((kw) => {
      const cleanKw = String(kw || '').trim().toLowerCase();
      return cleanKw.length >= 3 && lower.includes(cleanKw);
    });
  }

  // Safely reads existing BriefReady history/drafts from localStorage without touching history.js
  function scanExistingLocalHistory() {
    const collectedBriefs = [];
    const collectedFollowups = [];

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || key === MEMORY_KEY) continue;

        const raw = localStorage.getItem(key);
        if (!raw || (raw[0] !== '[' && raw[0] !== '{')) continue;

        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch {
          continue;
        }

        const items = Array.isArray(parsed) ? parsed : [parsed];
        items.slice(0, 25).forEach((item) => {
          if (!item || typeof item !== 'object') return;
          const briefVal = item.input || item.rawText || item.chat || item.message || item.text || '';
          const followupVal = item.followup || item.followUp || item.questions || '';

          if (typeof briefVal === 'string' && briefVal.trim().length > 20) {
            collectedBriefs.push(briefVal.trim());
          }
          if (typeof followupVal === 'string' && followupVal.trim().length > 15) {
            collectedFollowups.push(followupVal.trim());
          }
        });
      }
    } catch {
      // Ignore storage read issues
    }

    // Build dynamic category affinity from saved history/drafts
    const affinity = {};
    const allRules = getAllProblemRules();
    collectedBriefs.forEach((brief) => {
      const hitCats = new Set();
      allRules.forEach((rule) => {
        if (matchesRuleInText(rule, brief)) {
          hitCats.add(rule.category);
        }
      });
      hitCats.forEach((cat) => {
        affinity[cat] = (affinity[cat] || 0) + 1;
      });
    });
    historyAffinity = affinity;

    // Seed writing style if user hasn't trained it yet
    if (memory.styleStats.samples === 0 && collectedFollowups.length) {
      collectedFollowups.slice(0, 5).forEach((q) => learnWritingStyle(q, false));
      saveMemory();
    }
  }

  // Learns freelancer's writing tone (Concise vs Detailed, Collaborative vs Direct)
  function learnWritingStyle(text, shouldSave = true) {
    const clean = (text || '').trim();
    if (clean.length < 18) return;

    const words = clean.split(/\s+/).filter(Boolean);
    const hasCollaborative = /\b(we|our|us|together|let's|lets|align|momentum|on track)\b/i.test(clean);

    if (words.length <= 22) {
      memory.styleStats.conciseCount += 1;
    } else {
      memory.styleStats.detailedCount += 1;
    }

    if (hasCollaborative) {
      memory.styleStats.collaborativeCount += 1;
    } else {
      memory.styleStats.directCount += 1;
    }

    memory.styleStats.samples += 1;
    if (shouldSave) saveMemory();
  }

  function getStyleSummary() {
    const s = memory.styleStats;
    if (!s || s.samples === 0) {
      return {
        label: 'Learning your style',
        note: 'As you add questions or draft responses, the assistant adapts to whether you prefer concise/direct or collaborative framing.'
      };
    }

    const lengthStyle = s.conciseCount >= s.detailedCount ? 'Concise' : 'Detailed';
    const toneStyle = s.collaborativeCount >= s.directCount ? 'Collaborative' : 'Direct';

    let note = '';
    if (lengthStyle === 'Concise' && toneStyle === 'Direct') {
      note = 'Your past responses lean short and direct. Suggestions will prioritise crisp, single-sentence questions.';
    } else if (toneStyle === 'Collaborative') {
      note = 'You usually use collaborative "we / project-goal" framing — great for keeping clients non-defensive.';
    } else {
      note = 'You prefer thorough, structured questions. Remember to keep pre-quote messages to 2–3 key questions max.';
    }

    return {
      label: `${lengthStyle} · ${toneStyle}`,
      note
    };
  }

  function getTopCategories(limit = 2) {
    const combined = {};
    Object.entries(memory.categoryHits || {}).forEach(([k, v]) => {
      combined[k] = (combined[k] || 0) + v;
    });
    Object.entries(historyAffinity || {}).forEach(([k, v]) => {
      combined[k] = (combined[k] || 0) + v;
    });

    return Object.entries(combined)
      .filter(([, score]) => score > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([cat]) => cat);
  }

  function learnFromCurrentBrief(text) {
    const clean = (text || '').trim();
    currentBriefText = clean;
    updateFabBadge();

    if (clean.length < 25) return;

    const signature = clean.toLowerCase().replace(/\s+/g, ' ').slice(0, 75);
    if (!memory.seenBriefSignatures.includes(signature)) {
      const hitCats = new Set();
      getAllProblemRules().forEach((rule) => {
        if (matchesRuleInText(rule, clean)) {
          hitCats.add(rule.category);
        }
      });

      if (hitCats.size > 0) {
        memory.seenBriefSignatures.push(signature);
        if (memory.seenBriefSignatures.length > 30) {
          memory.seenBriefSignatures.shift();
        }
        hitCats.forEach((cat) => {
          memory.categoryHits[cat] = (memory.categoryHits[cat] || 0) + 1;
        });
        saveMemory();
        renderMemoryBar();
      }
    }

    const searchInput = document.getElementById('brProblemSearch');
    renderProblemResults(searchInput ? searchInput.value : '');
  }

  function recordRuleAction(rule, action) {
    if (!rule || !rule.id) return;

    if (action === 'add' || action === 'copy') {
      memory.ruleUsage[rule.id] = (memory.ruleUsage[rule.id] || 0) + (action === 'add' ? 2 : 1);
      memory.categoryHits[rule.category] = (memory.categoryHits[rule.category] || 0) + 1;
      learnWritingStyle(rule.clientQuestion, false);
    } else if (action === 'dismiss') {
      memory.ruleDismissed[rule.id] = (memory.ruleDismissed[rule.id] || 0) + 1;
      showToast('Got it — moved lower for your style');
    }

    saveMemory();
    renderMemoryBar();
    const searchInput = document.getElementById('brProblemSearch');
    renderProblemResults(searchInput ? searchInput.value : '');
  }

  function updateFabBadge() {
    const badge = document.getElementById('brFabCount');
    if (!badge) return;

    if (!currentBriefText.trim()) {
      badge.hidden = true;
      return;
    }

    const count = getAllProblemRules().filter((r) => matchesRuleInText(r, currentBriefText)).length;
    if (count > 0) {
      badge.textContent = String(count);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }

  function renderMemoryBar() {
    const bar = document.getElementById('brMemoryBar');
    if (!bar) return;

    const style = getStyleSummary();
    const topCats = getTopCategories(2);
    const savedCount = (memory.customRules || []).length;
    const totalActions =
      Object.values(memory.ruleUsage || {}).reduce((a, b) => a + b, 0) +
      (memory.seenBriefSignatures || []).length;

    const focusText = topCats.length ? topCats.join(', ') : 'Paste a brief to adapt';
    const customPart = savedCount ? ` · <strong>${savedCount}</strong> saved` : '';

    bar.innerHTML = `
      <div class="br-memory-info">
        <strong>Your Style:</strong> ${escapeHtml(style.label)}<br />
        <strong>Focus:</strong> ${escapeHtml(focusText)}${customPart}
        ${totalActions > 0 ? ` · <span>${totalActions} local signals</span>` : ''}
      </div>
      <button type="button" class="br-memory-reset" id="brResetMemory" title="Clear local assistant learning">Reset</button>
    `;

    const resetBtn = bar.querySelector('#brResetMemory');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        memory = createDefaultMemory();
        saveMemory();
        scanExistingLocalHistory();
        renderMemoryBar();
        renderCoachStyleBanner();
        const q = document.getElementById('brProblemSearch')?.value || '';
        renderProblemResults(q);
        showToast('Assistant local memory reset');
      });
    }
  }

  function renderCoachStyleBanner() {
    const banner = document.getElementById('brCoachStyleBanner');
    if (!banner) return;
    const style = getStyleSummary();
    banner.innerHTML = `<strong>Adaptive Coach (${escapeHtml(style.label)}):</strong> ${escapeHtml(style.note)}`;
  }

  // Finds BriefReady's existing Client Follow-up Questions box automatically
  function addQuestionToMainSheet(questionText) {
    const clean = (questionText || '').trim();
    if (!clean) return;

    const targetBox =
      document.getElementById('followup-output') ||
      document.querySelector('textarea[placeholder*="Suggested questions"]') ||
      document.querySelector('textarea[id*="question" i]') ||
      document.querySelector('textarea[id*="followup" i]');

    if (targetBox) {
      const prefix = targetBox.value.trim() ? '\n\n• ' : '• ';
      targetBox.value = targetBox.value.trim() + prefix + clean;
      targetBox.dispatchEvent(new Event('input', { bubbles: true }));
      targetBox.scrollTop = targetBox.scrollHeight;

      const copyBtn = document.getElementById('copy-followup-btn');
      if (copyBtn) copyBtn.disabled = false;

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
    fab.innerHTML = '<span>⚡</span><span>Smart Assistant</span><span class="br-fab-count" id="brFabCount" hidden>0</span>';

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
          <p>Adapts locally to your past briefs, style & peer rules</p>
        </div>
        <button type="button" class="br-assistant-close" id="brAssistantClose" aria-label="Close">&times;</button>
      </div>

      <div class="br-memory-bar" id="brMemoryBar"></div>

      <div class="br-assistant-tabs">
        <button type="button" class="br-assistant-tab is-active" data-tab="search">Smart Suggestions</button>
        <button type="button" class="br-assistant-tab" data-tab="coach">Question Coach</button>
      </div>

      <div class="br-assistant-body">
        <!-- TAB 1: SEARCH & ADAPTIVE SUGGESTIONS -->
        <section class="br-panel is-active" id="brPanelSearch">
          <input
            type="text"
            class="br-search-input"
            id="brProblemSearch"
            placeholder="Search a client problem (e.g., fixed price, make it pop, agency, silent, ASAP)..."
          />
          <div class="br-chip-row" id="brChipRow"></div>
          <div id="brProblemResults"></div>
        </section>

        <!-- TAB 2: LIVE QUESTION COACH + PERSONAL PLAYBOOK -->
        <section class="br-panel" id="brPanelCoach">
          <div class="br-style-card" id="brCoachStyleBanner"></div>
          <textarea
            class="br-coach-textarea"
            id="brCoachInput"
            placeholder="Draft your own client question here... e.g., What is your budget? When are you free?"
          ></textarea>
          <div class="br-card-actions" style="margin: 10px 0 12px;">
            <button type="button" class="br-btn br-btn-primary" id="brCoachAddSheet">+ Add Draft to Sheet</button>
            <button type="button" class="br-btn" id="brCoachCopy">Copy Draft</button>
            <button type="button" class="br-btn" id="brCoachClear">Clear</button>
          </div>

          <div class="br-save-box">
            <h4>+ Save This Question to My Personal Playbook</h4>
            <div class="br-save-grid">
              <input type="text" class="br-save-input" id="brSaveTitle" placeholder="Problem title (e.g., Late logo files)" />
              <input type="text" class="br-save-input" id="brSaveKeywords" placeholder="Trigger words (e.g., logo, brand, assets)" />
            </div>
            <button type="button" class="br-btn" id="brSaveCustomBtn">Save to My Local Rules</button>
          </div>

          <div id="brCoachFeedback"></div>
        </section>
      </div>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    function openDrawer() {
      scanExistingLocalHistory();
      const chatInput = document.getElementById('chat-input');
      if (chatInput) currentBriefText = chatInput.value || '';
      renderMemoryBar();
      renderCoachStyleBanner();
      const searchInput = document.getElementById('brProblemSearch');
      renderProblemResults(searchInput ? searchInput.value : '');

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

    const searchInput = drawer.querySelector('#brProblemSearch');
    searchInput.addEventListener('input', () => renderProblemResults(searchInput.value));

    const coachInput = drawer.querySelector('#brCoachInput');
    coachInput.addEventListener('input', () => runQuestionCoach(coachInput.value));

    drawer.querySelector('#brCoachAddSheet').addEventListener('click', () => {
      if (coachInput.value.trim()) {
        learnWritingStyle(coachInput.value);
        renderMemoryBar();
        renderCoachStyleBanner();
        addQuestionToMainSheet(coachInput.value);
      }
    });

    drawer.querySelector('#brCoachCopy').addEventListener('click', () => {
      if (coachInput.value.trim()) {
        learnWritingStyle(coachInput.value);
        renderMemoryBar();
        renderCoachStyleBanner();
        copyText(coachInput.value.trim());
      }
    });

    drawer.querySelector('#brCoachClear').addEventListener('click', () => {
      coachInput.value = '';
      runQuestionCoach('');
    });

    // Save Freelancer's Own Custom Rule locally
    drawer.querySelector('#brSaveCustomBtn').addEventListener('click', () => {
      const qText = coachInput.value.trim();
      const titleInput = drawer.querySelector('#brSaveTitle');
      const kwInput = drawer.querySelector('#brSaveKeywords');

      if (!qText) {
        showToast('Type a question in the box above first');
        return;
      }

      const title = (titleInput.value || '').trim() || 'My Saved Client Question';
      const keywords = (kwInput.value || '')
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean);

      if (!keywords.length) {
        title
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length >= 3)
          .forEach((w) => keywords.push(w));
      }

      const newRule = {
        id: 'custom-' + Date.now(),
        category: 'My Playbook',
        isCustom: true,
        title,
        keywords,
        risk: 'Saved from your own freelance experience and preferred communication style.',
        clientQuestion: qText,
        peerSuggestion: 'Your personal go-to wording — automatically prioritised whenever matching keywords appear.'
      };

      memory.customRules.unshift(newRule);
      learnWritingStyle(qText, false);
      saveMemory();

      titleInput.value = '';
      kwInput.value = '';
      renderChips();
      renderMemoryBar();
      renderCoachStyleBanner();
      updateFabBadge();
      renderProblemResults(searchInput.value);
      showToast('Saved to your personal playbook');
    });
  }

  function renderChips() {
    const chipRow = document.getElementById('brChipRow');
    if (!chipRow) return;

    const tags = ['All'];
    if ((memory.customRules || []).length > 0) tags.push('My Playbook');
    (rulesData.quickTags || []).forEach((t) => {
      if (!tags.includes(t)) tags.push(t);
    });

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

  function scoreRule(rule) {
    let score = 0;
    const reasons = [];

    const briefHit = matchesRuleInText(rule, currentBriefText);
    if (briefHit) {
      score += 100;
      reasons.push({ text: 'Matches Current Brief', cls: 'br-badge-match' });
    }

    if (rule.isCustom) {
      score += 35;
      reasons.push({ text: 'Your Saved Style', cls: 'br-badge-custom' });
    }

    const usage = memory.ruleUsage[rule.id] || 0;
    if (usage > 0) {
      score += Math.min(usage * 14, 56);
      reasons.push({ text: 'Often Used by You', cls: 'br-badge-history' });
    }

    const catScore = (memory.categoryHits[rule.category] || 0) + (historyAffinity[rule.category] || 0);
    if (catScore > 0) {
      score += Math.min(catScore * 6, 30);
      if (!briefHit && usage === 0) {
        reasons.push({ text: 'Matches Past Briefs', cls: 'br-badge-history' });
      }
    }

    const dismissed = memory.ruleDismissed[rule.id] || 0;
    if (dismissed > 0) {
      score -= dismissed * 35;
    }

    return { score, reasons };
  }

  function renderProblemResults(rawQuery) {
    const container = document.getElementById('brProblemResults');
    if (!container) return;

    const query = (rawQuery || '').trim().toLowerCase();
    const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
    const allRules = getAllProblemRules();

    const filtered = allRules.filter((rule) => {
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

      return (
        tokens.every((t) => haystack.includes(t)) ||
        (rule.keywords || []).some((kw) => query.includes(String(kw).toLowerCase()))
      );
    });

    if (!filtered.length) {
      container.innerHTML =
        '<div class="br-empty">No matching scenario found. Try keywords like <strong>fixed price</strong>, <strong>ASAP</strong>, <strong>revisions</strong>, <strong>agency</strong>, or <strong>make it pop</strong>.</div>';
      return;
    }

    const ranked = filtered
      .map((rule) => ({ rule, meta: scoreRule(rule) }))
      .sort((a, b) => b.meta.score - a.meta.score);

    const ruleMap = new Map(ranked.map((item) => [item.rule.id, item.rule]));

    container.innerHTML = ranked
      .map(({ rule, meta }) => {
        const extraBadges = meta.reasons
          .slice(0, 2)
          .map((r) => `<span class="br-badge ${r.cls}">${escapeHtml(r.text)}</span>`)
          .join('');

        return `
          <article class="br-card">
            <div class="br-badge-row">
              <span class="br-badge">${escapeHtml(rule.category)}</span>
              ${extraBadges}
            </div>
            <h3 class="br-card-title">${escapeHtml(rule.title)}</h3>
            <p class="br-card-risk"><strong>Hidden Risk:</strong> ${escapeHtml(rule.risk)}</p>

            <div class="br-question-box">
              <span class="br-question-label">${rule.isCustom ? 'Your Saved Question' : 'Peer-Tested Client Question'}</span>
              ${escapeHtml(rule.clientQuestion)}
            </div>

            <div class="br-peer-box">
              <strong>${rule.isCustom ? 'Personal Note:' : 'Real Freelancer Tip:'}</strong> ${escapeHtml(rule.peerSuggestion)}
            </div>

            <div class="br-card-actions">
              <button type="button" class="br-btn br-btn-primary" data-action="add" data-id="${escapeHtml(rule.id)}">+ Add to Sheet</button>
              <button type="button" class="br-btn" data-action="copy" data-id="${escapeHtml(rule.id)}">Copy</button>
              ${
                rule.isCustom
                  ? `<button type="button" class="br-btn br-btn-subtle" data-action="delete" data-id="${escapeHtml(rule.id)}">Delete</button>`
                  : `<button type="button" class="br-btn br-btn-subtle" data-action="dismiss" data-id="${escapeHtml(rule.id)}">Skip</button>`
              }
            </div>
          </article>
        `;
      })
      .join('');

    container.querySelectorAll('button[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        const id = btn.dataset.id;
        const rule = ruleMap.get(id);
        if (!rule) return;

        if (action === 'add') {
          addQuestionToMainSheet(rule.clientQuestion);
          recordRuleAction(rule, 'add');
        } else if (action === 'copy') {
          copyText(rule.clientQuestion);
          recordRuleAction(rule, 'copy');
        } else if (action === 'dismiss') {
          recordRuleAction(rule, 'dismiss');
        } else if (action === 'delete') {
          memory.customRules = (memory.customRules || []).filter((r) => r.id !== id);
          saveMemory();
          renderChips();
          renderMemoryBar();
          updateFabBadge();
          renderProblemResults(rawQuery);
          showToast('Removed from your playbook');
        }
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
        '<div class="br-empty">Start typing a client question above to get live peer suggestions adapted to your style.</div>';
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
        const patternHit = rule.patterns.some((p) => {
          try {
            return new RegExp(p, 'i').test(text);
          } catch {
            return false;
          }
        });

        if (rule.minLength) {
          if (text.length >= rule.minLength && patternHit) triggered = true;
        } else if (patternHit) {
          triggered = true;
        }
      }

      if (triggered) warnings.push(rule);
    });

    if (!warnings.length) {
      const style = getStyleSummary();
      feedbackEl.innerHTML = `
        <article class="br-card">
          <span class="br-badge br-badge-ok">Looks Good</span>
          <h3 class="br-card-title">Clear, polite & client-friendly draft</h3>
          <p class="br-card-risk">
            No red-flag phrasing detected. Fits your <strong>${escapeHtml(style.label)}</strong> profile — you can add it directly to the sheet or save it to your personal playbook above.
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
        const rewrite = btn.getAttribute('data-apply');
        coachInput.value = rewrite;
        learnWritingStyle(rewrite);
        renderMemoryBar();
        renderCoachStyleBanner();
        runQuestionCoach(coachInput.value);
        showToast('Suggestion applied to your draft');
      });
    });

    feedbackEl.querySelectorAll('button[data-add-rewrite]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rewrite = btn.getAttribute('data-add-rewrite');
        learnWritingStyle(rewrite);
        renderMemoryBar();
        renderCoachStyleBanner();
        addQuestionToMainSheet(rewrite);
      });
    });
  }

  // Hooks into BriefReady's main workspace inputs passively (read-only observation)
  function attachWorkspaceObservers() {
    const chatInput = document.getElementById('chat-input');
    if (chatInput) {
      currentBriefText = chatInput.value || '';
      chatInput.addEventListener('input', () => {
        clearTimeout(briefLearnTimer);
        briefLearnTimer = setTimeout(() => learnFromCurrentBrief(chatInput.value), 350);
      });

      // Also catch sample button clicks that programmatically update chatInput.value
      const sampleBar = document.getElementById('sample-buttons');
      if (sampleBar) {
        sampleBar.addEventListener('click', () => {
          setTimeout(() => learnFromCurrentBrief(chatInput.value), 120);
        });
      }
    }

    const followupInput = document.getElementById('followup-output');
    if (followupInput) {
      followupInput.addEventListener('change', () => {
        clearTimeout(followupLearnTimer);
        followupLearnTimer = setTimeout(() => {
          learnWritingStyle(followupInput.value);
          renderMemoryBar();
          renderCoachStyleBanner();
        }, 400);
      });
    }
  }

  async function init() {
    buildUI();
    try {
      const res = await fetch(RULES_URL);
      if (!res.ok) throw new Error('Failed to load rules');
      rulesData = await res.json();

      scanExistingLocalHistory();
      attachWorkspaceObservers();
      renderChips();
      renderMemoryBar();
      renderCoachStyleBanner();
      updateFabBadge();
      renderProblemResults('');
      runQuestionCoach('');
    } catch (err) {
      const container = document.getElementById('brProblemResults');
      if (container) {
        container.innerHTML =
          '<div class="br-empty">Could not load <code>data/assistant-rules.json</code>. Please open BriefReady using VS Code <strong>Live Server</strong>.</div>';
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
