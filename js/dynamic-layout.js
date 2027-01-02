/* BriefReady — Dynamic Left-Column Space Balancer */
(function () {
  if (window.__brDynamicLayoutInit) return;
  window.__brDynamicLayoutInit = true;

  const MIN_INPUT = 125;
  const MAX_INPUT = 460;
  const MIN_FOLLOW = 115;
  const MAX_FOLLOW = 440;
  const EQUAL_TOLERANCE_PX = 36;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function injectStyles() {
    if (document.getElementById("br-dynamic-layout-styles")) return;
    const style = document.createElement("style");
    style.id = "br-dynamic-layout-styles";
    style.textContent = `
      .editor-shell.br-dyn-shell {
        height: var(--br-input-h, 210px) !important;
        min-height: ${MIN_INPUT}px !important;
        max-height: ${MAX_INPUT}px !important;
        transition: height 0.18s ease;
      }
      #chat-input.br-dyn-ta {
        height: 100% !important;
        min-height: 100% !important;
        max-height: 100% !important;
        overflow-y: auto !important;
        resize: none !important;
      }
      #highlight-backdrop.br-dyn-backdrop {
        height: 100% !important;
        min-height: 100% !important;
        max-height: 100% !important;
      }
      #followup-output.br-dyn-ta {
        height: var(--br-followup-h, 180px) !important;
        min-height: ${MIN_FOLLOW}px !important;
        max-height: ${MAX_FOLLOW}px !important;
        overflow-y: auto !important;
        resize: none !important;
        transition: height 0.18s ease;
      }
    `;
    document.head.appendChild(style);
  }

  let mirrorEl = null;

  function getMirror() {
    if (mirrorEl && document.body.contains(mirrorEl)) return mirrorEl;
    mirrorEl = document.createElement("div");
    mirrorEl.id = "br-height-mirror";
    mirrorEl.setAttribute("aria-hidden", "true");
    Object.assign(mirrorEl.style, {
      position: "fixed",
      top: "-9999px",
      left: "-9999px",
      visibility: "hidden",
      pointerEvents: "none",
      zIndex: "-1",
      whiteSpace: "pre-wrap",
      wordWrap: "break-word",
      overflowWrap: "break-word",
      boxSizing: "border-box",
      overflow: "hidden",
      height: "auto",
    });
    document.body.appendChild(mirrorEl);
    return mirrorEl;
  }

  function measureTextareaHeight(textarea, fallbackMin) {
    if (!textarea || textarea.offsetParent === null) return null;
    if (!textarea.value || !textarea.value.trim()) return fallbackMin;

    const cs = window.getComputedStyle(textarea);
    const mirror = getMirror();

    const borderLeft = parseFloat(cs.borderLeftWidth) || 0;
    const borderRight = parseFloat(cs.borderRightWidth) || 0;
    const contentWidth = textarea.clientWidth + borderLeft + borderRight;

    if (contentWidth <= 0) return fallbackMin;

    mirror.style.width = contentWidth + "px";
    mirror.style.fontFamily = cs.fontFamily;
    mirror.style.fontSize = cs.fontSize;
    mirror.style.fontWeight = cs.fontWeight;
    mirror.style.fontStyle = cs.fontStyle;
    mirror.style.lineHeight = cs.lineHeight;
    mirror.style.letterSpacing = cs.letterSpacing;
    mirror.style.textTransform = cs.textTransform;
    mirror.style.textIndent = cs.textIndent;
    mirror.style.paddingTop = cs.paddingTop;
    mirror.style.paddingRight = cs.paddingRight;
    mirror.style.paddingBottom = cs.paddingBottom;
    mirror.style.paddingLeft = cs.paddingLeft;
    mirror.style.borderTopWidth = cs.borderTopWidth;
    mirror.style.borderRightWidth = cs.borderRightWidth;
    mirror.style.borderBottomWidth = cs.borderBottomWidth;
    mirror.style.borderLeftWidth = cs.borderLeftWidth;
    mirror.style.borderStyle = "solid";

    mirror.textContent = textarea.value + "\n";
    return Math.ceil(mirror.scrollHeight) + 6;
  }

  function computeBalancedHeights(rawInputH, rawFollowH, isMobile, totalBudget) {
    if (isMobile) {
      return {
        inputH: clamp(rawInputH, MIN_INPUT, 340),
        followH: clamp(rawFollowH, MIN_FOLLOW, 300),
      };
    }

    const needIn = clamp(rawInputH, MIN_INPUT, MAX_INPUT);
    const needFo = clamp(rawFollowH, MIN_FOLLOW, MAX_FOLLOW);

    // Case 1: Dono boxes budget ke andar aaram se fit ho rahe hain
    if (needIn + needFo <= totalBudget) {
      if (Math.abs(needIn - needFo) <= EQUAL_TOLERANCE_PX) {
        const equalH = Math.max(needIn, needFo);
        return { inputH: equalH, followH: equalH };
      }
      return { inputH: needIn, followH: needFo };
    }

    // Case 2: Follow-up chhota hai aur Input bada hai -> Follow-up ko exact space, baaki Input ko
    if (needFo <= totalBudget * 0.4 && needIn > needFo) {
      const followH = needFo;
      const inputH = clamp(totalBudget - followH, MIN_INPUT, MAX_INPUT);
      return { inputH, followH };
    }

    // Case 3: Input chhota hai aur Follow-up bada hai -> Input ko exact space, baaki Follow-up ko
    if (needIn <= totalBudget * 0.4 && needFo > needIn) {
      const inputH = needIn;
      const followH = clamp(totalBudget - inputH, MIN_FOLLOW, MAX_FOLLOW);
      return { inputH, followH };
    }

    // Case 4: Dono bade hain aur lagbhag barabar hain -> 50-50 equal split
    const ratio = needIn / needFo;
    if (ratio >= 0.85 && ratio <= 1.15) {
      const half = Math.round(totalBudget / 2);
      return {
        inputH: clamp(half, MIN_INPUT, MAX_INPUT),
        followH: clamp(totalBudget - half, MIN_FOLLOW, MAX_FOLLOW),
      };
    }

    // Case 5: Dono medium-to-large hain par ek noticeably bada hai -> proportional split
    const shareIn = needIn / (needIn + needFo);
    const inputH = clamp(Math.round(totalBudget * shareIn), MIN_INPUT, MAX_INPUT);
    const followH = clamp(totalBudget - inputH, MIN_FOLLOW, MAX_FOLLOW);
    return { inputH, followH };
  }

  function initDynamicLayout() {
    injectStyles();

    const chatInput = document.getElementById("chat-input");
    const editorShell = chatInput ? chatInput.closest(".editor-shell") : null;
    const backdrop = document.getElementById("highlight-backdrop");
    const followupOutput = document.getElementById("followup-output");
    const followupCard = document.querySelector(".followup-card");
    const briefCard = document.querySelector(".brief-card");
    const briefSections = document.getElementById("brief-sections");

    if (!chatInput || !editorShell || !followupOutput) return;

    editorShell.classList.add("br-dyn-shell");
    chatInput.classList.add("br-dyn-ta");
    if (backdrop) backdrop.classList.add("br-dyn-backdrop");
    followupOutput.classList.add("br-dyn-ta");

    let lastInputH = 0;
    let lastFollowH = 0;
    let rafId = null;

    function syncBackdropScroll() {
      if (!backdrop) return;
      backdrop.scrollTop = chatInput.scrollTop;
      backdrop.scrollLeft = chatInput.scrollLeft;
    }

    function applyHeights() {
      if (chatInput.offsetParent === null) return;

      const isMobile = window.innerWidth <= 900;
      const rawIn = measureTextareaHeight(chatInput, MIN_INPUT);
      if (rawIn === null) return;

      // Agar Input Guard active hai (empty/hello), toh input ko clean default height do
      const guardHidden =
        followupCard && followupCard.classList.contains("br-guard-active");

      if (guardHidden || followupOutput.offsetParent === null) {
        const cleanIn = clamp(rawIn, 180, 320);
        if (Math.abs(cleanIn - lastInputH) > 2) {
          editorShell.style.setProperty("--br-input-h", cleanIn + "px");
          lastInputH = cleanIn;
          syncBackdropScroll();
        }
        return;
      }

      const rawFo = measureTextareaHeight(followupOutput, MIN_FOLLOW);
      if (rawFo === null) return;

      // Desktop par right-side Brief Card aur viewport ke hisaab se smart vertical budget
      const viewportBudget = Math.round(window.innerHeight * 0.62);
      const briefRefBudget =
        briefCard && briefCard.offsetHeight > 0
          ? Math.round(briefCard.offsetHeight - 280)
          : viewportBudget;
      const totalBudget = clamp(
        Math.max(viewportBudget, briefRefBudget),
        460,
        620
      );

      const { inputH, followH } = computeBalancedHeights(
        rawIn,
        rawFo,
        isMobile,
        totalBudget
      );

      if (Math.abs(inputH - lastInputH) > 2) {
        editorShell.style.setProperty("--br-input-h", inputH + "px");
        lastInputH = inputH;
      }
      if (Math.abs(followH - lastFollowH) > 2) {
        followupOutput.style.setProperty("--br-followup-h", followH + "px");
        lastFollowH = followH;
      }

      syncBackdropScroll();
    }

    function scheduleRebalance(extraDelay) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(applyHeights);
      if (extraDelay) {
        setTimeout(applyHeights, extraDelay);
      }
    }

    chatInput.addEventListener("input", () => scheduleRebalance(180));
    chatInput.addEventListener("change", () => scheduleRebalance(180));
    chatInput.addEventListener("scroll", syncBackdropScroll);
    followupOutput.addEventListener("input", () => scheduleRebalance(0));
    editorShell.addEventListener("transitionend", syncBackdropScroll);

    window.addEventListener("resize", () => scheduleRebalance(80));
    document.addEventListener("click", () => scheduleRebalance(120));

    // Jab bhi analysis complete hokar brief ya follow-up questions update hon, turant rebalance karo
    if (briefSections) {
      const observer = new MutationObserver(() => scheduleRebalance(60));
      observer.observe(briefSections, { childList: true, subtree: true });
    }

    scheduleRebalance(120);
    setTimeout(applyHeights, 350);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDynamicLayout);
  } else {
    initDynamicLayout();
  }
})();
