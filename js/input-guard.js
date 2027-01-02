/* BriefReady — Welcome Screen + Browser Back/Forward Sync + Input Guard */
(function () {
  if (window.__brInputGuardInitialized) return;
  window.__brInputGuardInitialized = true;

  const FALLBACK_EXAMPLE =
    "Hi, we need a modern website and logo for our bakery in Pune ASAP. We also want WhatsApp ordering and Instagram reels support. Budget is around 15k fixed.";

  const PROJECT_SIGNAL_REGEX =
    /\b(website|web|site|app|mobile|android|ios|design|logo|brand|branding|video|reel|reels|edit|editing|editor|youtube|podcast|shopify|wordpress|wix|webflow|figma|ui|ux|seo|social|instagram|linkedin|content|copy|copywriting|script|blog|article|marketing|ads|meta|google|landing|page|pages|store|ecommerce|e-commerce|software|erp|crm|saas|mvp|dashboard|portal|api|webhook|automation|bot|chatbot|ai|prototype|wireframe|redesign|revamp|migrate|migration|build|develop|developer|create|launch|project|brief|scope|deliverable|deliverables|feature|features|budget|price|pricing|quote|cost|rate|retainer|milestone|invoice|payment|timeline|deadline|asap|urgent|week|weeks|month|months|freelancer|designer|writer|strategist|agency|client|startup|business|company|portfolio|brochure|deck|ppt|presentation|shoot|photoshoot|hosting|domain|maintenance|bug|fix|banwana|banana|chahiye)\b|(?:₹|rs\.?|\$|usd|inr)\s*\d+|\b\d+\s?k\b/i;

  const GREETING_ONLY_REGEX =
    /^(hi+|hey+|hello+|hlo+|yo+|sup|hola|namaste|good\s*(morning|afternoon|evening|night)|how\s*are\s*you|test(ing)?|check(ing)?|ok+|okay|thanks?|thank\s*you|bye|please|help|demo|sample)[\s!.,?]*$/i;

  const KEYBOARD_SMASH_REGEX =
    /(asdf|qwer|zxcv|hjkl|yuio|dfgh|cvbn|qwerty|asdfgh|zxcvbn)/i;

  let toastTimer = null;

  function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("is-visible");
    }, 2400);
  }

  function injectStyles() {
    if (document.getElementById("br-guard-inline-styles")) return;
    const style = document.createElement("style");
    style.id = "br-guard-inline-styles";
    style.textContent = `
      .br-welcome-hidden { display: none !important; }
      .br-welcome-wrap {
        display: none;
        max-width: 1120px;
        margin: 28px auto;
        padding: 0 24px;
      }
      .br-welcome-wrap .br-welcome-card { display: block; }
      .br-back-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 34px;
        padding: 0;
        border-radius: 8px;
        border: 1px solid #d6d0c4;
        background: #ffffff;
        color: #1c1b18;
        cursor: pointer;
        flex-shrink: 0;
        transition: background 0.15s ease, border-color 0.15s ease, transform 0.1s ease;
      }
      .br-back-btn:hover {
        background: #f5f2eb;
        border-color: #b8b0a2;
      }
      .br-back-btn:active { transform: scale(0.95); }
      .br-guard-panel.br-guard-active > :not(.br-guard-keep):not(.br-guard-notice) {
        display: none !important;
      }
      .br-guard-notice {
        display: none;
        margin-top: 16px;
        padding: 28px 24px;
        border: 1px dashed #d6d0c4;
        border-radius: 12px;
        background: #faf9f6;
      }
      .br-guard-panel.br-guard-active .br-guard-notice { display: block; }
      .br-guard-badge {
        display: inline-block;
        font-size: 12px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 999px;
        margin-bottom: 12px;
        background: #f3efe6;
        color: #5c5548;
        border: 1px solid #e4ddd0;
      }
      .br-guard-badge-greeting,
      .br-guard-badge-random,
      .br-guard-badge-insufficient {
        background: #fef3c7;
        color: #92400e;
        border-color: #fde68a;
      }
      .br-guard-title {
        margin: 0 0 8px 0;
        font-size: 17px;
        font-weight: 600;
        color: #1c1b18;
      }
      .br-guard-desc {
        margin: 0 0 18px 0;
        font-size: 14px;
        line-height: 1.55;
        color: #57534e;
      }
      .br-guard-tips {
        background: #ffffff;
        border: 1px solid #e7e2d8;
        border-radius: 10px;
        padding: 14px 16px;
        margin-bottom: 20px;
      }
      .br-guard-tips-label {
        font-size: 12.5px;
        font-weight: 600;
        color: #1c1b18;
        margin-bottom: 6px;
      }
      .br-guard-tips ul {
        margin: 0;
        padding-left: 18px;
        font-size: 13px;
        line-height: 1.6;
        color: #57534e;
      }
      .br-guard-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        align-items: center;
      }
      .br-guard-btn-primary {
        background: #1c1b18;
        color: #ffffff;
        border: 1px solid #1c1b18;
        padding: 9px 16px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
      }
      .br-guard-btn-primary:hover { background: #33312b; }
      .br-guard-btn-secondary {
        background: #ffffff;
        color: #1c1b18;
        border: 1px solid #d6d0c4;
        padding: 9px 14px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
      }
      .br-guard-btn-secondary:hover { background: #f5f2eb; }
      .br-guard-btn-ghost {
        background: transparent;
        color: #6b655c;
        border: none;
        padding: 9px 10px;
        font-size: 13px;
        cursor: pointer;
        text-decoration: underline;
      }
      .br-guard-followup.br-guard-active > :not(.br-guard-keep):not(.br-guard-followup-msg) {
        display: none !important;
      }
      .br-guard-followup-msg {
        display: none;
        margin-top: 12px;
        padding: 16px;
        border-radius: 10px;
        border: 1px dashed #d6d0c4;
        background: #faf9f6;
        color: #6b655c;
        font-size: 13.5px;
        line-height: 1.5;
      }
      .br-guard-followup.br-guard-active .br-guard-followup-msg { display: block; }
      .br-diag-hidden { display: none !important; }
      .br-diag-neutral { display: none; margin-top: 4px; }
      .br-diag-pill-idle {
        display: inline-block;
        font-size: 12px;
        font-weight: 500;
        padding: 4px 10px;
        border-radius: 999px;
        background: #f3efe6;
        color: #6b655c;
        border: 1px solid #e4ddd0;
      }
    `;
    document.head.appendChild(style);
  }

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

  function initGuard() {
    injectStyles();

    const textarea = document.getElementById("chat-input");
    const workspaceEl = document.querySelector("main.main-content");
    const briefCard = document.querySelector(".brief-card");
    const followupCard = document.querySelector(".followup-card");
    const diagChips = document.getElementById("diag-chips");
    const backBtn = document.getElementById("br-back-btn");

    if (!textarea || !workspaceEl || !briefCard) return;

    // 1. Right brief card guard setup
    briefCard.classList.add("br-guard-panel");
    const briefHeader = briefCard.querySelector(".card-header");
    if (briefHeader) briefHeader.classList.add("br-guard-keep");

    const noticeEl = document.createElement("div");
    noticeEl.className = "br-guard-notice";
    briefCard.appendChild(noticeEl);

    // 2. Follow-up card guard setup
    if (followupCard) {
      followupCard.classList.add("br-guard-followup");
      const followupHeader = followupCard.querySelector(".card-header");
      if (followupHeader) followupHeader.classList.add("br-guard-keep");

      const followupNoticeEl = document.createElement("div");
      followupNoticeEl.className = "br-guard-followup-msg";
      followupNoticeEl.textContent =
        "Follow-up questions will appear here once a valid client message is pasted above.";
      followupCard.appendChild(followupNoticeEl);
    }

    // 3. Diagnostics idle pill
    let diagNeutralEl = null;
    if (diagChips && diagChips.parentElement) {
      diagNeutralEl = document.createElement("div");
      diagNeutralEl.className = "br-diag-neutral";
      diagNeutralEl.innerHTML =
        '<span class="br-diag-pill-idle">Waiting for a valid client brief</span>';
      diagChips.parentElement.insertBefore(diagNeutralEl, diagChips.nextSibling);
    }

    // 4. Single Welcome Screen before <main>
    const isSharedLink =
      window.location.search.includes("brief=") ||
      window.location.hash.includes("brief=");
    let workspaceUnlocked = isSharedLink || textarea.value.trim().length > 0;
    let manualWelcome = false;

    const welcomeWrap = document.createElement("div");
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
          <button type="button" class="br-guard-btn-primary" data-br-welcome="paste">Paste Your Message</button>
          <button type="button" class="br-guard-btn-secondary" data-br-welcome="weak">See Short Example</button>
          <button type="button" class="br-guard-btn-secondary" data-br-welcome="strong">See Detailed Example</button>
        </div>
      </div>
    `;
    workspaceEl.parentElement.insertBefore(welcomeWrap, workspaceEl);

    let lastStateKey = "";

    // Browser History API helpers (takki browser ka Back button site ke andar hi rahe)
    function pushWorkspaceHistory() {
      try {
        const st = window.history.state;
        if (!st || !st.brApp || st.brView !== "workspace") {
          window.history.pushState({ brApp: true, brView: "workspace" }, "");
        }
      } catch (err) {
        // file:// ya restricted context mein gracefully ignore karein
      }
    }

    function initBrowserHistory() {
      try {
        if (workspaceUnlocked) {
          window.history.replaceState({ brApp: true, brView: "welcome" }, "");
          window.history.pushState({ brApp: true, brView: "workspace" }, "");
        } else {
          window.history.replaceState({ brApp: true, brView: "welcome" }, "");
        }
      } catch (err) {
        // ignore
      }
    }

    function closeAnyOpenOverlay() {
      const modalPairs = [
        ["how-it-works-modal", "close-how-modal-btn"],
        ["drafts-modal", "close-drafts-modal-btn"],
        ["share-modal", "close-share-modal-btn"],
      ];
      for (const [modalId, closeId] of modalPairs) {
        const modal = document.getElementById(modalId);
        if (modal && !modal.hidden) {
          const closeBtn = document.getElementById(closeId);
          if (closeBtn) closeBtn.click();
          else modal.hidden = true;
          return true;
        }
      }
      const historyDrawer = document.getElementById("history-drawer");
      if (historyDrawer && historyDrawer.getAttribute("aria-hidden") === "false") {
        const closeBtn = document.getElementById("history-close");
        if (closeBtn) closeBtn.click();
        return true;
      }
      return false;
    }

    function showWelcomeScreen(options) {
      const fromPopState = options && options.fromPopState;
      manualWelcome = true;
      workspaceUnlocked = false;
      lastStateKey = "welcome";
      workspaceEl.classList.add("br-welcome-hidden");
      welcomeWrap.style.display = "block";
      window.scrollTo({ top: 0, behavior: "smooth" });

      if (!fromPopState) {
        try {
          const st = window.history.state;
          if (st && st.brApp && st.brView === "workspace") {
            window.history.back();
          } else {
            window.history.replaceState({ brApp: true, brView: "welcome" }, "");
          }
        } catch (err) {
          // ignore
        }
      }
    }

    function unlockWorkspace(options) {
      const fromPopState = options && options.fromPopState;
      manualWelcome = false;
      workspaceUnlocked = true;
      workspaceEl.classList.remove("br-welcome-hidden");
      welcomeWrap.style.display = "none";

      if (!fromPopState) {
        pushWorkspaceHistory();
      }
    }

    // Browser ka top-left Back / Forward button handle karein
    window.addEventListener("popstate", function (event) {
      const st = event.state;

      // Agar Workspace mein koi modal ya History drawer khula tha, toh pehle use band karein
      if (workspaceUnlocked && closeAnyOpenOverlay()) {
        pushWorkspaceHistory();
        return;
      }

      if (st && st.brApp && st.brView === "workspace") {
        unlockWorkspace({ fromPopState: true });
        evaluate();
        return;
      }

      // Workspace se browser Back dabane par bahar jaane ke bajaye Welcome screen par aayein
      if (workspaceUnlocked || (st && st.brApp && st.brView === "welcome")) {
        showWelcomeScreen({ fromPopState: true });
      }
    });

    async function pasteFromClipboard() {
      let clipboardText = "";
      let clipboardBlocked = false;

      if (navigator.clipboard && typeof navigator.clipboard.readText === "function") {
        try {
          clipboardText = await navigator.clipboard.readText();
        } catch (err) {
          clipboardBlocked = true;
        }
      } else {
        clipboardBlocked = true;
      }

      unlockWorkspace();

      if (clipboardText && clipboardText.trim()) {
        textarea.value = clipboardText;
        textarea.scrollTop = 0;
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
        textarea.dispatchEvent(new Event("change", { bubbles: true }));
        textarea.focus();
        evaluate();
        requestAnimationFrame(evaluate);
        setTimeout(evaluate, 100);
        showToast("Message pasted from clipboard");
        return;
      }

      textarea.focus();
      evaluate();
      showToast(
        clipboardBlocked
          ? "Clipboard access blocked — press Ctrl + V to paste"
          : "Clipboard is empty — press Ctrl + V or type your message"
      );
    }

    function loadExampleBrief(preferredLabel) {
      unlockWorkspace();

      const sampleBtn = Array.from(
        document.querySelectorAll("#sample-buttons button")
      ).find((btn) => btn.textContent.trim().toLowerCase() === preferredLabel.toLowerCase());

      if (sampleBtn) {
        sampleBtn.click();
      } else {
        textarea.value = FALLBACK_EXAMPLE;
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
        textarea.dispatchEvent(new Event("change", { bubbles: true }));
      }

      evaluate();
      requestAnimationFrame(evaluate);
      setTimeout(evaluate, 100);
    }

    function clearInput() {
      unlockWorkspace();
      const clearBtn = document.getElementById("clear-btn");
      if (clearBtn) {
        clearBtn.click();
      } else {
        textarea.value = "";
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
      }
      textarea.focus();
      setTimeout(evaluate, 50);
    }

    if (backBtn) {
      backBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        showWelcomeScreen();
      });
    }

    welcomeWrap
      .querySelector('[data-br-welcome="paste"]')
      ?.addEventListener("click", pasteFromClipboard);
    welcomeWrap
      .querySelector('[data-br-welcome="weak"]')
      ?.addEventListener("click", () => loadExampleBrief("Weak Brief"));
    welcomeWrap
      .querySelector('[data-br-welcome="strong"]')
      ?.addEventListener("click", () => loadExampleBrief("Strong Brief"));

    function evaluate() {
      if (manualWelcome) {
        workspaceEl.classList.add("br-welcome-hidden");
        welcomeWrap.style.display = "block";
        lastStateKey = "welcome";
        return;
      }

      if (textarea.value.trim().length > 0 && !workspaceUnlocked) {
        unlockWorkspace();
      }

      if (!workspaceUnlocked) {
        workspaceEl.classList.add("br-welcome-hidden");
        welcomeWrap.style.display = "block";
        lastStateKey = "welcome";
        return;
      }

      workspaceEl.classList.remove("br-welcome-hidden");
      welcomeWrap.style.display = "none";

      const result = validateMessage(textarea.value);
      const stateKey = `ws:${result.valid ? "valid" : result.type}`;

      if (stateKey === lastStateKey) return;
      lastStateKey = stateKey;

      if (result.valid) {
        briefCard.classList.remove("br-guard-active");
        if (followupCard) followupCard.classList.remove("br-guard-active");
        if (diagChips) diagChips.classList.remove("br-diag-hidden");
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
          <button type="button" class="br-guard-btn-primary" data-br-action="paste">Paste Your Message</button>
          <button type="button" class="br-guard-btn-secondary" data-br-action="weak">See Short Example</button>
          <button type="button" class="br-guard-btn-secondary" data-br-action="strong">See Detailed Example</button>
          ${
            result.showClear
              ? '<button type="button" class="br-guard-btn-ghost" data-br-action="clear">Clear Input</button>'
              : ""
          }
        </div>
      `;

      noticeEl.querySelector('[data-br-action="paste"]')?.addEventListener("click", pasteFromClipboard);
      noticeEl.querySelector('[data-br-action="weak"]')?.addEventListener("click", () => {
        loadExampleBrief("Weak Brief");
      });
      noticeEl.querySelector('[data-br-action="strong"]')?.addEventListener("click", () => {
        loadExampleBrief("Strong Brief");
      });
      noticeEl.querySelector('[data-br-action="clear"]')?.addEventListener("click", clearInput);

      briefCard.classList.add("br-guard-active");
      if (followupCard) followupCard.classList.add("br-guard-active");
      if (diagChips) diagChips.classList.add("br-diag-hidden");
      if (diagNeutralEl) diagNeutralEl.style.display = "flex";
    }

    initBrowserHistory();
    textarea.addEventListener("input", evaluate);
    textarea.addEventListener("change", evaluate);
    document.addEventListener("click", () => setTimeout(evaluate, 80));

    evaluate();
    setTimeout(evaluate, 200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGuard);
  } else {
    initGuard();
  }
})();
