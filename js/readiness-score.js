/* BriefReady — Live Smart Project Readiness Score Badge */
(function () {
  if (window.__brReadinessInit) return;
  window.__brReadinessInit = true;

  function injectStyles() {
    if (document.getElementById("br-readiness-styles")) return;
    const style = document.createElement("style");
    style.id = "br-readiness-styles";
    style.textContent = `
      .br-readiness-wrap {
        position: relative;
        display: inline-flex;
        align-items: center;
      }

      .br-readiness-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        height: 34px;
        padding: 0 12px;
        border-radius: 8px;
        border: 1px solid #d6d0c4;
        background: #ffffff;
        color: #1c1b18;
        font-family: inherit;
        font-size: 13px;
        font-weight: 500;
        line-height: 1;
        cursor: pointer;
        white-space: nowrap;
        transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
      }

      .br-readiness-btn:hover {
        background: #faf8f4;
        border-color: #b8b0a2;
      }

      .br-readiness-btn.is-high {
        border-color: #b7dcc8;
        background: #f4faf6;
      }

      .br-readiness-btn.is-medium {
        border-color: #f3d68a;
        background: #fffbeb;
      }

      .br-readiness-btn.is-low {
        border-color: #f3bcbc;
        background: #fef5f5;
      }

      .br-readiness-btn.is-idle {
        color: #6b655c;
        background: #faf9f6;
      }

      .br-readiness-score {
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }

      .br-readiness-dot {
        width: 10px;
        height: 10px;
        border-radius: 999px;
        flex-shrink: 0;
        background: #a8a29e;
      }

      .br-readiness-btn.is-high .br-readiness-dot {
        background: #22c55e;
        box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.18);
      }

      .br-readiness-btn.is-medium .br-readiness-dot {
        background: #eab308;
        box-shadow: 0 0 0 3px rgba(234, 179, 8, 0.22);
      }

      .br-readiness-btn.is-low .br-readiness-dot {
        background: #ef4444;
        box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.18);
      }

      /* Breakdown Popover */
      .br-readiness-popover {
        position: absolute;
        top: calc(100% + 8px);
        left: 0;
        width: 285px;
        max-width: calc(100vw - 32px);
        padding: 14px 16px;
        border-radius: 12px;
        border: 1px solid #dfd9cd;
        background: #ffffff;
        box-shadow: 0 12px 28px rgba(28, 27, 24, 0.12);
        z-index: 1200;
        text-align: left;
      }

      .br-readiness-popover[hidden] {
        display: none;
      }

      .br-pop-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
      }

      .br-pop-title {
        font-size: 13px;
        font-weight: 700;
        color: #1c1b18;
      }

      .br-pop-verdict {
        font-size: 11px;
        font-weight: 600;
        padding: 3px 8px;
        border-radius: 999px;
        background: #f3efe6;
        color: #5c5548;
      }

      .br-pop-verdict.is-high {
        background: #e6f6ec;
        color: #1f6b45;
      }

      .br-pop-verdict.is-medium {
        background: #fef3c7;
        color: #92400e;
      }

      .br-pop-verdict.is-low {
        background: #fee2e2;
        color: #991b1b;
      }

      .br-pop-bar-track {
        width: 100%;
        height: 6px;
        border-radius: 999px;
        background: #eeeae1;
        overflow: hidden;
        margin: 8px 0 12px;
      }

      .br-pop-bar-fill {
        height: 100%;
        border-radius: 999px;
        transition: width 0.25s ease;
        background: #a8a29e;
      }

      .br-pop-bar-fill.is-high { background: #22c55e; }
      .br-pop-bar-fill.is-medium { background: #eab308; }
      .br-pop-bar-fill.is-low { background: #ef4444; }

      .br-pop-rows {
        display: grid;
        gap: 7px;
        font-size: 12.5px;
        color: #44403c;
      }

      .br-pop-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .br-pop-row strong {
        font-weight: 600;
        color: #1c1b18;
        font-variant-numeric: tabular-nums;
      }

      .br-pop-tip {
        margin-top: 11px;
        padding-top: 9px;
        border-top: 1px solid #eeeae1;
        font-size: 12px;
        line-height: 1.45;
        color: #57534e;
      }

      @media print {
        .br-readiness-wrap {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function getText(id) {
    const el = document.getElementById(id);
    return el ? el.textContent.trim() : "";
  }

  function parseDiagCounts() {
    const diagText = getText("diag-chips");
    const matchNum = (rx) => {
      const m = diagText.match(rx);
      return m ? parseInt(m[1], 10) : 0;
    };
    return {
      riskFlags: matchNum(/(\d+)\s*(?:risk|unresolved)\s*flags?/i),
      vaguePhrases: matchNum(/(\d+)\s*vague\s*phrases?/i),
      criticalMissing: matchNum(/(\d+)\s*(?:critical\s*)?missing\s*items?/i),
    };
  }

  function calculateSmartReadiness() {
    const textarea = document.getElementById("chat-input");
    const briefCard = document.querySelector(".brief-card");
    const rawText = textarea ? textarea.value.trim() : "";
    const guardActive = Boolean(briefCard && briefCard.classList.contains("br-guard-active"));

    if (!rawText || guardActive) {
      return {
        idle: true,
        score: null,
        level: "idle",
        verdict: "Waiting for brief",
        breakdown: null,
        tip: "Paste a client message to calculate how ready this project is to quote.",
      };
    }

    const confirmed = parseInt(getText("sum-confirmed"), 10) || 0;
    const unclear = parseInt(getText("sum-unclear"), 10) || 0;
    const missing = parseInt(getText("sum-missing"), 10) || 0;
    const totalSections = confirmed + unclear + missing;

    if (totalSections === 0) {
      return {
        idle: true,
        score: null,
        level: "idle",
        verdict: "Waiting for brief",
        breakdown: null,
        tip: "Paste a client message to calculate how ready this project is to quote.",
      };
    }

    const timelineTitle = getText("meta-timeline-title").toLowerCase();
    const budgetTitle = getText("meta-budget-title").toLowerCase();
    const diag = parseDiagCounts();

    // 1. Core Scope Clarity (Max 40 pts)
    let clarityPts = Math.round(((confirmed * 1.0 + unclear * 0.35) / totalSections) * 40);
    if (confirmed >= 3 && unclear === 0 && missing === 0) clarityPts = 40;

    // 2. Timeline Clarity (Max 20 pts)
    let timelinePts = 0;
    if (
      timelineTitle &&
      !timelineTitle.includes("missing") &&
      !timelineTitle.includes("pending") &&
      !timelineTitle.includes("unclear")
    ) {
      timelinePts = /\b(asap|urgent|quickly)\b/i.test(rawText) && !/\b(\d+\s*(days?|weeks?|months?)|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(rawText)
        ? 14
        : 20;
    } else if (timelineTitle.includes("unclear")) {
      timelinePts = 8;
    }

    // 3. Budget & Payment Terms (Max 20 pts)
    let budgetPts = 0;
    if (
      budgetTitle &&
      !budgetTitle.includes("missing") &&
      !budgetTitle.includes("pending") &&
      !budgetTitle.includes("unclear")
    ) {
      budgetPts = 20;
    } else if (budgetTitle.includes("unclear")) {
      budgetPts = 8;
    }

    // 4. Risk, Vague Language & Trap Analysis (Base 20 pts)
    let safetyPts = 20;
    safetyPts -= Math.min(14, Math.round(diag.riskFlags * 2.2));
    safetyPts -= Math.min(9, Math.round(diag.vaguePhrases * 1.5));
    safetyPts -= Math.min(10, diag.criticalMissing * 4);

    // Extra commercial red flags in message
    let trapPenalty = 0;
    if (/unlimited\s+revisions?/i.test(rawText)) trapPenalty += 5;
    if (/unpaid\s+trial|free\s+(?:sample|demo|post-launch|tweaks)/i.test(rawText)) trapPenalty += 4;
    if (/net[\s-]*(?:45|60|90)|after\s+final\s+delivery/i.test(rawText)) trapPenalty += 4;
    if (/\btbd\b|figure\s+it\s+out|tight\s+but\s+good/i.test(rawText)) trapPenalty += 3;

    // Healthy readiness bonuses
    let bonusPts = 0;
    if (/\b(?:50%|40%|30%|advance|milestone)\b/i.test(rawText)) bonusPts += 4;
    if (/\b(?:assets|logo|copy|photos|brand guidelines)\b.*\b(?:ready|available|in google drive|attached)\b/i.test(rawText)) bonusPts += 3;
    if (/\b(?:1|2|3)\s+revisions?\b/i.test(rawText)) bonusPts += 3;

    const rawScore = clarityPts + timelinePts + budgetPts + safetyPts - trapPenalty + bonusPts;
    const score = Math.max(8, Math.min(100, Math.round(rawScore)));

    let level = "low";
    let verdict = "High Scope Risk";
    if (score >= 75) {
      level = "high";
      verdict = "Ready to Quote";
    } else if (score >= 45) {
      level = "medium";
      verdict = "Needs Clarification";
    }

    // Actionable 1-line guidance
    const fixes = [];
    if (timelinePts < 15) fixes.push("firm launch date");
    if (budgetPts < 15) fixes.push("budget & payment terms");
    if (diag.riskFlags >= 3 || trapPenalty >= 5) fixes.push("revision & scope boundaries");
    if (unclear > 0 || diag.vaguePhrases >= 3) fixes.push("vague deliverables");

    const tip =
      score >= 75
        ? "Strong brief clarity. Verify minor details and send your formal quote."
        : `Clarify ${fixes.slice(0, 2).join(" and ") || "missing project scope"} before quoting.`;

    return {
      idle: false,
      score,
      level,
      verdict,
      breakdown: {
        clarityPts,
        timelinePts,
        budgetPts,
        safetyNet: Math.max(0, Math.min(20, safetyPts - trapPenalty + bonusPts)),
        riskFlags: diag.riskFlags,
        vaguePhrases: diag.vaguePhrases,
      },
      tip,
    };
  }

  function initReadinessWidget() {
    injectStyles();

    const toolbar = document.querySelector(".sample-toolbar");
    if (!toolbar) return;

    const wrap = document.createElement("div");
    wrap.className = "br-readiness-wrap";
    wrap.id = "br-readiness-wrap";
    wrap.innerHTML = `
      <button type="button" class="br-readiness-btn is-idle" id="br-readiness-btn" aria-expanded="false" title="Click for score breakdown">
        <span>Project Readiness:</span>
        <span class="br-readiness-score" id="br-readiness-value">--/100</span>
        <span class="br-readiness-dot" aria-hidden="true"></span>
      </button>
      <div class="br-readiness-popover" id="br-readiness-popover" role="region" aria-label="Readiness score breakdown" hidden></div>
    `;

    const btn = wrap.querySelector("#br-readiness-btn");
    const valEl = wrap.querySelector("#br-readiness-value");
    const popover = wrap.querySelector("#br-readiness-popover");

    function placeNextToHistory() {
      const buttons = Array.from(toolbar.querySelectorAll("button"));
      const historyBtn = buttons.find(
        (b) =>
          b !== btn &&
          !wrap.contains(b) &&
          b.textContent.trim().toLowerCase().includes("history")
      );

      if (historyBtn) {
        if (wrap.previousElementSibling !== historyBtn) {
          historyBtn.insertAdjacentElement("afterend", wrap);
        }
        return;
      }

      const clearBtn = document.getElementById("clear-btn");
      if (clearBtn && !toolbar.contains(wrap)) {
        clearBtn.insertAdjacentElement("afterend", wrap);
      } else if (!toolbar.contains(wrap)) {
        toolbar.appendChild(wrap);
      }
    }

    let latestResult = null;

    function renderPopover(res) {
      if (res.idle) {
        popover.innerHTML = `
          <div class="br-pop-head">
            <span class="br-pop-title">Project Readiness</span>
            <span class="br-pop-verdict">Idle</span>
          </div>
          <div class="br-pop-tip" style="border-top:none;margin-top:4px;padding-top:0;">${res.tip}</div>
        `;
        return;
      }

      const b = res.breakdown;
      popover.innerHTML = `
        <div class="br-pop-head">
          <span class="br-pop-title">Readiness: ${res.score}/100</span>
          <span class="br-pop-verdict is-${res.level}">${res.verdict}</span>
        </div>
        <div class="br-pop-bar-track">
          <div class="br-pop-bar-fill is-${res.level}" style="width:${res.score}%"></div>
        </div>
        <div class="br-pop-rows">
          <div class="br-pop-row"><span>Scope Clarity</span><strong>${b.clarityPts}/40</strong></div>
          <div class="br-pop-row"><span>Timeline Definition</span><strong>${b.timelinePts}/20</strong></div>
          <div class="br-pop-row"><span>Budget &amp; Terms</span><strong>${b.budgetPts}/20</strong></div>
          <div class="br-pop-row"><span>Risk &amp; Clarity Health</span><strong>${b.safetyNet}/20</strong></div>
        </div>
        <div class="br-pop-tip">${res.tip}</div>
      `;
    }

    function updateReadiness() {
      placeNextToHistory();
      const res = calculateSmartReadiness();
      latestResult = res;
      window.BriefReadyReadiness = res;

      btn.classList.remove("is-idle", "is-high", "is-medium", "is-low");
      btn.classList.add("is-" + res.level);
      valEl.textContent = res.idle ? "--/100" : `${res.score}/100`;

      if (!popover.hidden) {
        renderPopover(res);
      }
    }

    let rafId = null;
    function scheduleUpdate(delayMs) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateReadiness);
      if (delayMs) setTimeout(updateReadiness, delayMs);
    }

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = popover.hidden;
      if (willOpen) {
        updateReadiness();
        renderPopover(latestResult);
        popover.hidden = false;
        btn.setAttribute("aria-expanded", "true");
      } else {
        popover.hidden = true;
        btn.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("click", (e) => {
      if (!wrap.contains(e.target) && !popover.hidden) {
        popover.hidden = true;
        btn.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !popover.hidden) {
        popover.hidden = true;
        btn.setAttribute("aria-expanded", "false");
      }
    });

    const chatInput = document.getElementById("chat-input");
    if (chatInput) {
      chatInput.addEventListener("input", () => scheduleUpdate(160));
      chatInput.addEventListener("change", () => scheduleUpdate(160));
    }

    // Watch DOM updates when engine recalculates brief or history button mounts
    const watchTargets = [
      document.getElementById("brief-status-summary"),
      document.getElementById("diag-chips"),
      document.getElementById("brief-meta-grid"),
      document.querySelector(".brief-card"),
    ].filter(Boolean);

    const briefObserver = new MutationObserver(() => scheduleUpdate(60));
    watchTargets.forEach((el) => {
      briefObserver.observe(el, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["class"],
      });
    });

    const toolbarObserver = new MutationObserver(() => placeNextToHistory());
    toolbarObserver.observe(toolbar, { childList: true });

    placeNextToHistory();
    scheduleUpdate(120);
    setTimeout(updateReadiness, 400);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initReadinessWidget);
  } else {
    initReadinessWidget();
  }
})();
