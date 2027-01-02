/* BriefReady — Hidden Dependency Detector (100% Local Rule Engine) */
(function () {
  if (window.__brHiddenDepsInit) return;
  window.__brHiddenDepsInit = true;

  const DEPENDENCY_RULES = [
    {
      id: "order_tracking",
      feature: "Order tracking",
      patterns: [
        /\b(track\s+(their|my|the|customer)?\s*orders?|order\s*tracking|shipment\s*tracking|live\s*delivery\s*tracking|track\s+deliver(y|ies)|tracking\s+status)\b/i,
      ],
      dependencies: [
        { name: "Order database", reason: "Store order IDs, items, and customer details" },
        { name: "Status management", reason: "Update and track order progress stages" },
        { name: "Tracking interface", reason: "Customer-facing page to view status updates" },
        { name: "Delivery API", reason: "Needed if real-time courier tracking is required" },
      ],
      question:
        "Do you need basic order-status tracking (e.g., Placed / Packed / Shipped) or real-time courier API tracking?",
    },
    {
      id: "user_auth",
      feature: "User login & accounts",
      patterns: [
        /\b(user\s*login|login\s*system|sign[\s-]*up|authentication|user\s*accounts?|customer\s*accounts?|otp\s*login|member\s*portal|role\s*permissions?)\b/i,
      ],
      dependencies: [
        { name: "Authentication backend", reason: "Handle secure sign-up, sessions, or OTP verification" },
        { name: "User database & roles", reason: "Store user profiles and control access levels" },
        { name: "Password / account recovery", reason: "Email or SMS reset flow for locked-out users" },
        { name: "Security & rate limiting", reason: "Protect accounts against brute-force and spam" },
      ],
      question:
        "Should users log in with email/password, phone OTP, or Google sign-in—and do you need separate user roles (e.g., admin vs. customer)?",
    },
    {
      id: "online_payments",
      feature: "Online payments & checkout",
      patterns: [
        /\b(payment\s*(gateway|integration|processing)|razorpay|stripe|paypal|upi\s*checkout|online\s*payments?|checkout|subscriptions?|gst\s*invoice)\b/i,
      ],
      dependencies: [
        { name: "Payment gateway API", reason: "Connect Razorpay, Stripe, or UPI with webhook verification" },
        { name: "Transaction ledger", reason: "Store payment status, receipts, and failed attempts" },
        { name: "Refund & retry handling", reason: "Manage cancellations, partial refunds, and timeouts" },
        { name: "Tax / GST invoicing", reason: "Auto-generate compliant bills if required for accounting" },
      ],
      question:
        "Which payment gateway do you prefer (e.g., Razorpay or Stripe), and do you need automated GST invoices and refund handling?",
    },
    {
      id: "whatsapp_ordering",
      feature: "WhatsApp ordering / automated alerts",
      patterns: [
        /\b(whatsapp\s*(ordering|api|alerts?|automation|bot|notifications?)|sms\s*alerts?|automated\s*(notifications?|reminders?))\b/i,
      ],
      dependencies: [
        { name: "Messaging API provider", reason: "Official WhatsApp Business API or SMS gateway account" },
        { name: "Approved templates", reason: "Meta/carrier approval required for automated notifications" },
        { name: "Per-message usage budget", reason: "Third-party conversation or SMS fees billed monthly" },
        { name: "Fallback communication", reason: "Manual link or email backup if delivery fails" },
      ],
      question:
        "Do you want a simple free 'Click-to-WhatsApp' chat link or automated WhatsApp Business API notifications (which carry per-message API fees)?",
    },
    {
      id: "admin_dashboard",
      feature: "Admin dashboard & management",
      patterns: [
        /\b(admin\s*(dashboard|panel|portal)|inventory\s*(dashboard|management|system)|erp|crm|dealer\s*portal|backend\s*portal|staff\s*panel)\b/i,
      ],
      dependencies: [
        { name: "Database & CRUD APIs", reason: "Structured storage for records, stock, or catalog edits" },
        { name: "Role-based access control", reason: "Restrict sensitive actions to authorized staff only" },
        { name: "Search, filters & exports", reason: "Let staff find records and export CSV/Excel reports" },
        { name: "Hosting & backups", reason: "Managed server/database hosting with scheduled backups" },
      ],
      question:
        "Which exact actions should your team perform inside the admin panel, and how many staff roles need access?",
    },
    {
      id: "booking_system",
      feature: "Booking & appointment scheduling",
      patterns: [
        /\b(booking\s*(system|engine|flow)|appointment\s*(booking|scheduling)|slot\s*booking|table\s*reservation|calendar\s*integration)\b/i,
      ],
      dependencies: [
        { name: "Availability & slot rules", reason: "Configure working hours, holidays, and buffer times" },
        { name: "Conflict prevention", reason: "Prevent double-bookings across timezones in real time" },
        { name: "Reminders & rescheduling", reason: "Automated confirmation and cancellation links" },
        { name: "Calendar sync", reason: "Optional two-way sync with Google or Outlook Calendar" },
      ],
      question:
        "Can we embed a ready tool like Calendly/Cal.com for Phase 1, or do you need a custom booking engine with upfront payment?",
    },
    {
      id: "ecommerce_store",
      feature: "E-commerce catalog & cart",
      patterns: [
        /\b(e[\s-]*commerce|online\s*store|shopping\s*cart|add\s*to\s*cart|product\s*catalog|shopify|woocommerce)\b/i,
      ],
      dependencies: [
        { name: "Product & variant schema", reason: "Manage sizes, pricing, discounts, and stock counts" },
        { name: "Persistent cart state", reason: "Keep cart items, coupons, and shipping totals synced" },
        { name: "Shipping & pincode rules", reason: "Calculate delivery rates or integrate Shiprocket/courier APIs" },
        { name: "Order confirmation alerts", reason: "Send automated receipts to both customer and store owner" },
      ],
      question:
        "Roughly how many products and variants will launch initially, and do you prefer Shopify/WooCommerce or a custom storefront?",
    },
    {
      id: "ai_chatbot",
      feature: "AI chatbot / smart assistant",
      patterns: [
        /\b(ai\s*chatbot|chatbot|ai\s*assistant|ai\s*recommendation|smart\s*bot)\b/i,
      ],
      dependencies: [
        { name: "AI / LLM API integration", reason: "External API keys, rate limits, and recurring token fees" },
        { name: "Knowledge base setup", reason: "Structured FAQs/docs so answers stay accurate" },
        { name: "Human handoff fallback", reason: "Route complex or sensitive queries to live support" },
        { name: "Usage & privacy controls", reason: "Guardrails, chat logging, and data-handling notice" },
      ],
      question:
        "Do you need a simple rule-based FAQ widget or an LLM-powered AI chatbot—and who will cover the ongoing API token costs?",
    },
    {
      id: "multilanguage",
      feature: "Multi-language support",
      patterns: [
        /\b(multi[\s-]*language|multilingual|hindi\s*version|regional\s*language|translation|localization)\b/i,
      ],
      dependencies: [
        { name: "Translated copy supply", reason: "Verified text for every page, button, and error message" },
        { name: "i18n routing & switcher", reason: "Language toggle and localized URL/content loading" },
        { name: "Layout & script QA", reason: "Ensure longer phrases and regional fonts don't break UI" },
      ],
      question:
        "Which languages are needed at launch, and will your team supply the translated copy or should translation be scoped separately?",
    },
    {
      id: "mobile_app",
      feature: "Mobile app (iOS / Android)",
      patterns: [
        /\b(mobile\s*app|android\s*app|ios\s*app|play\s*store|app\s*store)\b/i,
      ],
      dependencies: [
        { name: "Store developer accounts", reason: "Paid Apple Developer & Google Play registration required" },
        { name: "Backend API & push setup", reason: "Shared cloud API and push notification service" },
        { name: "Store review & compliance", reason: "App review cycles, privacy policies, and signing keys" },
      ],
      question:
        "Do you need native Play Store / App Store apps right away, or would a mobile-first web app (PWA) work for Phase 1?",
    },
  ];

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function injectStyles() {
    if (document.getElementById("br-hidden-deps-styles")) return;
    const style = document.createElement("style");
    style.id = "br-hidden-deps-styles";
    style.textContent = `
      .br-hd-card {
        margin-top: 14px;
        border: 1px solid #e3d9c6;
        border-radius: 12px;
        background: #fcfaf5;
        padding: 16px;
      }
      .br-hd-card[hidden] {
        display: none !important;
      }
      .br-hd-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 8px;
      }
      .br-hd-title {
        margin: 0;
        font-size: 14.5px;
        font-weight: 700;
        color: #1c1b18;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .br-hd-verify-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11.5px;
        font-weight: 600;
        padding: 4px 9px;
        border-radius: 999px;
        background: #fef3c7;
        color: #92400e;
        border: 1px solid #f5d07a;
        white-space: nowrap;
      }
      .br-hd-sub {
        margin: 0 0 12px;
        font-size: 12.5px;
        line-height: 1.45;
        color: #6b655c;
      }
      .br-hd-group {
        background: #ffffff;
        border: 1px solid #e7e2d8;
        border-radius: 10px;
        padding: 12px 14px;
        margin-bottom: 10px;
      }
      .br-hd-group:last-child {
        margin-bottom: 0;
      }
      .br-hd-feature-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 10px;
      }
      .br-hd-feature-label {
        font-size: 13px;
        color: #57534e;
      }
      .br-hd-feature-label strong {
        color: #1c1b18;
        font-weight: 700;
      }
      .br-hd-count-pill {
        font-size: 11px;
        font-weight: 600;
        padding: 2px 8px;
        border-radius: 999px;
        background: #f3efe6;
        color: #5c5548;
      }
      .br-hd-table-wrap {
        width: 100%;
        overflow-x: auto;
        border: 1px solid #eeeae1;
        border-radius: 8px;
      }
      .br-hd-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12.5px;
        text-align: left;
      }
      .br-hd-table th {
        background: #faf9f6;
        color: #5c5548;
        font-size: 11.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        padding: 7px 10px;
        border-bottom: 1px solid #eeeae1;
      }
      .br-hd-table td {
        padding: 8px 10px;
        border-bottom: 1px solid #f2eee6;
        color: #292524;
        vertical-align: top;
        line-height: 1.4;
      }
      .br-hd-table tr:last-child td {
        border-bottom: none;
      }
      .br-hd-dep-name {
        font-weight: 600;
        color: #1c1b18;
        white-space: nowrap;
      }
      .br-hd-question-box {
        margin-top: 10px;
        padding: 10px 12px;
        border-radius: 8px;
        background: #faf9f6;
        border: 1px dashed #d6d0c4;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      .br-hd-question-text {
        flex: 1 1 220px;
        font-size: 12.5px;
        line-height: 1.45;
        color: #1c1b18;
      }
      .br-hd-question-text span {
        display: block;
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: #78716c;
        margin-bottom: 2px;
      }
      .br-hd-add-btn {
        background: #ffffff;
        color: #1c1b18;
        border: 1px solid #d6d0c4;
        border-radius: 7px;
        padding: 6px 10px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: background 0.15s ease, border-color 0.15s ease;
      }
      .br-hd-add-btn:hover {
        background: #f5f2eb;
        border-color: #b8b0a2;
      }
      .br-hd-add-btn.is-added {
        background: #e6f6ec;
        color: #1f6b45;
        border-color: #b7dcc8;
        cursor: default;
      }
    `;
    document.head.appendChild(style);
  }

  function showToast(msg) {
    const toast = document.getElementById("toast");
    if (toast) {
      toast.textContent = msg;
      toast.classList.add("show", "is-visible");
      clearTimeout(toast.__brTimer);
      toast.__brTimer = setTimeout(() => {
        toast.classList.remove("show", "is-visible");
      }, 2400);
    }
  }

  function detectHiddenDependencies(rawText) {
    const text = (rawText || "").trim();
    if (!text) return [];
    const matches = [];
    for (const rule of DEPENDENCY_RULES) {
      if (rule.patterns.some((rx) => rx.test(text))) {
        matches.push(rule);
      }
    }
    return matches;
  }

  function appendQuestionToFollowup(question) {
    const followupEl = document.getElementById("followup-output");
    if (!followupEl) return false;

    const current = followupEl.value.trim();
    if (current.toLowerCase().includes(question.toLowerCase().slice(0, 32))) {
      showToast("Question is already in your follow-up message.");
      return true;
    }

    // Existing numbered list ka next number find karein
    const nums = Array.from(current.matchAll(/(?:^|\n)\s*(\d+)\.\s+/g)).map((m) =>
      parseInt(m[1], 10)
    );
    const nextNum = nums.length ? Math.max(...nums) + 1 : 1;

    const formattedLine = `${nextNum}. ${question}`;
    followupEl.value = current
      ? `${current}\n${formattedLine}`
      : `Hi! To clarify a few technical details before locking scope:\n\n${formattedLine}`;

    followupEl.dispatchEvent(new Event("input", { bubbles: true }));
    const copyBtn = document.getElementById("copy-followup-btn");
    if (copyBtn) copyBtn.disabled = false;

    showToast("Clarifying question added to Follow-up box!");
    return true;
  }

  function initHiddenDependencyDetector() {
    injectStyles();

    const chatInput = document.getElementById("chat-input");
    const briefCard = document.querySelector(".brief-card");
    const briefSections = document.getElementById("brief-sections");
    const checklistWrap = document.getElementById("checklist-wrap");

    if (!chatInput || !briefCard || !briefSections) return;

    // Dedicated card directly after #brief-sections (never mixed into Confirmed counts)
    const card = document.createElement("section");
    card.className = "br-hd-card";
    card.id = "br-hidden-deps-card";
    card.setAttribute("aria-label", "Hidden Dependencies Identified");
    card.hidden = true;

    if (checklistWrap && checklistWrap.parentElement === briefCard) {
      briefCard.insertBefore(card, checklistWrap);
    } else {
      briefSections.insertAdjacentElement("afterend", card);
    }

    let lastRenderKey = "";

    function render() {
      const rawText = chatInput.value.trim();
      const guardActive = briefCard.classList.contains("br-guard-active");

      if (!rawText || guardActive) {
        card.hidden = true;
        lastRenderKey = "";
        return;
      }

      const detected = detectHiddenDependencies(rawText);
      const key = detected.map((d) => d.id).join(",");

      if (detected.length === 0) {
        card.hidden = true;
        lastRenderKey = "";
        return;
      }

      if (key === lastRenderKey && !card.hidden) return;
      lastRenderKey = key;

      const followupVal = (
        document.getElementById("followup-output")?.value || ""
      ).toLowerCase();

      const groupsHtml = detected
        .map((item) => {
          const rowsHtml = item.dependencies
            .map(
              (dep) => `
              <tr>
                <td class="br-hd-dep-name">${escapeHtml(dep.name)}</td>
                <td>${escapeHtml(dep.reason)}</td>
              </tr>
            `
            )
            .join("");

          const alreadyAdded = followupVal.includes(
            item.question.toLowerCase().slice(0, 32)
          );

          return `
            <div class="br-hd-group">
              <div class="br-hd-feature-row">
                <div class="br-hd-feature-label">
                  Requested feature: <strong>${escapeHtml(item.feature)}</strong>
                </div>
                <span class="br-hd-count-pill">${item.dependencies.length} potential dependencies</span>
              </div>

              <div class="br-hd-table-wrap">
                <table class="br-hd-table">
                  <thead>
                    <tr>
                      <th>Dependency</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                </table>
              </div>

              <div class="br-hd-question-box">
                <div class="br-hd-question-text">
                  <span>Clarifying Question</span>
                  "${escapeHtml(item.question)}"
                </div>
                <button
                  type="button"
                  class="br-hd-add-btn${alreadyAdded ? " is-added" : ""}"
                  data-hd-question="${escapeHtml(item.question)}"
                  ${alreadyAdded ? "disabled" : ""}
                >${alreadyAdded ? "✓ Added" : "+ Add to Follow-up"}</button>
              </div>
            </div>
          `;
        })
        .join("");

      card.innerHTML = `
        <div class="br-hd-header">
          <h3 class="br-hd-title">🧩 Hidden Dependencies Identified</h3>
          <span class="br-hd-verify-badge">AI Suggested: Needs Verification</span>
        </div>
        <p class="br-hd-sub">
          Potential technical capabilities implied by the client's request. Kept separate from confirmed requirements until verified with the client.
        </p>
        ${groupsHtml}
      `;

      card.querySelectorAll(".br-hd-add-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const q = btn.getAttribute("data-hd-question");
          if (!q) return;
          if (appendQuestionToFollowup(q)) {
            btn.textContent = "✓ Added";
            btn.classList.add("is-added");
            btn.disabled = true;
          }
        });
      });

      card.hidden = false;
    }

    let rafId = null;
    function scheduleRender(delayMs) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(render);
      if (delayMs) setTimeout(render, delayMs);
    }

    chatInput.addEventListener("input", () => scheduleRender(120));
    chatInput.addEventListener("change", () => scheduleRender(120));

    const observer = new MutationObserver(() => scheduleRender(60));
    observer.observe(briefCard, { attributes: true, attributeFilter: ["class"] });
    observer.observe(briefSections, { childList: true });

    scheduleRender(120);
    setTimeout(render, 350);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initHiddenDependencyDetector);
  } else {
    initHiddenDependencyDetector();
  }
})();
