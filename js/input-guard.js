/* BriefReady — Welcome Screen + Back Button + Empty, Greeting & Random Input Guard */
(function () {
  const FALLBACK_EXAMPLE =
    "Hi, we need a modern website and logo for our bakery in Pune ASAP. We also want WhatsApp ordering and Instagram reels support. Budget is around 15k fixed.";

  const PROJECT_SIGNAL_REGEX =
    /\b(website|web|site|app|mobile|android|ios|design|logo|brand|branding|video|reel|reels|edit|editing|editor|youtube|podcast|shopify|wordpress|wix|webflow|figma|ui|ux|seo|social|instagram|linkedin|content|copy|copywriting|script|blog|article|marketing|ads|meta|google|landing|page|pages|store|ecommerce|e-commerce|software|erp|crm|saas|mvp|dashboard|portal|api|webhook|automation|bot|chatbot|ai|prototype|wireframe|redesign|revamp|migrate|migration|build|develop|developer|create|launch|project|brief|scope|deliverable|deliverables|feature|features|budget|price|pricing|quote|cost|rate|retainer|milestone|invoice|payment|timeline|deadline|asap|urgent|week|weeks|month|months|freelancer|designer|writer|strategist|agency|client|startup|business|company|portfolio|brochure|deck|ppt|presentation|shoot|photoshoot|hosting|domain|maintenance|bug|fix|banwana|banana|chahiye)\b|(?:₹|rs\.?|\$|usd|inr)\s*\d+|\b\d+\s?k\b/i;

  const GREETING_ONLY_REGEX =
    /^(hi+|hey+|hello+|hlo+|yo+|sup|hola|namaste|good\s*(morning|afternoon|evening|night)|how\s*are\s*you|test(ing)?|check(ing)?|ok+|okay|thanks?|thank\s*you|bye|please|help|demo|sample)[\s!.,?]*$/i;

  const KEYBOARD_SMASH_REGEX =
    /(asdf|qwer|zxcv|hjkl|yuio|dfgh|cvbn|qwerty|asdfgh|zxcvbn)/i;

  function validateMessage(raw) {
    const text = (raw || "").trim();

    if (!text) {
      return {
        valid: false,
        type: "empty",
        badge: "Ready for Input",
        title: "Waiting for your client message",
        message:
          "Start typing or press Ctrl + V in the left box to paste a WhatsApp chat, Upwork inquiry, or client email. Your structured brief will appear here automatically.",
        showClear: false,
      };
    }

    const words = text.split(/\s+/).filter(Boolean);
    const lettersOnly = text.replace(/[^a-zA-Z]/g, "");
    const hasProjectSignal = PROJECT_SIGNAL_REGEX.test(text);

    if (GREETING_ONLY_REGEX.test(text)) {
      return {
        valid: false,
        type: "greeting",
        badge: "No Project Details Found",
        title: "This looks like a greeting, not a project brief",
        message:
          "We didn't find any project goals, deliverables, timeline, or budget in this text. Paste the actual client requirement message in the left box—or load a sample brief below.",
        showClear: true,
      };
    }

    const hasRepeatedChars = /(.)\1{4,}/i.test(text);
    const hasAbsurdToken = words.some(
      (w) => w.length > 28 && !w.includes("http") && !w.includes("/") && !w.includes("@")
    );
    const vowelsCount = (lettersOnly.match(/[aeiouy]/gi) || []).length;
    const vowelRatio = lettersOnly.length > 0 ? vowelsCount / lettersOnly.length : 0;

    if (
      lettersOnly.length < 3 ||
      hasRepeatedChars ||
      hasAbsurdToken ||
      (!hasProjectSignal && KEYBOARD_SMASH_REGEX.test(text)) ||
      (!hasProjectSignal && lettersOnly.length >= 6 && vowelRatio < 0.16)
    ) {
      return {
        valid: false,
        type: "random",
        badge: "Unrecognized Input",
        title: "This doesn't look like a real client message",
        message:
          "Random text, numbers, or placeholder characters won't produce a useful brief. Paste a real message describing what the client wants built or delivered.",
        showClear: true,
      };
    }

    if (!hasProjectSignal && (words.length < 18 || text.length < 90)) {
      return {
        valid: false,
        type: "insufficient",
        badge: "Missing Project Context",
        title: "No clear project details detected yet",
        message:
          "Add a bit more context—like what needs to be made (website, video, design, app), expected timeline, or budget—so BriefReady can analyze scope gaps accurately.",
        showClear: true,
      };
    }

    return { valid: true, type: "valid" };
  }

  function findRightBriefPanel(briefHeading, textarea) {
    let node = briefHeading.parentElement;
    let keepEl = briefHeading;

    while (node && node.parentElement) {
      const parent = node.parentElement;
      if (
        parent === document.body ||
        parent === document.documentElement ||
        parent.tagName === "MAIN" ||
        parent.contains(textarea)
      ) {
        break;
      }

      const nodeTextLen = (node.textContent || "").trim().length;
      const headingTextLen = (briefHeading.textContent || "").trim().length;
      if (node.children.length <= 2 && nodeTextLen <= headingTextLen + 80) {
        keepEl = node;
        node = parent;
      } else {
        break;
      }
    }

    if (!node || node.contains(textarea)) return null;
    return { panel: node, keepEl };
  }

  function findWorkspaceContainer(textarea, briefHeading) {
    const mainEl = document.querySelector("main");
    if (mainEl && mainEl.contains(textarea) && mainEl.contains(briefHeading)) {
      return mainEl;
    }
    let el = textarea.parentElement;
    while (el && el !== document.body) {
      if (el.contains(briefHeading)) return el;
      el = el.parentElement;
    }
    return null;
  }

  function initGuard() {
    const textarea =
      document.querySelector(".input-card textarea") ||
      document.querySelector("#chat-input") ||
      document.querySelector("textarea:not(.followup-textarea)");

    if (!textarea) return;

    const briefHeading = Array.from(
      document.querySelectorAll("h1, h2, h3, h4, .card-title, .panel-title, .section-title")
    ).find((el) => el.textContent.trim().toLowerCase().includes("actionable project brief"));

    if (!briefHeading) return;

    const rightTarget = findRightBriefPanel(briefHeading, textarea);
    if (!rightTarget) return;

    const briefPanel = rightTarget.panel;
    briefPanel.classList.add("br-guard-panel");
    rightTarget.keepEl.classList.add("br-guard-keep");

    const noticeEl = document.createElement("div");
    noticeEl.className = "br-guard-notice";
    briefPanel.appendChild(noticeEl);

    const workspaceEl = findWorkspaceContainer(textarea, briefHeading);
    let workspaceUnlocked = textarea.value.trim().length > 0;
    let manualWelcome = false;
    let welcomeWrap = null;

    if (workspaceEl && workspaceEl.parentElement) {
      welcomeWrap = document.createElement("div");
      welcomeWrap.className = "br-welcome-wrap";
      welcomeWrap.innerHTML = `
        <div class="br-guard-notice br-welcome-card">
          <div class="br-guard-badge">Ready for Input</div>
          <h3 class="br-guard-title">Paste a client message to generate a brief</h3>
          <p class="br-guard-desc">
            Drop a raw WhatsApp chat, Upwork inquiry, or client email in the workspace. BriefReady will extract confirmed details, flag missing scope, and draft follow-up questions.
          </p>
          <div class="br-guard-tips">
            <div class="br-guard-tips-label">What works best here:</div>
            <ul>
              <li>A raw WhatsApp, email, or DM from a client</li>
              <li>Project type or goal (e.g., website, reels, branding, app)</li>
              <li>Any rough timeline, budget, or vague words like "ASAP" / "modern"</li>
            </ul>
          </div>
          <div class="br-guard-actions">
            <button type="button" class="br-guard-btn-primary" data-br-welcome="weak">Paste Your Message</button>
            <button type="button" class="br-guard-btn-secondary" data-br-welcome="strong">See Detailed Example</button>
          </div>
        </div>
      `;
      workspaceEl.parentElement.insertBefore(welcomeWrap, workspaceEl);
    }

    // Top toolbar mein 'Strong Brief' ke bilkul left mein Back icon button add karein
    const strongBtn = Array.from(document.querySelectorAll("button")).find(
      (btn) => btn.textContent.trim().toLowerCase() === "strong brief"
    );

    if (strongBtn && strongBtn.parentElement && !document.querySelector(".br-back-btn")) {
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "br-back-btn";
      backBtn.title = "Back to Start";
      backBtn.setAttribute("aria-label", "Back to Start");
      backBtn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="19" y1="12" x2="5" y2="12"></line>
          <polyline points="12 19 5 12 12 5"></polyline>
        </svg>
      `;
      backBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        showWelcomeScreen();
      });
      strongBtn.parentElement.insertBefore(backBtn, strongBtn);
    }

    // Client Follow-up Questions card guard
    const followupCard = document.querySelector(".followup-card");
    if (followupCard) {
      followupCard.classList.add("br-guard-followup");
      const fHeading = followupCard.querySelector(
        "h1, h2, h3, h4, .card-title, .panel-title, .section-title"
      );
      if (fHeading) {
        const fKeep =
          fHeading.parentElement !== followupCard &&
          fHeading.parentElement.children.length <= 2
            ? fHeading.parentElement
            : fHeading;
        fKeep.classList.add("br-guard-keep");
      }
      const followupNoticeEl = document.createElement("div");
      followupNoticeEl.className = "br-guard-followup-msg";
      followupNoticeEl.textContent =
        "Follow-up questions will appear here once a valid client message is pasted above.";
      followupCard.appendChild(followupNoticeEl);
    }

    // Input Diagnostics pills under textarea
    const inputCard = textarea.closest(".input-card");
    let diagPillsRow = null;
    let diagNeutralEl = null;
    if (inputCard) {
      const diagLabel = Array.from(inputCard.querySelectorAll("*")).find(
        (el) =>
          el.children.length === 0 &&
          el.textContent.trim().toLowerCase() === "input diagnostics"
      );
      if (diagLabel && diagLabel.nextElementSibling) {
        diagPillsRow = diagLabel.nextElementSibling;
        diagNeutralEl = document.createElement("div");
        diagNeutralEl.className = "br-diag-neutral";
        diagNeutralEl.innerHTML =
          '<span class="br-diag-pill-idle">Waiting for a valid client brief</span>';
        diagPillsRow.parentElement.insertBefore(diagNeutralEl, diagPillsRow.nextSibling);
      }
    }

    let lastStateKey = "";

    function showWelcomeScreen() {
      manualWelcome = true;
      workspaceUnlocked = false;
      lastStateKey = "welcome";
      if (workspaceEl) workspaceEl.classList.add("br-welcome-hidden");
      if (welcomeWrap) welcomeWrap.style.display = "block";
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function unlockWorkspace() {
      manualWelcome = false;
      workspaceUnlocked = true;
      if (workspaceEl) workspaceEl.classList.remove("br-welcome-hidden");
      if (welcomeWrap) welcomeWrap.style.display = "none";
    }

    function selectAllBriefText() {
      if (!textarea.value) return;
      textarea.focus();
      textarea.select();
      if (typeof textarea.setSelectionRange === "function") {
        textarea.setSelectionRange(0, textarea.value.length);
      }
    }

    function loadExampleBrief(preferredLabel) {
      unlockWorkspace();

      const sampleBtn = Array.from(document.querySelectorAll("button")).find(
        (btn) => btn.textContent.trim().toLowerCase() === preferredLabel.toLowerCase()
      );
      if (sampleBtn) {
        sampleBtn.click();
      } else {
        textarea.value = FALLBACK_EXAMPLE;
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
        textarea.dispatchEvent(new Event("change", { bubbles: true }));
      }

      evaluate();
      requestAnimationFrame(() => {
        evaluate();
        selectAllBriefText();
      });
      setTimeout(() => {
        evaluate();
        selectAllBriefText();
      }, 100);
    }

    function clearInput() {
      unlockWorkspace();
      textarea.value = "";
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      textarea.dispatchEvent(new Event("change", { bubbles: true }));
      textarea.focus();
      setTimeout(evaluate, 50);
    }

    if (welcomeWrap) {
      welcomeWrap
        .querySelector('[data-br-welcome="weak"]')
        ?.addEventListener("click", () => loadExampleBrief("Weak Brief"));
      welcomeWrap
        .querySelector('[data-br-welcome="strong"]')
        ?.addEventListener("click", () => loadExampleBrief("Strong Brief"));
    }

    function evaluate() {
      if (manualWelcome && welcomeWrap && workspaceEl) {
        workspaceEl.classList.add("br-welcome-hidden");
        welcomeWrap.style.display = "block";
        lastStateKey = "welcome";
        return;
      }

      if (textarea.value.trim().length > 0 && !workspaceUnlocked) {
        unlockWorkspace();
      }

      if (!workspaceUnlocked && welcomeWrap && workspaceEl) {
        workspaceEl.classList.add("br-welcome-hidden");
        welcomeWrap.style.display = "block";
        lastStateKey = "welcome";
        return;
      }

      if (workspaceEl) workspaceEl.classList.remove("br-welcome-hidden");
      if (welcomeWrap) welcomeWrap.style.display = "none";

      const result = validateMessage(textarea.value);
      const stateKey = `ws:${result.valid ? "valid" : result.type}`;

      if (stateKey === lastStateKey) return;
      lastStateKey = stateKey;

      if (result.valid) {
        briefPanel.classList.remove("br-guard-active");
        if (followupCard) followupCard.classList.remove("br-guard-active");
        if (diagPillsRow) diagPillsRow.classList.remove("br-diag-hidden");
        if (diagNeutralEl) diagNeutralEl.style.display = "none";
        return;
      }

      noticeEl.innerHTML = `
        <div class="br-guard-badge br-guard-badge-${result.type}">${result.badge}</div>
        <h3 class="br-guard-title">${result.title}</h3>
        <p class="br-guard-desc">${result.message}</p>
        <div class="br-guard-tips">
          <div class="br-guard-tips-label">What works best here:</div>
          <ul>
            <li>A raw WhatsApp, email, or DM from a client</li>
            <li>Project type or goal (e.g., website, reels, branding, app)</li>
            <li>Any rough timeline, budget, or vague words like "ASAP" / "modern"</li>
          </ul>
        </div>
        <div class="br-guard-actions">
          <button type="button" class="br-guard-btn-primary" data-br-action="weak">Load Sample Brief</button>
          <button type="button" class="br-guard-btn-secondary" data-br-action="strong">See Detailed Example</button>
          ${
            result.showClear
              ? '<button type="button" class="br-guard-btn-ghost" data-br-action="clear">Clear Input</button>'
              : ""
          }
        </div>
      `;

      noticeEl.querySelector('[data-br-action="weak"]')?.addEventListener("click", () => {
        loadExampleBrief("Weak Brief");
      });
      noticeEl.querySelector('[data-br-action="strong"]')?.addEventListener("click", () => {
        loadExampleBrief("Strong Brief");
      });
      noticeEl.querySelector('[data-br-action="clear"]')?.addEventListener("click", clearInput);

      briefPanel.classList.add("br-guard-active");
      if (followupCard) followupCard.classList.add("br-guard-active");
      if (diagPillsRow) diagPillsRow.classList.add("br-diag-hidden");
      if (diagNeutralEl) diagNeutralEl.style.display = "flex";
    }

    textarea.addEventListener("input", evaluate);
    textarea.addEventListener("change", evaluate);
    document.addEventListener("click", () => setTimeout(evaluate, 60));

    evaluate();
    setTimeout(evaluate, 200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGuard);
  } else {
    initGuard();
  }
})();
