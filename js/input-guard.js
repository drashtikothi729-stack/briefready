/* BriefReady — Empty, Greeting & Random Input Guard */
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
        title: "Paste a client message to generate a brief",
        message:
          "Drop a raw WhatsApp chat, Upwork inquiry, or client email in the left box. BriefReady will extract confirmed details, flag missing scope, and draft follow-up questions.",
        showClear: false,
      };
    }

    const words = text.split(/\s+/).filter(Boolean);
    const lettersOnly = text.replace(/[^a-zA-Z]/g, "");
    const hasProjectSignal = PROJECT_SIGNAL_REGEX.test(text);

    // 1. Pure greeting or one-word test ("hello", "hi", "testing")
    if (GREETING_ONLY_REGEX.test(text)) {
      return {
        valid: false,
        type: "greeting",
        badge: "No Project Details Found",
        title: "This looks like a greeting, not a project brief",
        message:
          "We didn't find any project goals, deliverables, timeline, or budget in this text. Paste the actual client requirement message—or try a sample brief below.",
        showClear: true,
      };
    }

    // 2. Symbols/numbers only, repeated characters ("aaaaaa"), or keyboard smash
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

    // 3. Short casual text with zero project/freelance context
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
    const textarea =
      document.querySelector(".input-card textarea") ||
      document.querySelector("#chat-input") ||
      document.querySelector("textarea:not(.followup-textarea)");

    if (!textarea) return;

    // Locate the Actionable Project Brief panel safely
    const briefHeading = Array.from(
      document.querySelectorAll("h1, h2, h3, h4, .card-title, .panel-title, .section-title")
    ).find((el) => el.textContent.trim().toLowerCase().includes("actionable project brief"));

    if (!briefHeading) return;

    let briefPanel = briefHeading.parentElement;
    let briefKeepEl = briefHeading;
    if (briefPanel && briefPanel.children.length <= 2 && briefPanel.parentElement) {
      briefKeepEl = briefPanel;
      briefPanel = briefPanel.parentElement;
    }

    briefPanel.classList.add("br-guard-panel");
    briefKeepEl.classList.add("br-guard-keep");

    // Create helpful notice container inside the right brief panel
    const noticeEl = document.createElement("div");
    noticeEl.className = "br-guard-notice";
    briefPanel.appendChild(noticeEl);

    // Locate Client Follow-up Questions card safely
    const followupCard = document.querySelector(".followup-card");
    let followupNoticeEl = null;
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
      followupNoticeEl = document.createElement("div");
      followupNoticeEl.className = "br-guard-followup-msg";
      followupNoticeEl.textContent =
        "Follow-up questions will appear here once a valid client message is pasted above.";
      followupCard.appendChild(followupNoticeEl);
    }

    // Locate Input Diagnostics pills under the textarea (optional)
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

       function selectAllBriefText() {
      if (!textarea.value) return;
      textarea.focus();
      textarea.select();
      if (typeof textarea.setSelectionRange === "function") {
        textarea.setSelectionRange(0, textarea.value.length);
      }
    }

    function loadExampleBrief(preferredLabel) {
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

      // Pehle workspace visible karein, phir poora text blue select karein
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
      textarea.value = "";
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      textarea.dispatchEvent(new Event("change", { bubbles: true }));
      textarea.focus();
      setTimeout(evaluate, 50);
    }

    let lastStateKey = "";

    function evaluate() {
      const result = validateMessage(textarea.value);
      const stateKey = result.valid ? "valid" : result.type;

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
          <button type="button" class="br-guard-btn-primary" data-br-action="weak">Try Example Brief</button>
          <button type="button" class="br-guard-btn-secondary" data-br-action="strong">Try Detailed Brief</button>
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

    // Initial check on page load
    evaluate();
    setTimeout(evaluate, 200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGuard);
  } else {
    initGuard();
  }
})();
