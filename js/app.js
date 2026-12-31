(() => {
  'use strict';

  const RING_CIRCUMFERENCE = 2 * Math.PI * 54;
  const STARTER_TEMPLATE = [
    'Objective: ',
    'Target Audience: ',
    'Deliverables: ',
    'Timeline: ',
    'Success Metrics: ',
    'Budget: ',
    'Constraints: ',
    'Owner & Stakeholders: '
  ].join('\n\n');

  const state = {
    rulesConfig: null,
    samples: [],
    lastAnalysis: null,
    filter: 'all',
    debounceTimer: null,
    toastTimer: null
  };

  const els = {
    errorBanner: document.getElementById('error-banner'),
    rulesVersion: document.getElementById('rules-version'),
    sampleButtons: document.getElementById('sample-buttons'),
    insertTemplateBtn: document.getElementById('insert-template-btn'),
    clearBtn: document.getElementById('clear-btn'),
    briefInput: document.getElementById('brief-input'),
    wordCount: document.getElementById('word-count'),
    readTime: document.getElementById('read-time'),
    liveCheckToggle: document.getElementById('live-check-toggle'),
    analyzeBtn: document.getElementById('analyze-btn'),
    scoreCard: document.getElementById('score-card'),
    scoreRingProgress: document.getElementById('score-ring-progress'),
    scoreValue: document.getElementById('score-value'),
    statusBadge: document.getElementById('status-badge'),
    summaryText: document.getElementById('summary-text'),
    statPassed: document.getElementById('stat-passed'),
    statFailed: document.getElementById('stat-failed'),
    statCritical: document.getElementById('stat-critical'),
    filterGroup: document.getElementById('filter-group'),
    resultsList: document.getElementById('results-list'),
    copyReportBtn: document.getElementById('copy-report-btn'),
    downloadReportBtn: document.getElementById('download-report-btn'),
    toast: document.getElementById('toast')
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, 2200);
  }

  function showError(message) {
    els.errorBanner.textContent = message;
    els.errorBanner.hidden = false;
  }

  function updateInputMeta(text) {
    const words = window.BriefEngine.countWords(text);
    const seconds = window.BriefEngine.estimateReadTimeSeconds(words);
    els.wordCount.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
    els.readTime.textContent = `${seconds}s read`;
  }

  function renderSampleButtons() {
    els.sampleButtons.innerHTML = '';
    state.samples.forEach((sample) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sample-btn';
      btn.textContent = sample.label;
      btn.addEventListener('click', () => {
        els.briefInput.value = sample.text;
        updateInputMeta(sample.text);
        runAnalysis();
      });
      els.sampleButtons.appendChild(btn);
    });
  }

  function renderPendingState() {
    state.lastAnalysis = null;
    els.scoreCard.className = 'score-card is-pending';
    els.scoreValue.textContent = '—';
    els.scoreRingProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    els.statusBadge.textContent = 'Awaiting Brief';
    els.summaryText.textContent = 'Paste a brief or click a sample to run all readiness checks.';
    els.statPassed.textContent = '0';
    els.statFailed.textContent = '0';
    els.statCritical.textContent = '0';
    els.copyReportBtn.disabled = true;
    els.downloadReportBtn.disabled = true;

    const rules = state.rulesConfig ? state.rulesConfig.rules : [];
    els.resultsList.innerHTML = rules
      .map(
        (rule) => `
        <article class="rule-card is-pending">
          <div class="rule-top">
            <div class="rule-title-wrap">
              <span class="rule-icon" aria-hidden="true">•</span>
              <span class="rule-title">${escapeHtml(rule.title)}</span>
              <span class="rule-tag">${escapeHtml(rule.category)}</span>
              ${
                rule.severity === 'critical'
                  ? '<span class="rule-tag sev-critical">Critical</span>'
                  : ''
              }
            </div>
            <span class="rule-points">0 / ${rule.weight} pts</span>
          </div>
          <p class="rule-detail">${escapeHtml(rule.description)}</p>
        </article>`
      )
      .join('');
  }

  function renderResultsList(results) {
    const filtered = results.filter((item) => {
      if (state.filter === 'failed') return !item.passed;
      if (state.filter === 'passed') return item.passed;
      return true;
    });

    if (filtered.length === 0) {
      els.resultsList.innerHTML =
        state.filter === 'failed'
          ? '<p class="empty-filter">No issues found—every check passed.</p>'
          : '<p class="empty-filter">No checks match this filter yet.</p>';
      return;
    }

    els.resultsList.innerHTML = filtered
      .map((item) => {
        const stateClass = item.passed ? 'is-pass' : 'is-fail';
        const sevClass = item.severity === 'critical' ? 'sev-critical' : '';
        const icon = item.passed ? '✓' : '!';
        const fixBlock = !item.passed
          ? `
            <div class="rule-fix">
              <strong>How to fix:</strong> ${escapeHtml(item.fix)}
              ${
                item.example
                  ? `<span class="rule-example">Example: ${escapeHtml(item.example)}</span>`
                  : ''
              }
            </div>`
          : '';

        return `
          <article class="rule-card ${stateClass} ${sevClass}">
            <div class="rule-top">
              <div class="rule-title-wrap">
                <span class="rule-icon" aria-hidden="true">${icon}</span>
                <span class="rule-title">${escapeHtml(item.title)}</span>
                <span class="rule-tag">${escapeHtml(item.category)}</span>
                ${
                  item.severity === 'critical'
                    ? '<span class="rule-tag sev-critical">Critical</span>'
                    : ''
                }
              </div>
              <span class="rule-points">${item.earned} / ${item.weight} pts</span>
            </div>
            <p class="rule-detail">${escapeHtml(item.detail)}</p>
            ${fixBlock}
          </article>`;
      })
      .join('');
  }

  function runAnalysis() {
    if (!state.rulesConfig) return;
    const text = els.briefInput.value;
    updateInputMeta(text);

    if (text.trim().length === 0) {
      renderPendingState();
      return;
    }

    const analysis = window.BriefEngine.analyze(text, state.rulesConfig);
    state.lastAnalysis = analysis;

    const offset = RING_CIRCUMFERENCE * (1 - analysis.score / 100);
    els.scoreCard.className = `score-card is-${analysis.status}`;
    els.scoreValue.textContent = String(analysis.score);
    els.scoreRingProgress.style.strokeDashoffset = offset.toFixed(2);
    els.statusBadge.textContent = analysis.statusLabel;
    els.summaryText.textContent = analysis.summary;
    els.statPassed.textContent = String(analysis.passedCount);
    els.statFailed.textContent = String(analysis.failedCount);
    els.statCritical.textContent = String(analysis.criticalMissing);

    els.copyReportBtn.disabled = false;
    els.downloadReportBtn.disabled = false;

    renderResultsList(analysis.results);
  }

  function handleFilterClick(event) {
    const btn = event.target.closest('.filter-btn');
    if (!btn) return;

    state.filter = btn.dataset.filter;
    els.filterGroup.querySelectorAll('.filter-btn').forEach((el) => {
      const active = el === btn;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-selected', String(active));
    });

    if (state.lastAnalysis) {
      renderResultsList(state.lastAnalysis.results);
    }
  }

  async function handleCopyReport() {
    if (!state.lastAnalysis) return;
    const report = window.BriefEngine.generateReportText(els.briefInput.value, state.lastAnalysis);

    try {
      await navigator.clipboard.writeText(report);
      showToast('Report copied to clipboard');
    } catch {
      const temp = document.createElement('textarea');
      temp.value = report;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      temp.remove();
      showToast('Report copied to clipboard');
    }
  }

  function handleDownloadReport() {
    if (!state.lastAnalysis) return;
    const report = window.BriefEngine.generateReportText(els.briefInput.value, state.lastAnalysis);
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'briefready-report.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Downloaded briefready-report.txt');
  }

  function bindEvents() {
    els.briefInput.addEventListener('input', () => {
      updateInputMeta(els.briefInput.value);
      if (!els.liveCheckToggle.checked) return;
      clearTimeout(state.debounceTimer);
      state.debounceTimer = setTimeout(runAnalysis, 180);
    });

    els.analyzeBtn.addEventListener('click', runAnalysis);

    els.insertTemplateBtn.addEventListener('click', () => {
      els.briefInput.value = STARTER_TEMPLATE;
      els.briefInput.focus();
      updateInputMeta(STARTER_TEMPLATE);
      if (els.liveCheckToggle.checked) runAnalysis();
    });

    els.clearBtn.addEventListener('click', () => {
      els.briefInput.value = '';
      updateInputMeta('');
      renderPendingState();
      els.briefInput.focus();
    });

    els.filterGroup.addEventListener('click', handleFilterClick);
    els.copyReportBtn.addEventListener('click', handleCopyReport);
    els.downloadReportBtn.addEventListener('click', handleDownloadReport);
  }

  async function init() {
    bindEvents();
    try {
      const [rulesRes, samplesRes] = await Promise.all([
        fetch('./data/rules.json'),
        fetch('./tests/samples.json')
      ]);

      if (!rulesRes.ok || !samplesRes.ok) {
        throw new Error('Failed to fetch JSON configuration files.');
      }

      state.rulesConfig = await rulesRes.json();
      const samplesData = await samplesRes.json();
      state.samples = Array.isArray(samplesData.samples) ? samplesData.samples : [];

      els.rulesVersion.textContent = `Rules v${state.rulesConfig.version || '1.0'}`;
      renderSampleButtons();
      renderPendingState();
    } catch (err) {
      console.error(err);
      els.rulesVersion.textContent = 'Rules unavailable';
      showError(
        'Could not load data/rules.json or tests/samples.json. Run this folder through a local server (for example: "python -m http.server 8000" or VS Code Live Server) and refresh.'
      );
    }
  }

  init();
})();
