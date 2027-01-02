/* BriefReady — Local Scope Creep & Change Impact Detector */
(function () {
  if (window.__brScopeCreepInit) return;
  window.__brScopeCreepInit = true;

  const DEMO_ORIGINAL =
    "Agreed to build a five-page website with a contact form and mobile-friendly responsive design for our business. Fixed budget is ₹30,000 with 2-week delivery.";
  const DEMO_NEW_REQUEST =
    "Hey! Quick update — can we also add user login, payment integration, and an admin dashboard before launch?";

  // Rule-based feature catalog (100% local, deterministic, repeatable)
  const FEATURE_CATALOG = [
    {
      id: "multi_page_site",
      label: "Multi-page website",
      weight: 2,
      tier: "standard",
      patterns: [/\b(five|5|four|4|three|3|six|6|seven|7|multi)[\s-]*page\s*(website|site)\b/i, /\bwebsite\b/i, /\blanding\s*page\b/i],
    },
    {
      id: "contact_form",
      label: "Contact / inquiry form",
      weight: 1,
      tier: "minor",
      patterns: [/\b(contact|inquiry|enquiry|lead)\s*forms?\b/i],
    },
    {
      id: "responsive_design",
      label: "Responsive / mobile-friendly design",
      weight: 1,
      tier: "minor",
      patterns: [/\b(mobile[\s-]*friendly|responsive|mobile\s*optimi[sz]ed)\b/i],
    },
    {
      id: "user_auth",
      label: "User authentication & login system",
      weight: 5,
      tier: "high",
      patterns: [/\b(user\s*login|login|sign[\s-]*up|sign[\s-]*in|authentication|user\s*accounts?|otp\s*login|oauth|member\s*portal|role\s*permissions?)\b/i],
    },
    {
      id: "payment_gateway",
      label: "Payment gateway & checkout integration",
      weight: 5,
      tier: "high",
      patterns: [/\b(payment\s*(integration|gateway|processing)?|razorpay|stripe|paypal|upi\s*checkout|checkout|billing|gst\s*invoice|subscriptions?)\b/i],
    },
    {
      id: "admin_dashboard",
      label: "Admin dashboard & management panel",
      weight: 6,
      tier: "high",
      patterns: [/\b(admin\s*(dashboard|panel|portal)|backend\s*portal|inventory\s*dashboard|cms\s*panel|analytics\s*dashboard|custom\s*dashboard)\b/i],
    },
    {
      id: "ecommerce_store",
      label: "E-commerce catalog & shopping cart",
      weight: 5,
      tier: "high",
      patterns: [/\b(e[\s-]*commerce|shopping\s*cart|add\s*to\s*cart|product\s*catalog|online\s*store|order\s*tracking)\b/i],
    },
    {
      id: "erp_crm_backend",
      label: "Custom ERP / CRM / database backend",
      weight: 6,
      tier: "high",
      patterns: [/\b(erp|crm|custom\s*backend|database|rest\s*api|dealer\s*portal|b2b\s*portal)\b/i],
    },
    {
      id: "whatsapp_automation",
      label: "WhatsApp API / automated notifications",
      weight: 4,
      tier: "medium",
      patterns: [/\b(whatsapp\s*(api|alerts?|automation|ordering|bot)|sms\s*alerts?|email\s*automation|automated\s*reminders?|notifications?)\b/i],
    },
    {
      id: "booking_system",
      label: "Booking & appointment scheduling system",
      weight: 4,
      tier: "medium",
      patterns: [/\b(booking|appointment|slot\s*booking|calendar\s*integration|scheduling)\b/i],
    },
    {
      id: "ai_chatbot",
      label: "AI chatbot / smart automation module",
      weight: 5,
      tier: "high",
      patterns: [/\b(ai\s*chatbot|chatbot|ai\s*assistant|ai\s*feature|recommendation\s*engine)\b/i],
    },
    {
      id: "mobile_app",
      label: "Native / cross-platform mobile app",
      weight: 6,
      tier: "high",
      patterns: [/\b(mobile\s*app|android\s*app|ios\s*app|play\s*store|app\s*store)\b/i],
    },
    {
      id: "multilanguage",
      label: "Multi-language / localization support",
      weight: 3,
      tier: "medium",
      patterns: [/\b(multi[\s-]*language|multilingual|hindi\s*version|translation|localization)\b/i],
    },
    {
      id: "shipping_logistics",
      label: "Logistics & shipping API integration",
      weight: 4,
      tier: "medium",
      patterns: [/\b(shiprocket|porter|shipping\s*integration|logistics\s*integration|pincode\s*checker)\b/i],
    },
    {
      id: "blog_cms",
      label: "Blog / dynamic content CMS",
      weight: 3,
      tier: "medium",
      patterns: [/\b(blog\s*section|blog|cms|dynamic\s*content|case\s*studies\s*cms)\b/i],
    },
    {
      id: "seo_analytics",
      label: "SEO setup & analytics tracking",
      weight: 2,
      tier: "minor",
      patterns: [/\b(seo|google\s*analytics|meta\s*pixel|search\s*console|speed\s*optimization)\b/i],
    },
    {
      id: "branding_assets",
      label: "Logo, branding & print/marketing assets",
      weight: 3,
      tier: "medium",
      patterns: [/\b(logo|branding|brand\s*guidelines|packaging|visiting\s*cards?|pitch\s*deck|menu\s*card|brochure)\b/i],
    },
    {
      id: "video_reels",
      label: "Video editing, reels & motion graphics",
      weight: 4,
      tier: "medium",
      patterns: [/\b(reels?|video\s*editing|youtube\s*shorts|motion\s*graphics|subtitles|color\s*grading)\b/i],
    },
    {
      id: "social_ads",
      label: "Social media management & ad creatives",
      weight: 4,
      tier: "medium",
      patterns: [/\b(social\s*media|instagram\s*management|meta\s*ads|google\s*ads|ad\s*creatives?|content\s*calendar)\b/i],
    },
    {
      id: "copywriting",
      label: "Full copywriting & content creation",
      weight: 3,
      tier: "medium",
      patterns: [/\b(copywriting|website\s*copy|sales\s*copy|product\s*descriptions?|write\s*content)\b/i],
    },
    {
      id: "unlimited_revisions",
      label: "Unlimited / extra revision rounds",
      weight: 4,
      tier: "high",
      patterns: [/\b(unlimited\s*revisions?|extra\s*revisions?|keep\s*iterating|until\s*100%\s*happy)\b/i],
    },
    {
      id: "free_maintenance",
      label: "Ongoing post-launch support & maintenance",
      weight: 3,
      tier: "medium",
      patterns: [/\b(free\s*post[\s-]*launch|maintenance|ongoing\s*support|staff\s*training|free\s*bug\s*fixes)\b/i],
    },
    {
      id: "dark_mode_ui",
      label: "Custom UI theme / dark mode / animations",
      weight: 2,
      tier: "minor",
      patterns: [/\b(dark\s*mode|3d\s*animation|custom\s*animations?|interactive\s*estimator|calculator)\b/i],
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
    if (document.getElementById("br-scope-creep-styles")) return;
    const style = document.createElement("style");
    style.id = "br-scope-creep-styles";
    style.textContent = `
      .br-sc-trigger {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 34px;
        padding: 0 12px;
        border-radius: 8px;
        border: 1px solid #d6d0c4;
        background: #ffffff;
        color: #1c1b18;
        font-family: inherit;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        white-space: nowrap;
        transition: background 0.15s ease, border-color 0.15s ease;
      }
      .br-sc-trigger:hover {
        background: #f5f2eb;
        border-color: #b8b0a2;
      }
      .br-sc-trigger-dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: #d97706;
        flex-shrink: 0;
      }

      /* Modal Shell */
      .br-sc-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(28, 27, 24, 0.52);
        backdrop-filter: blur(2px);
        z-index: 2100;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 18px;
      }
      .br-sc-backdrop[hidden] {
        display: none !important;
      }

      .br-sc-modal {
        width: 100%;
        max-width: 880px;
        max-height: 90vh;
        background: #ffffff;
        border: 1px solid #dfd9cd;
        border-radius: 16px;
        box-shadow: 0 24px 60px rgba(28, 27, 24, 0.22);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }

      .br-sc-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 16px 20px;
        background: #faf9f6;
        border-bottom: 1px solid #e7e2d8;
      }
      .br-sc-title-wrap h2 {
        margin: 0;
        font-size: 17px;
        font-weight: 700;
        color: #1c1b18;
      }
      .br-sc-title-wrap p {
        margin: 3px 0 0;
        font-size: 12.5px;
        color: #6b655c;
      }
      .br-sc-head-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }
      .br-sc-demo-btn {
        background: #fef3c7;
        color: #92400e;
        border: 1px solid #f5d07a;
        border-radius: 8px;
        padding: 7px 11px;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
      }
      .br-sc-demo-btn:hover { background: #fde68a; }
      .br-sc-close {
        width: 32px;
        height: 32px;
        border-radius: 8px;
        border: 1px solid #d6d0c4;
        background: #ffffff;
        color: #44403c;
        font-size: 20px;
        line-height: 1;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .br-sc-close:hover { background: #f5f2eb; color: #1c1b18; }

      .br-sc-body {
        padding: 18px 20px 22px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .br-sc-inputs-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
      }
      .br-sc-field {
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .br-sc-label-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
      .br-sc-label {
        font-size: 13px;
        font-weight: 600;
        color: #1c1b18;
      }
      .br-sc-select {
        max-width: 220px;
        font-size: 12px;
        padding: 4px 8px;
        border-radius: 6px;
        border: 1px solid #d6d0c4;
        background: #faf9f6;
        color: #44403c;
        font-family: inherit;
      }
      .br-sc-textarea {
        width: 100%;
        min-height: 112px;
        padding: 11px 12px;
        border-radius: 10px;
        border: 1px solid #d6d0c4;
        background: #ffffff;
        color: #1c1b18;
        font-family: inherit;
        font-size: 13.5px;
        line-height: 1.5;
        resize: vertical;
        box-sizing: border-box;
      }
      .br-sc-textarea:focus {
        outline: none;
        border-color: #1c1b18;
      }

      .br-sc-action-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      .br-sc-btn-group {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .br-sc-btn-primary {
        background: #1c1b18;
        color: #ffffff;
        border: 1px solid #1c1b18;
        padding: 9px 16px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .br-sc-btn-primary:hover { background: #33312b; }
      .br-sc-btn-secondary {
        background: #ffffff;
        color: #1c1b18;
        border: 1px solid #d6d0c4;
        padding: 9px 13px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
      }
      .br-sc-btn-secondary:hover { background: #f5f2eb; }
      .br-sc-btn-accent {
        background: #2d6a4f;
        color: #ffffff;
        border: 1px solid #2d6a4f;
        padding: 9px 16px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .br-sc-btn-accent:hover { background: #23533d; }

      .br-sc-error {
        padding: 11px 14px;
        border-radius: 10px;
        background: #fef3c7;
        border: 1px solid #fde68a;
        color: #92400e;
        font-size: 13px;
      }

      /* Results Section */
      .br-sc-results {
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding-top: 14px;
        border-top: 1px solid #e7e2d8;
      }
      .br-sc-banner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 13px 16px;
        border-radius: 12px;
        border: 1px solid #f3bcbc;
        background: #fef5f5;
      }
      .br-sc-banner.is-minor {
        border-color: #f3d68a;
        background: #fffbeb;
      }
      .br-sc-banner.is-clean {
        border-color: #b7dcc8;
        background: #f4faf6;
      }
      .br-sc-banner-title {
        font-size: 15px;
        font-weight: 700;
        color: #991b1b;
      }
      .br-sc-banner.is-minor .br-sc-banner-title { color: #92400e; }
      .br-sc-banner.is-clean .br-sc-banner-title { color: #1f6b45; }
      .br-sc-banner-sub {
        font-size: 12.5px;
        color: #57534e;
        margin-top: 2px;
      }
      .br-sc-badge {
        font-size: 12px;
        font-weight: 700;
        padding: 5px 10px;
        border-radius: 999px;
        background: #fee2e2;
        color: #991b1b;
      }
      .br-sc-banner.is-minor .br-sc-badge { background: #fef3c7; color: #92400e; }
      .br-sc-banner.is-clean .br-sc-badge { background: #dcfce7; color: #166534; }

      .br-sc-compare-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
      }
      .br-sc-card {
        border: 1px solid #e7e2d8;
        border-radius: 12px;
        padding: 14px 16px;
        background: #faf9f6;
      }
      .br-sc-card.is-new {
        background: #fffaf9;
        border-color: #f3d1d1;
      }
      .br-sc-card h3 {
        margin: 0 0 10px;
        font-size: 13px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: #57534e;
      }
      .br-sc-card.is-new h3 { color: #991b1b; }
      .br-sc-list {
        margin: 0;
        padding: 0;
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .br-sc-list li {
        font-size: 13.5px;
        color: #1c1b18;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .br-sc-tag {
        font-size: 11px;
        font-weight: 600;
        padding: 2px 7px;
        border-radius: 999px;
        white-space: nowrap;
      }
      .br-sc-tag-high { background: #fee2e2; color: #991b1b; }
      .br-sc-tag-medium { background: #fef3c7; color: #92400e; }
      .br-sc-tag-minor { background: #e7e5e4; color: #44403c; }

      .br-sc-impact-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 10px;
      }
      .br-sc-impact-box {
        border: 1px solid #e7e2d8;
        border-radius: 10px;
        padding: 11px 12px;
        background: #ffffff;
      }
      .br-sc-impact-k {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        color: #78716c;
        margin-bottom: 4px;
      }
      .br-sc-impact-v {
        font-size: 13.5px;
        font-weight: 700;
        color: #1c1b18;
      }
      .br-sc-impact-v.is-high { color: #b91c1c; }
      .br-sc-impact-v.is-med { color: #b45309; }
      .br-sc-impact-v.is-ok { color: #1f6b45; }

      /* Scope Change Request Composer */
      .br-sc-composer {
        border: 1px solid #d6d0c4;
        border-radius: 12px;
        padding: 14px 16px;
        background: #faf9f6;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .br-sc-composer-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
      .br-sc-tone-pills {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      .br-sc-tone {
        font-size: 12px;
        padding: 4px 10px;
        border-radius: 999px;
        border: 1px solid #d6d0c4;
        background: #ffffff;
        color: #44403c;
        cursor: pointer;
      }
      .br-sc-tone.is-active {
        background: #1c1b18;
        color: #ffffff;
        border-color: #1c1b18;
      }
      .br-sc-msg-area {
        width: 100%;
        min-height: 120px;
        padding: 11px 12px;
        border-radius: 10px;
        border: 1px solid #d6d0c4;
        background: #ffffff;
        color: #1c1b18;
        font-family: inherit;
        font-size: 13.5px;
        line-height: 1.55;
        resize: vertical;
        box-sizing: border-box;
      }

      @media (max-width: 760px) {
        .br-sc-inputs-grid,
        .br-sc-compare-grid {
          grid-template-columns: 1fr;
        }
        .br-sc-impact-grid {
          grid-template-columns: 1fr 1fr;
        }
      }
      @media print {
        .br-sc-trigger,
        .br-sc-backdrop {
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
      }, 2600);
    }
  }

  // Saved Drafts & History entries automatically localStorage se read karein
  function collectSavedBaselines() {
    const items = [];
    const seen = new Set();

    const chatEl = document.getElementById("chat-input");
    if (chatEl && chatEl.value.trim().length > 12) {
      const t = chatEl.value.trim();
      seen.add(t);
      items.push({
        label: "Current Workspace Brief",
        text: t,
      });
    }

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        const raw = localStorage.getItem(key);
        if (!raw || (raw[0] !== "[" && raw[0] !== "{")) continue;

        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch (e) {
          continue;
        }

        const list = Array.isArray(parsed) ? parsed : [parsed];
        for (const entry of list) {
          if (!entry || typeof entry !== "object") continue;
          const textCandidate =
            entry.input ||
            entry.rawInput ||
            entry.rawText ||
            entry.chatInput ||
            entry.message ||
            entry.text ||
            entry.content ||
            "";
          if (typeof textCandidate !== "string") continue;
          const clean = textCandidate.trim();
          if (clean.length < 15 || seen.has(clean)) continue;
          seen.add(clean);

          const titleBase =
            entry.title ||
            entry.name ||
            entry.projectTitle ||
            clean.slice(0, 42).replace(/\s+/g, " ") + "...";
          const sourceTag = /history/i.test(key) ? "History" : "Saved Draft";
          items.push({
            label: `[${sourceTag}] ${titleBase}`,
            text: clean,
          });
        }
      }
    } catch (err) {
      // Ignore storage restrictions
    }

    return items.slice(0, 15);
  }

  function extractBudget(text) {
    const m = (text || "").match(
      /(?:₹|rs\.?|\$|usd|inr)\s*[\d,]+(?:\.\d+)?(?:\s*(?:k|lakh|lakhs|cr))?|\b\d+\s?k\b/i
    );
    return m ? m[0].trim() : null;
  }

  function extractPageCount(text) {
    const wordMap = {
      one: 1, two: 2, three: 3, four: 4, five: 5,
      six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
      twelve: 12, fifteen: 15, twenty: 20,
    };
    const numMatch = (text || "").match(/\b(\d{1,2})\s*[-]?\s*pages?\b/i);
    if (numMatch) return parseInt(numMatch[1], 10);
    const wordMatch = (text || "").match(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)\s*[-]?\s*pages?\b/i
    );
    if (wordMatch) return wordMap[wordMatch[1].toLowerCase()] || null;
    return null;
  }

  function extractKnownFeatures(text) {
    const found = [];
    for (const feat of FEATURE_CATALOG) {
      if (feat.patterns.some((rx) => rx.test(text))) {
        found.push(feat);
      }
    }
    return found;
  }

  // Fallback parser: agar client koi custom cheez maange jo catalog mein nahi hai
  function extractCustomAdditions(newText, alreadyMatchedFeatures, origLower) {
    const custom = [];
    const cleaned = newText
      .replace(/^(hi|hey|hello|quick update|also|btw|by the way|can we|could we|please|we also want|we need|let's)[\s,!.:-]*/gi, "")
      .replace(/\b(before launch|asap|too|please|thanks|thank you|if possible)\b/gi, "");

    const chunks = cleaned
      .split(/,|\band\b|\bplus\b|\balso\b|\n|;/i)
      .map((s) =>
        s
          .replace(/^(can we|could we|we want to|we need to|add|include|build|integrate|also|some|a|an|the)\s+/gi, "")
          .replace(/[?.!]+$/g, "")
          .trim()
      )
      .filter((s) => s.length >= 4 && s.length <= 55);

    for (const chunk of chunks) {
      const low = chunk.toLowerCase();
      // Skip agar kisi known feature se already match ho chuka ho
      const matchedCatalog = FEATURE_CATALOG.some((f) =>
        f.patterns.some((rx) => rx.test(chunk))
      );
      if (matchedCatalog) continue;
      if (origLower.includes(low)) continue;
      if (/^(it|this|that|them|more|everything|something|quick update|one more thing)$/i.test(low)) continue;

      const label = chunk.charAt(0).toUpperCase() + chunk.slice(1);
      if (!custom.some((c) => c.label.toLowerCase() === low)) {
        custom.push({
          id: "custom_" + custom.length,
          label,
          weight: 3,
          tier: "medium",
          isCustom: true,
        });
      }
    }
    return custom.slice(0, 5);
  }

  function analyzeScopeCreep(origText, newText) {
    const origFeatures = extractKnownFeatures(origText);
    const newFeatures = extractKnownFeatures(newText);
    const origIds = new Set(origFeatures.map((f) => f.id));

    const added = newFeatures.filter((f) => !origIds.has(f.id));
    const overlapping = newFeatures.filter((f) => origIds.has(f.id));

    // Page count expansion check (e.g., 5 pages -> 12 pages)
    const origPages = extractPageCount(origText);
    const newPages = extractPageCount(newText);
    if (origPages && newPages && newPages > origPages) {
      added.push({
        id: "page_count_increase",
        label: `Additional pages (${origPages} -> ${newPages} pages)`,
        weight: newPages - origPages >= 4 ? 4 : 2,
        tier: newPages - origPages >= 4 ? "medium" : "minor",
      });
    }

    // Custom unlisted phrases capture karein
    const customAdded = extractCustomAdditions(newText, newFeatures, origText.toLowerCase());
    for (const c of customAdded) {
      added.push(c);
    }

    const totalWeight = added.reduce((sum, item) => sum + item.weight, 0);
    const highCount = added.filter((item) => item.tier === "high").length;
    const origBudget = extractBudget(origText);

    // Impact verdict computation
    let severity = "clean";
    let headline = "No Scope Creep Detected";
    let badge = "Within Scope";
    let scopeImpact = { text: "No expansion", level: "ok" };
    let complexityImpact = { text: "Unchanged", level: "ok" };
    let timelineImpact = { text: "On track", level: "ok" };
    let budgetImpact = { text: "Within original quote", level: "ok" };

    if (totalWeight >= 8 || highCount >= 2) {
      severity = "high";
      headline = "Project Scope Change Detected";
      badge = `+${added.length} New Requirement${added.length > 1 ? "s" : ""}`;
      scopeImpact = { text: "Significant expansion", level: "high" };
      complexityImpact = { text: "Significantly increased", level: "high" };
      timelineImpact = { text: "Requires review (+1-3 wks)", level: "high" };
      budgetImpact = {
        text: origBudget ? `Renegotiate (beyond ${origBudget})` : "Requires renegotiation",
        level: "high",
      };
    } else if (totalWeight >= 4 || highCount === 1) {
      severity = "medium";
      headline = "Project Scope Change Detected";
      badge = `+${added.length} New Requirement${added.length > 1 ? "s" : ""}`;
      scopeImpact = { text: "Moderate expansion", level: "med" };
      complexityImpact = { text: "Increased", level: "med" };
      timelineImpact = { text: "Requires review (+4-7 days)", level: "med" };
      budgetImpact = {
        text: origBudget ? `Add-on quote needed` : "Requires renegotiation",
        level: "med",
      };
    } else if (added.length > 0) {
      severity = "minor";
      headline = "Minor Scope Addition Flagged";
      badge = `+${added.length} Minor Addition${added.length > 1 ? "s" : ""}`;
      scopeImpact = { text: "Minor addition", level: "med" };
      complexityImpact = { text: "Slightly increased", level: "med" };
      timelineImpact = { text: "Minor adjustment (+1-3 days)", level: "med" };
      budgetImpact = { text: "Optional add-on fee", level: "med" };
    }

    // Agar original mein catalog items nahi mile toh plain summary lines nikalo
    const originalSummary =
      origFeatures.length > 0
        ? origFeatures.map((f) => f.label)
        : origText
            .split(/[\n.]+/)
            .map((s) => s.trim())
            .filter((s) => s.length > 6)
            .slice(0, 4);

    return {
      severity,
      headline,
      badge,
      origBudget,
      originalSummary,
      added,
      overlapping,
      impact: {
        scope: scopeImpact,
        complexity: complexityImpact,
        timeline: timelineImpact,
        budget: budgetImpact,
      },
    };
  }

  function buildScopeChangeMessage(analysis, tone) {
    const featureList = analysis.added.map((a) => `- ${a.label}`).join("\n");
    const budgetRef = analysis.origBudget
      ? `our originally agreed scope (${analysis.origBudget})`
      : "the original project scope";

    if (analysis.added.length === 0) {
      return (
        "Hi! Thanks for checking in. Based on our original agreement, these points appear to fall within our existing scope. I'll continue on the current timeline and keep you posted on the next milestone."
      );
    }

    if (tone === "firm") {
      return (
        `Hi! Thank you for sharing these additional requirements:\n${featureList}\n\n` +
        `Since these features fall outside ${budgetRef}, we will need to treat them as a separate Phase 2 add-on or revise our current estimate before starting work on them.\n\n` +
        `Please let me know if you'd like me to send a revised timeline and cost breakdown for these additions, or if we should complete the original deliverables first.`
      );
    }

    if (tone === "detailed") {
      return (
        `Hi! Thank you for sharing the additional requirements. I reviewed them against ${budgetRef} and noted the following new items:\n${featureList}\n\n` +
        `Impact Summary:\n` +
        `- Scope: ${analysis.impact.scope.text}\n` +
        `- Complexity: ${analysis.impact.complexity.text}\n` +
        `- Timeline: ${analysis.impact.timeline.text}\n` +
        `- Budget: ${analysis.impact.budget.text}\n\n` +
        `Before proceeding with these additions, let's align on the updated timeline and revised quote—or lock them in as Phase 2 right after our initial launch. Let me know what works best for you!`
      );
    }

    // Default: Polite & Professional (matching user's exact preferred tone)
    return (
      `Hi! Thank you for sharing the additional requirements:\n${featureList}\n\n` +
      `These features extend beyond ${budgetRef}. Before proceeding, let's review their impact on the timeline and budget so we stay aligned on delivery and expectations.\n\n` +
      `Would you like me to share an updated quote and schedule for these additions, or keep them for Phase 2 after we launch the initial version?`
    );
  }

  function initScopeCreepDetector() {
    injectStyles();

    const toolbar = document.querySelector(".sample-toolbar");
    if (!toolbar) return;

    // 1. Toolbar trigger button
    const triggerBtn = document.createElement("button");
    triggerBtn.type = "button";
    triggerBtn.className = "br-sc-trigger";
    triggerBtn.id = "br-scope-creep-btn";
    triggerBtn.title = "Compare original agreement against a new client request";
    triggerBtn.innerHTML = `
      <span class="br-sc-trigger-dot" aria-hidden="true"></span>
      <span>Scope Creep Check</span>
    `;

    function placeTriggerButton() {
      const readinessWrap = document.getElementById("br-readiness-wrap");
      if (readinessWrap) {
        if (triggerBtn.previousElementSibling !== readinessWrap) {
          readinessWrap.insertAdjacentElement("afterend", triggerBtn);
        }
        return;
      }
      const draftsBtn = document.getElementById("open-drafts-btn");
      if (draftsBtn && !toolbar.contains(triggerBtn)) {
        toolbar.insertBefore(triggerBtn, draftsBtn);
      } else if (!toolbar.contains(triggerBtn)) {
        toolbar.appendChild(triggerBtn);
      }
    }

    // 2. Modal DOM
    const backdrop = document.createElement("div");
    backdrop.className = "br-sc-backdrop";
    backdrop.id = "br-scope-modal";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "br-sc-modal-title");
    backdrop.hidden = true;

    backdrop.innerHTML = `
      <div class="br-sc-modal">
        <div class="br-sc-header">
          <div class="br-sc-title-wrap">
            <h2 id="br-sc-modal-title">Scope Creep &amp; Change Impact Detector</h2>
            <p>Compare your original agreed brief against a new client message to spot hidden scope expansion.</p>
          </div>
          <div class="br-sc-head-actions">
            <button type="button" class="br-sc-demo-btn" id="br-sc-demo-btn">Try ₹30k Demo</button>
            <button type="button" class="br-sc-close" id="br-sc-close-btn" aria-label="Close Scope Creep Detector">&times;</button>
          </div>
        </div>

        <div class="br-sc-body">
          <div class="br-sc-inputs-grid">
            <div class="br-sc-field">
              <div class="br-sc-label-row">
                <label class="br-sc-label" for="br-sc-orig-input">Original Agreement / Baseline</label>
                <select class="br-sc-select" id="br-sc-draft-select" aria-label="Load from saved drafts or history">
                  <option value="">Load saved brief...</option>
                </select>
              </div>
              <textarea
                id="br-sc-orig-input"
                class="br-sc-textarea"
                placeholder="Paste the original agreed scope (e.g., 5-page website, contact form, mobile-friendly design for ₹30,000)..."
              ></textarea>
            </div>

            <div class="br-sc-field">
              <div class="br-sc-label-row">
                <label class="br-sc-label" for="br-sc-new-input">New Client Message / Request</label>
              </div>
              <textarea
                id="br-sc-new-input"
                class="br-sc-textarea"
                placeholder="Paste the client's follow-up request (e.g., Can we also add user login, payment integration, and an admin dashboard?)..."
              ></textarea>
            </div>
          </div>

          <div class="br-sc-action-row">
            <div class="br-sc-btn-group">
              <button type="button" class="br-sc-btn-primary" id="br-sc-analyze-btn">Analyze Scope Impact</button>
              <button type="button" class="br-sc-btn-secondary" id="br-sc-clear-btn">Clear</button>
            </div>
            <span style="font-size:12px;color:#78716c;">100% Local · Repeatable Rule Engine</span>
          </div>

          <div class="br-sc-error" id="br-sc-error" hidden></div>

          <div class="br-sc-results" id="br-sc-results" hidden></div>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    const origInput = backdrop.querySelector("#br-sc-orig-input");
    const newInput = backdrop.querySelector("#br-sc-new-input");
    const draftSelect = backdrop.querySelector("#br-sc-draft-select");
    const analyzeBtn = backdrop.querySelector("#br-sc-analyze-btn");
    const clearBtn = backdrop.querySelector("#br-sc-clear-btn");
    const demoBtn = backdrop.querySelector("#br-sc-demo-btn");
    const closeBtn = backdrop.querySelector("#br-sc-close-btn");
    const errorBox = backdrop.querySelector("#br-sc-error");
    const resultsBox = backdrop.querySelector("#br-sc-results");

    let savedBaselines = [];
    let lastAnalysis = null;
    let currentTone = "polite";

    function populateBaselineDropdown() {
      savedBaselines = collectSavedBaselines();
      draftSelect.innerHTML = '<option value="">Load saved brief...</option>';
      savedBaselines.forEach((item, idx) => {
        const opt = document.createElement("option");
        opt.value = String(idx);
        opt.textContent = item.label;
        draftSelect.appendChild(opt);
      });
    }

    function openModal() {
      populateBaselineDropdown();
      const mainChat = document.getElementById("chat-input");
      if (!origInput.value.trim() && mainChat && mainChat.value.trim().length > 15) {
        origInput.value = mainChat.value.trim();
      }
      backdrop.hidden = false;
      setTimeout(() => {
        (origInput.value.trim() ? newInput : origInput).focus();
      }, 40);
    }

    function closeModal() {
      backdrop.hidden = true;
    }

    function renderAnalysis(analysis) {
      lastAnalysis = analysis;
      const bannerClass =
        analysis.severity === "clean"
          ? "is-clean"
          : analysis.severity === "minor"
          ? "is-minor"
          : "";

      const origListHtml = analysis.originalSummary
        .map((line) => `<li><span>✓ ${escapeHtml(line)}</span></li>`)
        .join("");

      const newListHtml =
        analysis.added.length > 0
          ? analysis.added
              .map((item) => {
                const tagClass =
                  item.tier === "high"
                    ? "br-sc-tag-high"
                    : item.tier === "medium"
                    ? "br-sc-tag-medium"
                    : "br-sc-tag-minor";
                const tagText =
                  item.tier === "high"
                    ? "High Impact"
                    : item.tier === "medium"
                    ? "Medium Impact"
                    : "Minor";
                return `<li><span>+ ${escapeHtml(item.label)}</span><span class="br-sc-tag ${tagClass}">${tagText}</span></li>`;
              })
              .join("")
          : `<li><span style="color:#1f6b45;">No out-of-scope additions detected.</span></li>`;

      const overlapNote =
        analysis.overlapping.length > 0
          ? `<div style="margin-top:8px;font-size:12px;color:#57534e;">Already in original scope: ${escapeHtml(
              analysis.overlapping.map((o) => o.label).join(", ")
            )}</div>`
          : "";

      resultsBox.innerHTML = `
        <div class="br-sc-banner ${bannerClass}">
          <div>
            <div class="br-sc-banner-title">${
              analysis.severity === "clean" ? "✓ " : "🚨 "
            }${escapeHtml(analysis.headline)}</div>
            <div class="br-sc-banner-sub">${
              analysis.added.length > 0
                ? `${analysis.added.length} newly requested requirement${
                    analysis.added.length > 1 ? "s extend" : " extends"
                  } beyond the original baseline.`
                : "The new message aligns with your original agreement."
            }</div>
          </div>
          <span class="br-sc-badge">${escapeHtml(analysis.badge)}</span>
        </div>

        <div class="br-sc-compare-grid">
          <div class="br-sc-card">
            <h3>Original Agreement${analysis.origBudget ? ` (${escapeHtml(analysis.origBudget)})` : ""}</h3>
            <ul class="br-sc-list">${origListHtml}</ul>
          </div>
          <div class="br-sc-card is-new">
            <h3>Newly Requested (Out of Scope)</h3>
            <ul class="br-sc-list">${newListHtml}</ul>
            ${overlapNote}
          </div>
        </div>

        <div class="br-sc-impact-grid">
          <div class="br-sc-impact-box">
            <div class="br-sc-impact-k">Scope</div>
            <div class="br-sc-impact-v is-${analysis.impact.scope.level}">${escapeHtml(analysis.impact.scope.text)}</div>
          </div>
          <div class="br-sc-impact-box">
            <div class="br-sc-impact-k">Complexity</div>
            <div class="br-sc-impact-v is-${analysis.impact.complexity.level}">${escapeHtml(analysis.impact.complexity.text)}</div>
          </div>
          <div class="br-sc-impact-box">
            <div class="br-sc-impact-k">Timeline</div>
            <div class="br-sc-impact-v is-${analysis.impact.timeline.level}">${escapeHtml(analysis.impact.timeline.text)}</div>
          </div>
          <div class="br-sc-impact-box">
            <div class="br-sc-impact-k">Budget</div>
            <div class="br-sc-impact-v is-${analysis.impact.budget.level}">${escapeHtml(analysis.impact.budget.text)}</div>
          </div>
        </div>

        <div class="br-sc-btn-group">
          <button type="button" class="br-sc-btn-accent" id="br-sc-gen-req-btn">✨ Generate Scope Change Request</button>
        </div>

        <div class="br-sc-composer" id="br-sc-composer" hidden>
          <div class="br-sc-composer-head">
            <strong style="font-size:13px;color:#1c1b18;">Client Scope Change Request (Editable)</strong>
            <div class="br-sc-tone-pills">
              <button type="button" class="br-sc-tone is-active" data-tone="polite">Polite</button>
              <button type="button" class="br-sc-tone" data-tone="firm">Firm Boundary</button>
              <button type="button" class="br-sc-tone" data-tone="detailed">With Impact Breakdown</button>
            </div>
          </div>
          <textarea class="br-sc-msg-area" id="br-sc-msg-area"></textarea>
          <div class="br-sc-btn-group">
            <button type="button" class="br-sc-btn-primary" id="br-sc-copy-msg-btn">Copy Message</button>
            <button type="button" class="br-sc-btn-secondary" id="br-sc-send-followup-btn">Use in Follow-up Box</button>
          </div>
        </div>
      `;

      resultsBox.hidden = false;

      const genBtn = resultsBox.querySelector("#br-sc-gen-req-btn");
      const composer = resultsBox.querySelector("#br-sc-composer");
      const msgArea = resultsBox.querySelector("#br-sc-msg-area");
      const copyBtn = resultsBox.querySelector("#br-sc-copy-msg-btn");
      const sendFollowupBtn = resultsBox.querySelector("#br-sc-send-followup-btn");
      const toneBtns = resultsBox.querySelectorAll(".br-sc-tone");

      genBtn.addEventListener("click", () => {
        currentTone = "polite";
        toneBtns.forEach((b) =>
          b.classList.toggle("is-active", b.dataset.tone === currentTone)
        );
        msgArea.value = buildScopeChangeMessage(lastAnalysis, currentTone);
        composer.hidden = false;
        composer.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });

      toneBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          currentTone = btn.dataset.tone;
          toneBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
          msgArea.value = buildScopeChangeMessage(lastAnalysis, currentTone);
        });
      });

      copyBtn.addEventListener("click", () => {
        const text = msgArea.value.trim();
        if (!text) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => {
            showToast("Scope change request copied!");
          });
        } else {
          msgArea.select();
          document.execCommand("copy");
          showToast("Scope change request copied!");
        }
      });

      sendFollowupBtn.addEventListener("click", () => {
        const followupEl = document.getElementById("followup-output");
        if (followupEl && msgArea.value.trim()) {
          followupEl.value = msgArea.value.trim();
          followupEl.dispatchEvent(new Event("input", { bubbles: true }));
          const copyFollowBtn = document.getElementById("copy-followup-btn");
          if (copyFollowBtn) copyFollowBtn.disabled = false;
          showToast("Added to Client Follow-up Questions box!");
          closeModal();
        }
      });
    }

    function runAnalysis() {
      const orig = origInput.value.trim();
      const next = newInput.value.trim();
      errorBox.hidden = true;

      if (orig.length < 10 || next.length < 6) {
        errorBox.textContent =
          "Please enter both the Original Agreement and the New Client Message (or click 'Try ₹30k Demo' above).";
        errorBox.hidden = false;
        resultsBox.hidden = true;
        return;
      }

      if (/^(hi+|hey+|hello+|ok+|thanks?)[!.,\s]*$/i.test(next)) {
        errorBox.textContent =
          "The new message looks like a greeting with no new feature requests. Paste the client's actual change request.";
        errorBox.hidden = false;
        resultsBox.hidden = true;
        return;
      }

      const analysis = analyzeScopeCreep(orig, next);
      renderAnalysis(analysis);
    }

    // Event bindings
    triggerBtn.addEventListener("click", openModal);
    closeBtn.addEventListener("click", closeModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !backdrop.hidden) closeModal();
    });

    draftSelect.addEventListener("change", () => {
      const idx = parseInt(draftSelect.value, 10);
      if (!isNaN(idx) && savedBaselines[idx]) {
        origInput.value = savedBaselines[idx].text;
      }
    });

    analyzeBtn.addEventListener("click", runAnalysis);

    clearBtn.addEventListener("click", () => {
      origInput.value = "";
      newInput.value = "";
      draftSelect.value = "";
      errorBox.hidden = true;
      resultsBox.hidden = true;
      origInput.focus();
    });

    demoBtn.addEventListener("click", () => {
      origInput.value = DEMO_ORIGINAL;
      newInput.value = DEMO_NEW_REQUEST;
      runAnalysis();
    });

    // Toolbar mount + watch for readiness badge insertion
    placeTriggerButton();
    const observer = new MutationObserver(placeTriggerButton);
    observer.observe(toolbar, { childList: true });
    setTimeout(placeTriggerButton, 250);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initScopeCreepDetector);
  } else {
    initScopeCreepDetector();
  }
})();
