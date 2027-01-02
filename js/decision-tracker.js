/* BriefReady — Client Decision Tracker (100% Local, Multi-Message & History Aware) */
(function () {
  if (window.__brDecisionTrackerInit) return;
  window.__brDecisionTrackerInit = true;

  const STORAGE_KEY = "briefready_decision_updates_v1";

  const DEMO_MESSAGES = [
    "Let's use Shopify for the store. Target launch date is March. Payment gateway is undecided right now.",
    "Actually, I think we should build a custom website instead. Let's finalize Razorpay for payments. Maybe we should push the launch date to April?",
  ];

  const UNCERTAIN_RX =
    /\b(maybe|might|perhaps|not\s+sure|unsure|possibly|could\s+we|what\s+if|wondering|undecided|tbd|let'?s\s+see|better\?|would\s+be\s+better|thinking\s+about|or\s+should)\b|\?/i;

  const PIVOT_RX =
    /\b(actually|instead|switch|change|changed|move|moved|push|pushed|postpone|delay|rather|update|now\s+we\s+want|prefer|back\s+to)\b/i;

  const DECISION_CATEGORIES = [
    {
      id: "platform",
      label: "Platform",
      extract: function (clause) {
        const options = [
          [/\bshopify\b/i, "Shopify"],
          [/\bwoocommerce\b/i, "WooCommerce"],
          [/\bwordpress\b/i, "WordPress"],
          [/\bwebflow\b/i, "Webflow"],
          [/\bwix\b/i, "Wix"],
          [/\bsquarespace\b/i, "Squarespace"],
          [
            /\b(custom\s*(website|site|web\s*app|store|build|coded|solution)|build\s+something\s+custom|from\s+scratch)\b/i,
            "Custom website",
          ],
          [/\b(next\.?js|react\s+app|mern\s+stack)\b/i, "Custom React / Next.js"],
          [/\b(native\s+app|android\s+and\s+ios\s+app|mobile\s+app)\b/i, "Mobile app"],
          [/\b(pwa|progressive\s+web\s+app)\b/i, "Web app (PWA)"],
        ];
        const hits = [];
        for (const [rx, val] of options) {
          const m = clause.match(rx);
          if (m) hits.push({ index: m.index, value: val });
        }
        hits.sort((a, b) => a.index - b.index);
        return hits.map((h) => h.value);
      },
    },
    {
      id: "payment",
      label: "Payment gateway",
      extract: function (clause) {
        const options = [
          [/\brazorpay\b/i, "Razorpay"],
          [/\bstripe\b/i, "Stripe"],
          [/\bpaypal\b/i, "PayPal"],
          [/\bcashfree\b/i, "Cashfree"],
          [/\bphonepe\b/i, "PhonePe"],
          [/\bpaytm\b/i, "Paytm"],
          [/\bupi\s*(checkout|payments?|qr)?\b/i, "UPI"],
          [/\b(cash\s+on\s+delivery|\bcod\b)\b/i, "Cash on Delivery"],
          [
            /\bpayment\s*(gateway|method|provider)?\b.*\b(undecided|tbd|not\s+sure|later)\b/i,
            "Undecided",
          ],
        ];
        const hits = [];
        for (const [rx, val] of options) {
          const m = clause.match(rx);
          if (m) hits.push({ index: m.index, value: val });
        }
        hits.sort((a, b) => a.index - b.index);
        return hits.map((h) => h.value);
      },
    },
    {
      id: "launch",
      label: "Launch date",
      extract: function (clause) {
        const hits = [];

        // Full & safe month names (handle 'May' carefully so modal verb 'may' is ignored)
        const monthRx =
          /\b(January|February|March|April|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)(?:\s+(\d{1,2})(?:st|nd|rd|th)?)?\b/gi;
        let m;
        while ((m = monthRx.exec(clause)) !== null) {
          const monthMap = {
            jan: "January", feb: "February", mar: "March", apr: "April",
            jun: "June", jul: "July", aug: "August", sep: "September",
            sept: "September", oct: "October", nov: "November", dec: "December",
          };
          const rawM = m[1];
          const normalized =
            monthMap[rawM.toLowerCase()] ||
            rawM.charAt(0).toUpperCase() + rawM.slice(1).toLowerCase();
          const label = m[2] ? `${normalized} ${m[2]}` : normalized;
          hits.push({ index: m.index, value: label });
        }

        // Strict 'May' match only in date context
        const mayRx =
          /\b(?:in|by|for|before|after|until|to|launch(?:ing)?\s+(?:in|by)|target\s+is)\s+(May)(?:\s+(\d{1,2}))?\b|\b(May)\s+(\d{1,2}|20\d{2})\b/gi;
        while ((m = mayRx.exec(clause)) !== null) {
          const day = m[2] || m[4] || "";
          hits.push({ index: m.index, value: day ? `May ${day}` : "May" });
        }

        // Relative durations if mentioned alongside launch/delivery context
        if (/\b(launch|deliver|delivery|deadline|timeline|go\s+live|live|complete|ready)\b/i.test(clause)) {
          const durRx = /\b(\d{1,2}\s*(?:days?|weeks?|months?)|Q[1-4]|end\s+of\s+(?:this\s+)?month|next\s+month)\b/gi;
          while ((m = durRx.exec(clause)) !== null) {
            const val = m[1].charAt(0).toUpperCase() + m[1].slice(1);
            hits.push({ index: m.index, value: val });
          }
          if (hits.length === 0 && /\b(asap|urgent|tbd)\b/i.test(clause)) {
            hits.push({ index: clause.length, value: "ASAP (Unconfirmed)" });
          }
        }

        hits.sort((a, b) => a.index - b.index);
        return hits.map((h) => h.value);
      },
    },
    {
      id: "budget",
      label: "Budget",
      extract: function (clause) {
        const hits = [];
        const moneyRx =
          /(?:₹|rs\.?|\$|usd|inr)\s*[\d,]+(?:\.\d+)?(?:\s*(?:k|lakh|lakhs|cr))?|\b\d{1,3}\s?k\b/gi;
        let m;
        while ((m = moneyRx.exec(clause)) !== null) {
          hits.push({ index: m.index, value: m[0].trim() });
        }
        if (hits.length === 0 && /\b(fixed\s+price|monthly\s+retainer|hourly\s+rate|milestone[\s-]*based)\b/i.test(clause)) {
          const mm = clause.match(/\b(fixed\s+price|monthly\s+retainer|hourly\s+rate|milestone[\s-]*based)\b/i);
          if (mm) {
            const val = mm[1].charAt(0).toUpperCase() + mm[1].slice(1).toLowerCase();
            hits.push({ index: mm.index, value: val });
          }
        }
        hits.sort((a, b) => a.index - b.index);
        return hits.map((h) => h.value);
      },
    },
    {
      id: "billing_terms",
      label: "Payment terms",
      extract: function (clause) {
        const options = [
          [/\b(50\s*%\s*advance|50\/50)\b/i, "50% Advance / 50% Delivery"],
          [/\b(40\s*%\s*advance)\b/i, "40% Advance"],
          [/\b(30\s*%\s*advance)\b/i, "30% Advance"],
          [/\bnet[\s-]*(30|45|60|90)\b/i, "Net-30/45/60 (Post-delivery)"],
          [/\b(after\s+final\s+delivery|upon\s+completion)\b/i, "After final delivery"],
          [/\bmilestone\s*payments?\b/i, "Milestone-based"],
        ];
        for (const [rx, val] of options) {
          const m = clause.match(rx);
          if (m) {
            if (val.startsWith("Net-") && m[1]) return [`Net-${m[1]}`];
            return [val];
          }
        }
        return [];
      },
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
    if (document.getElementById("br-decision-tracker-styles")) return;
    const style = document.createElement("style");
    style.id = "br-decision-tracker-styles";
    style.textContent = `
      .br-dt-card {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .br-dt-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
      .br-dt-header h2 {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
        color: #1c1b18;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .br-dt-head-btns {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .br-dt-chip-btn {
        background: #ffffff;
        color: #1c1b18;
        border: 1px solid #d6d0c4;
        border-radius: 7px;
        padding: 5px 9px;
        font-family: inherit;
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease;
      }
      .br-dt-chip-btn:hover {
        background: #f5f2eb;
        border-color: #b8b0a2;
      }
      .br-dt-chip-btn.is-demo {
        background: #fef3c7;
        color: #92400e;
        border-color: #f5d07a;
        font-weight: 600;
      }
      .br-dt-chip-btn.is-demo:hover {
        background: #fde68a;
      }

      /* Follow-up Update Input Drawer */
      .br-dt-update-box {
        padding: 11px 12px;
        border-radius: 10px;
        border: 1px solid #e4ddd0;
        background: #faf9f6;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .br-dt-update-box[hidden] {
        display: none !important;
      }
      .br-dt-update-label {
        font-size: 12px;
        font-weight: 600;
        color: #57534e;
      }
      .br-dt-update-input {
        width: 100%;
        min-height: 62px;
        padding: 8px 10px;
        border-radius: 8px;
        border: 1px solid #d6d0c4;
        background: #ffffff;
        color: #1c1b18;
        font-family: inherit;
        font-size: 13px;
        line-height: 1.45;
        resize: vertical;
        box-sizing: border-box;
      }
      .br-dt-update-input:focus {
        outline: none;
        border-color: #1c1b18;
      }
      .br-dt-update-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }

      /* Logged updates mini pill trail */
      .br-dt-trail {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        font-size: 12px;
        color: #57534e;
        background: #faf9f6;
        border: 1px solid #ebe5da;
        border-radius: 8px;
        padding: 6px 10px;
      }
      .br-dt-trail[hidden] {
        display: none !important;
      }
      .br-dt-reset-link {
        background: transparent;
        border: none;
        color: #b91c1c;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        padding: 0;
        text-decoration: underline;
      }

      /* Table */
      .br-dt-table-wrap {
        width: 100%;
        overflow-x: auto;
        border: 1px solid #e7e2d8;
        border-radius: 10px;
        background: #ffffff;
      }
      .br-dt-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12.5px;
        text-align: left;
      }
      .br-dt-table th {
        background: #faf9f6;
        color: #5c5548;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        padding: 8px 10px;
        border-bottom: 1px solid #e7e2d8;
      }
      .br-dt-table td {
        padding: 8px 10px;
        border-bottom: 1px solid #f2eee6;
        color: #1c1b18;
        vertical-align: middle;
        line-height: 1.35;
      }
      .br-dt-table tr:last-child td {
        border-bottom: none;
      }
      .br-dt-col-name {
        font-weight: 600;
        color: #1c1b18;
        white-space: nowrap;
      }
      .br-dt-prev {
        color: #78716c;
      }
      .br-dt-latest {
        font-weight: 600;
        color: #1c1b18;
      }
      .br-dt-status {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 11.5px;
        font-weight: 600;
        padding: 3px 8px;
        border-radius: 999px;
        white-space: nowrap;
      }
      .br-dt-status.is-confirmed {
        background: #e6f6ec;
        color: #1f6b45;
      }
      .br-dt-status.is-proposed {
        background: #fef3c7;
        color: #92400e;
      }
      .br-dt-status.is-awaiting {
        background: #fee2e2;
        color: #991b1b;
      }

      .br-dt-legend {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        font-size: 11.5px;
        color: #6b655c;
      }

      .br-dt-empty {
        padding: 14px;
        border-radius: 10px;
        border: 1px dashed #d6d0c4;
        background: #faf9f6;
        font-size: 13px;
        line-height: 1.5;
        color: #6b655c;
      }

      .br-dt-gen-btn {
        width: 100%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        padding: 9px 14px;
        border-radius: 8px;
        border: 1px solid #1c1b18;
        background: #1c1b18;
        color: #ffffff;
        font-family: inherit;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease;
      }
      .br-dt-gen-btn:hover {
        background: #33312b;
      }

      .br-dt-confirm-box {
        padding: 12px;
        border-radius: 10px;
        border: 1px solid #d6d0c4;
        background: #faf9f6;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .br-dt-confirm-box[hidden] {
        display: none !important;
      }
      .br-dt-confirm-ta {
        width: 100%;
        min-height: 92px;
        padding: 9px 11px;
        border-radius: 8px;
        border: 1px solid #d6d0c4;
        background: #ffffff;
        color: #1c1b18;
        font-family: inherit;
        font-size: 13px;
        line-height: 1.5;
        resize: vertical;
        box-sizing: border-box;
      }
      .br-dt-confirm-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .br-dt-btn-sm-dark {
        background: #1c1b18;
        color: #ffffff;
        border: 1px solid #1c1b18;
        border-radius: 7px;
        padding: 6px 11px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .br-dt-btn-sm-dark:hover { background: #33312b; }

      @media print {
        .br-dt-card {
          display: none !important;
        }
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

  function loadStoredUpdates() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveStoredUpdates(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-10)));
    } catch (e) {
      // Ignore quota errors
    }
  }

  function splitIntoClauses(text) {
    return String(text || "")
      .replace(/\b(later|then|update|actually)\s*:/gi, "\n$1 ")
      .split(/\n+|(?<=[.!?])\s+|;\s*/)
      .map((c) => c.trim())
      .filter(Boolean);
  }

  function extractDecisionHistory(messages) {
    const timelines = {};
    DECISION_CATEGORIES.forEach((cat) => {
      timelines[cat.id] = [];
    });

    messages.forEach((msgText, msgIndex) => {
      const clauses = splitIntoClauses(msgText);
      clauses.forEach((clause) => {
        const isUncertain = UNCERTAIN_RX.test(clause);
        const isPivot = PIVOT_RX.test(clause);

        DECISION_CATEGORIES.forEach((cat) => {
          const vals = cat.extract(clause);
          vals.forEach((val) => {
            const list = timelines[cat.id];
            const prevEntry = list[list.length - 1];
            const sameAsLast =
              prevEntry && prevEntry.value.toLowerCase() === val.toLowerCase();

            if (!sameAsLast) {
              list.push({
                value: val,
                uncertain: isUncertain || val === "Undecided" || val.includes("Unconfirmed"),
                isPivot: isPivot || msgIndex > 0,
                msgIndex,
              });
            } else if (isUncertain && !prevEntry.uncertain) {
              prevEntry.uncertain = true;
            }
          });
        });
      });
    });

    const rows = [];

    for (const cat of DECISION_CATEGORIES) {
      const list = timelines[cat.id];
      if (!list || list.length === 0) continue;

      const latest = list[list.length - 1];
      let previousText = "—";
      let status = "confirmed";

      if (list.length === 1) {
        previousText = latest.msgIndex > 0 ? "Undecided" : "Initial";
        if (latest.uncertain) {
          status = "awaiting";
        } else {
          status = "confirmed";
        }
      } else {
        const prev = list[list.length - 2];
        previousText = prev.value;

        // Check if client flip-flopped back to an earlier value (e.g., Shopify -> Custom -> Shopify)
        const earlierValues = list.slice(0, -1).map((x) => x.value.toLowerCase());
        const isFlipFlop = earlierValues.includes(latest.value.toLowerCase());

        if (latest.uncertain || isFlipFlop) {
          status = "awaiting";
        } else if (prev.value === "Undecided") {
          status = "confirmed";
        } else {
          status = "proposed";
        }
      }

      rows.push({
        id: cat.id,
        decision: cat.label,
        previous: previousText,
        latest: latest.value,
        status,
      });
    }

    return rows;
  }

  function buildConfirmationMessage(rows) {
    if (!rows || rows.length === 0) {
      return "Hi! Just checking in to confirm our final project decisions before we proceed.";
    }

    const pendingOrChanged = rows.filter(
      (r) => r.status === "proposed" || r.status === "awaiting"
    );
    const confirmed = rows.filter((r) => r.status === "confirmed");

    // Agar sirf 1 single changed/awaiting decision ho toh crisp 1-liner format dein
    if (pendingOrChanged.length === 1 && confirmed.length === 0) {
      const d = pendingOrChanged[0];
      if (d.previous !== "Initial" && d.previous !== "Undecided" && d.previous !== "—") {
        return `Just confirming our latest discussion: are we proceeding with ${d.latest} instead of ${d.previous}?`;
      }
      return `Just confirming our latest discussion: are we finalizing ${d.latest} for ${d.decision.toLowerCase()}?`;
    }

    const lines = [
      "Hi! Just confirming our latest discussion so we're 100% aligned before proceeding:",
      "",
    ];

    pendingOrChanged.forEach((d) => {
      if (d.previous !== "Initial" && d.previous !== "Undecided" && d.previous !== "—") {
        lines.push(
          `- ${d.decision}: Are we proceeding with ${d.latest} instead of ${d.previous}?`
        );
      } else {
        lines.push(
          `- ${d.decision}: Please confirm if we should lock in ${d.latest}.`
        );
      }
    });

    confirmed.forEach((d) => {
      lines.push(`- ${d.decision}: Noted as confirmed (${d.latest}).`);
    });

    lines.push("");
    lines.push("Once you confirm these points, I'll lock them into the final brief and timeline.");
    return lines.join("\n");
  }

  function statusMeta(status) {
    if (status === "confirmed") {
      return { cls: "is-confirmed", label: "✅ Confirmed" };
    }
    if (status === "proposed") {
      return { cls: "is-proposed", label: "🟡 Proposed change" };
    }
    return { cls: "is-awaiting", label: "❓ Awaiting approval" };
  }

  function initDecisionTracker() {
    injectStyles();

    const leftCol = document.querySelector(".left-column");
    const followupCard = document.querySelector(".followup-card");
    const chatInput = document.getElementById("chat-input");
    const briefCard = document.querySelector(".brief-card");

    if (!leftCol || !chatInput) return;

    // Create card right below Follow-up Questions ("Copy Message to Clipboard")
    const card = document.createElement("section");
    card.className = "card br-dt-card";
    card.id = "br-decision-tracker-card";
    card.setAttribute("aria-labelledby", "br-dt-heading");

    card.innerHTML = `
      <div class="br-dt-header">
        <h2 id="br-dt-heading">📌 Decision History</h2>
        <div class="br-dt-head-btns">
          <button type="button" class="br-dt-chip-btn" id="br-dt-toggle-update">+ Log Update</button>
          <button type="button" class="br-dt-chip-btn is-demo" id="br-dt-demo-btn">Try Demo</button>
        </div>
      </div>

      <div class="br-dt-update-box" id="br-dt-update-box" hidden>
        <label class="br-dt-update-label" for="br-dt-update-input">
          Paste a new client reply to track decision changes:
        </label>
        <textarea
          id="br-dt-update-input"
          class="br-dt-update-input"
          placeholder='e.g., "Actually, maybe Shopify would be better" or "Let’s move launch to April"'
        ></textarea>
        <div class="br-dt-update-actions">
          <button type="button" class="br-dt-btn-sm-dark" id="br-dt-add-update-btn">Track Decision Update</button>
          <button type="button" class="br-dt-chip-btn" id="br-dt-cancel-update-btn">Close</button>
        </div>
      </div>

      <div class="br-dt-trail" id="br-dt-trail" hidden>
        <span id="br-dt-trail-text"></span>
        <button type="button" class="br-dt-reset-link" id="br-dt-reset-btn">Clear Updates</button>
      </div>

      <div id="br-dt-body"></div>

      <div class="br-dt-confirm-box" id="br-dt-confirm-box" hidden>
        <label class="br-dt-update-label" for="br-dt-confirm-ta">
          Decision Confirmation Message (Editable):
        </label>
        <textarea id="br-dt-confirm-ta" class="br-dt-confirm-ta"></textarea>
        <div class="br-dt-confirm-actions">
          <button type="button" class="br-dt-btn-sm-dark" id="br-dt-copy-confirm-btn">Copy Confirmation</button>
          <button type="button" class="br-dt-chip-btn" id="br-dt-send-followup-btn">Use in Follow-up Box</button>
        </div>
      </div>
    `;

    if (followupCard && followupCard.parentElement === leftCol) {
      followupCard.insertAdjacentElement("afterend", card);
    } else {
      leftCol.appendChild(card);
    }

    const toggleUpdateBtn = card.querySelector("#br-dt-toggle-update");
    const demoBtn = card.querySelector("#br-dt-demo-btn");
    const updateBox = card.querySelector("#br-dt-update-box");
    const updateInput = card.querySelector("#br-dt-update-input");
    const addUpdateBtn = card.querySelector("#br-dt-add-update-btn");
    const cancelUpdateBtn = card.querySelector("#br-dt-cancel-update-btn");
    const trailEl = card.querySelector("#br-dt-trail");
    const trailText = card.querySelector("#br-dt-trail-text");
    const resetBtn = card.querySelector("#br-dt-reset-btn");
    const bodyEl = card.querySelector("#br-dt-body");
    const confirmBox = card.querySelector("#br-dt-confirm-box");
    const confirmTa = card.querySelector("#br-dt-confirm-ta");
    const copyConfirmBtn = card.querySelector("#br-dt-copy-confirm-btn");
    const sendFollowupBtn = card.querySelector("#br-dt-send-followup-btn");

    let loggedUpdates = loadStoredUpdates();
    let currentRows = [];

    function render() {
      const baseMsg = chatInput.value.trim();
      const guardActive = Boolean(
        briefCard && briefCard.classList.contains("br-guard-active")
      );

      if (loggedUpdates.length > 0) {
        trailEl.hidden = false;
        trailText.textContent = `Tracking main brief + ${loggedUpdates.length} follow-up client update${
          loggedUpdates.length > 1 ? "s" : ""
        }`;
      } else {
        trailEl.hidden = true;
      }

      const allMessages = [];
      if (baseMsg && !guardActive) allMessages.push(baseMsg);
      loggedUpdates.forEach((u) => {
        if (u && u.trim()) allMessages.push(u.trim());
      });

      currentRows = extractDecisionHistory(allMessages);

      if (currentRows.length === 0) {
        confirmBox.hidden = true;
        bodyEl.innerHTML = `
          <div class="br-dt-empty">
            No trackable decisions detected yet (Platform, Payment gateway, Launch date, Budget). Paste a client conversation above, click <strong>+ Log Update</strong> for follow-up replies, or click <strong>Try Demo</strong>.
          </div>
        `;
        return;
      }

      const tableRowsHtml = currentRows
        .map((r) => {
          const st = statusMeta(r.status);
          return `
            <tr>
              <td class="br-dt-col-name">${escapeHtml(r.decision)}</td>
              <td class="br-dt-prev">${escapeHtml(r.previous)}</td>
              <td class="br-dt-latest">${escapeHtml(r.latest)}</td>
              <td><span class="br-dt-status ${st.cls}">${st.label}</span></td>
            </tr>
          `;
        })
        .join("");

      bodyEl.innerHTML = `
        <div class="br-dt-table-wrap">
          <table class="br-dt-table">
            <thead>
              <tr>
                <th>Decision</th>
                <th>Previous</th>
                <th>Latest</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${tableRowsHtml}</tbody>
          </table>
        </div>
        <div class="br-dt-legend" style="margin-top:10px;margin-bottom:10px;">
          <span>✅ Confirmed decision</span>
          <span>🟡 Proposed change</span>
          <span>❓ Awaiting approval</span>
        </div>
        <button type="button" class="br-dt-gen-btn" id="br-dt-gen-confirm-btn">
          ✨ Generate Decision Confirmation Message
        </button>
      `;

      bodyEl
        .querySelector("#br-dt-gen-confirm-btn")
        ?.addEventListener("click", () => {
          confirmTa.value = buildConfirmationMessage(currentRows);
          confirmBox.hidden = false;
          confirmBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
    }

    // UI Interactions
    toggleUpdateBtn.addEventListener("click", () => {
      updateBox.hidden = !updateBox.hidden;
      if (!updateBox.hidden) updateInput.focus();
    });

    cancelUpdateBtn.addEventListener("click", () => {
      updateBox.hidden = true;
    });

    addUpdateBtn.addEventListener("click", () => {
      const text = updateInput.value.trim();
      if (text.length < 4) {
        showToast("Enter a client reply to track changes.");
        return;
      }
      loggedUpdates.push(text);
      saveStoredUpdates(loggedUpdates);
      updateInput.value = "";
      updateBox.hidden = true;
      confirmBox.hidden = true;
      render();
      showToast("Client update tracked in Decision History!");
    });

    resetBtn.addEventListener("click", () => {
      loggedUpdates = [];
      saveStoredUpdates(loggedUpdates);
      confirmBox.hidden = true;
      render();
      showToast("Logged updates cleared.");
    });

    demoBtn.addEventListener("click", () => {
      // Main box mein initial agreement aur logged update mein client ka change load karein
      chatInput.value = DEMO_MESSAGES[0];
      chatInput.dispatchEvent(new Event("input", { bubbles: true }));
      chatInput.dispatchEvent(new Event("change", { bubbles: true }));

      loggedUpdates = [DEMO_MESSAGES[1]];
      saveStoredUpdates(loggedUpdates);
      updateBox.hidden = true;
      render();

      confirmTa.value = buildConfirmationMessage(currentRows);
      confirmBox.hidden = false;
      showToast("Loaded Decision Tracker demo (try logging 'Maybe Shopify would be better')!");
    });

    copyConfirmBtn.addEventListener("click", () => {
      const text = confirmTa.value.trim();
      if (!text) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          showToast("Decision confirmation message copied!");
        });
      } else {
        confirmTa.select();
        document.execCommand("copy");
        showToast("Decision confirmation message copied!");
      }
    });

    sendFollowupBtn.addEventListener("click", () => {
      const followupEl = document.getElementById("followup-output");
      const text = confirmTa.value.trim();
      if (!followupEl || !text) return;
      followupEl.value = text;
      followupEl.dispatchEvent(new Event("input", { bubbles: true }));
      const copyBtn = document.getElementById("copy-followup-btn");
      if (copyBtn) copyBtn.disabled = false;
      showToast("Decision confirmation sent to Follow-up box!");
    });

    // Clear button par click hone par logged updates bhi cleanly reset hon
    const clearBtn = document.getElementById("clear-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        loggedUpdates = [];
        saveStoredUpdates(loggedUpdates);
        confirmBox.hidden = true;
        setTimeout(render, 80);
      });
    }

    // History drawer se koi purana brief load ho toh Decision History automatically refresh ho
    const historyList = document.getElementById("history-list");
    if (historyList) {
      historyList.addEventListener("click", () => {
        setTimeout(render, 120);
      });
    }

    let rafId = null;
    function scheduleRender(delayMs) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(render);
      if (delayMs) setTimeout(render, delayMs);
    }

    chatInput.addEventListener("input", () => scheduleRender(120));
    chatInput.addEventListener("change", () => scheduleRender(120));

    if (briefCard) {
      const observer = new MutationObserver(() => scheduleRender(60));
      observer.observe(briefCard, { attributes: true, attributeFilter: ["class"] });
    }

    scheduleRender(120);
    setTimeout(render, 350);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDecisionTracker);
  } else {
    initDecisionTracker();
  }
})();
