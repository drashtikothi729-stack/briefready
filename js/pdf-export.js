/* BriefReady — 100% Local, Zero-Dependency 2-Page Structured PDF Exporter */
(function () {
  if (window.__brPdfExportInit) return;
  window.__brPdfExportInit = true;

  let isExporting = false;

  // PDF standard Helvetica font ke liye clean ASCII sanitizer
  function toPdfSafeText(str) {
    return String(str || "")
      .replace(/₹/g, "Rs. ")
      .replace(/[—–]/g, " - ")
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/…/g, "...")
      .replace(/·/g, " | ")
      .replace(/[•▪◦]/g, "- ")
      .replace(/[✓✔]/g, "[OK] ")
      .replace(/▲/g, "[!] ")
      .replace(/■/g, "[X] ")
      .replace(/\t/g, "  ")
      .replace(/[^\x20-\x7E\n]/g, "")
      .replace(/[ ]{2,}/g, " ");
  }

  function escapePdfString(str) {
    return str
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");
  }

  function estimateCharWidth(ch, fontSize, isBold) {
    const scale = isBold ? 1.07 : 1.0;
    if (ch === " ") return fontSize * 0.28 * scale;
    if ("ilI1.,;:'|!()[]".includes(ch)) return fontSize * 0.28 * scale;
    if ("fjrt-".includes(ch)) return fontSize * 0.36 * scale;
    if ("mwMW@#%&".includes(ch)) return fontSize * 0.82 * scale;
    if (ch >= "A" && ch <= "Z") return fontSize * 0.66 * scale;
    if (ch >= "0" && ch <= "9") return fontSize * 0.56 * scale;
    return fontSize * 0.53 * scale;
  }

  function estimateTextWidth(text, fontSize, isBold) {
    let w = 0;
    for (let i = 0; i < text.length; i++) {
      w += estimateCharWidth(text[i], fontSize, isBold);
    }
    return w;
  }

  function wrapParagraph(text, maxWidth, fontSize, isBold) {
    const clean = toPdfSafeText(text).trim();
    if (!clean) return [];

    const words = clean.split(/\s+/);
    const lines = [];
    let current = "";

    for (const word of words) {
      const candidate = current ? current + " " + word : word;
      if (estimateTextWidth(candidate, fontSize, isBold) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (estimateTextWidth(word, fontSize, isBold) > maxWidth) {
          let chunk = "";
          for (let i = 0; i < word.length; i++) {
            const next = chunk + word[i];
            if (estimateTextWidth(next, fontSize, isBold) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = word[i];
            } else {
              chunk = next;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function createPdfDoc() {
    const PAGE_W = 595.28; // A4 width (pt)
    const PAGE_H = 841.89; // A4 height (pt)
    const MARGIN_X = 42;
    const TOP_Y = PAGE_H - 42;
    const BOTTOM_Y = 52;
    const CONTENT_W = PAGE_W - MARGIN_X * 2;

    const pages = [];
    let cmds = [];
    let y = TOP_Y;

    function n(val) {
      return Number(val).toFixed(2);
    }

    function newPage() {
      cmds = [];
      pages.push(cmds);
      y = TOP_Y;
    }

    function ensureSpace(heightNeeded) {
      if (y - heightNeeded < BOTTOM_Y) {
        newPage();
        return true;
      }
      return false;
    }

    function drawRect(x, topY, w, h, fillRgb, strokeRgb, lineWidth) {
      const bottomY = topY - h;
      cmds.push("q");
      if (fillRgb) cmds.push(`${fillRgb} rg`);
      if (strokeRgb) {
        cmds.push(`${strokeRgb} RG`);
        cmds.push(`${n(lineWidth || 0.75)} w`);
      }
      const op = fillRgb && strokeRgb ? "B" : fillRgb ? "f" : "S";
      cmds.push(`${n(x)} ${n(bottomY)} ${n(w)} ${n(h)} re ${op}`);
      cmds.push("Q");
    }

    function drawCircle(cx, cy, r, fillRgb, strokeRgb, lineWidth) {
      const k = 0.55228475 * r;
      cmds.push("q");
      if (fillRgb) cmds.push(`${fillRgb} rg`);
      if (strokeRgb) {
        cmds.push(`${strokeRgb} RG`);
        cmds.push(`${n(lineWidth || 1)} w`);
      }
      cmds.push(`${n(cx + r)} ${n(cy)} m`);
      cmds.push(`${n(cx + r)} ${n(cy + k)} ${n(cx + k)} ${n(cy + r)} ${n(cx)} ${n(cy + r)} c`);
      cmds.push(`${n(cx - k)} ${n(cy + r)} ${n(cx - r)} ${n(cy + k)} ${n(cx - r)} ${n(cy)} c`);
      cmds.push(`${n(cx - r)} ${n(cy - k)} ${n(cx - k)} ${n(cy - r)} ${n(cx)} ${n(cy - r)} c`);
      cmds.push(`${n(cx + k)} ${n(cy - r)} ${n(cx + r)} ${n(cy - k)} ${n(cx + r)} ${n(cy)} c`);
      const op = fillRgb && strokeRgb ? "B" : fillRgb ? "f" : "S";
      cmds.push(op);
      cmds.push("Q");
    }

    function drawLine(x1, y1, x2, y2, strokeRgb, lineWidth) {
      cmds.push("q");
      cmds.push(`${strokeRgb} RG`);
      cmds.push(`${n(lineWidth || 0.8)} w`);
      cmds.push("1 J");
      cmds.push(`${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S`);
      cmds.push("Q");
    }

    function drawText(text, x, baselineY, fontSize, isBold, colorRgb) {
      const safe = escapePdfString(toPdfSafeText(text).replace(/\n/g, " "));
      const font = isBold ? "/F2" : "/F1";
      cmds.push(
        `BT ${font} ${n(fontSize)} Tf ${colorRgb || "0.11 0.11 0.09"} rg ${n(x)} ${n(baselineY)} Td (${safe}) Tj ET`
      );
    }

    function drawRightText(text, rightX, baselineY, fontSize, isBold, colorRgb) {
      const clean = toPdfSafeText(text).replace(/\n/g, " ");
      const width = estimateTextWidth(clean, fontSize, isBold);
      drawText(clean, rightX - width, baselineY, fontSize, isBold, colorRgb);
    }

    // BriefReady Vector Logo (matching index.html SVG badge)
    function drawBriefReadyLogo(x, topY, size) {
      const s = size / 24;
      const px = (vx) => x + vx * s;
      const py = (vy) => topY - vy * s;

      // Warm square icon background
      drawRect(x, topY, size, size, "0.95 0.93 0.89", "0.85 0.82 0.76", 0.8);

      // Document outline
      drawRect(px(4.5), py(3.5), 12.5 * s, 16 * s, "1 1 1", "0.36 0.31 0.25", 1.15);

      // 3 document lines
      drawLine(px(7.5), py(8), px(13.5), py(8), "0.36 0.31 0.25", 1.1);
      drawLine(px(7.5), py(11.3), px(13.5), py(11.3), "0.36 0.31 0.25", 1.1);
      drawLine(px(7.5), py(14.6), px(11.2), py(14.6), "0.36 0.31 0.25", 1.1);

      // Bottom-right checkmark badge circle
      drawCircle(px(17.2), py(17.2), 4.1 * s, "0.95 0.93 0.89", "0.36 0.31 0.25", 1.0);

      // Green checkmark
      cmds.push("q 0.18 0.42 0.31 RG 1.35 w 1 J 1 j");
      cmds.push(
        `${n(px(15.5))} ${n(py(17.3))} m ${n(px(16.7))} ${n(py(18.5))} l ${n(px(19.0))} ${n(py(15.9))} l S`
      );
      cmds.push("Q");
    }

    function buildBlob() {
      const totalPages = pages.length;
      for (let i = 0; i < totalPages; i++) {
        const pCmds = pages[i];
        pCmds.push("q 0.86 0.84 0.79 RG 0.65 w 42.00 36.00 m 553.28 36.00 l S Q");
        const leftText = escapePdfString(
          "BriefReady  |  100% Local Freelancer Diagnostic Report"
        );
        const rightText = escapePdfString(`Page ${i + 1} of ${totalPages}`);
        pCmds.push(
          `BT /F1 8.20 Tf 0.45 0.43 0.39 rg 42.00 23.00 Td (${leftText}) Tj ET`
        );
        pCmds.push(
          `BT /F1 8.20 Tf 0.45 0.43 0.39 rg 503.00 23.00 Td (${rightText}) Tj ET`
        );
      }

      const encoder = new TextEncoder();
      const objects = [];
      const pageObjIds = [];

      objects.push("<< /Type /Catalog /Pages 2 0 R >>");
      objects.push("");
      objects.push(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
      );
      objects.push(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
      );

      for (let i = 0; i < pages.length; i++) {
        const contentStream = pages[i].join("\n") + "\n";
        const contentBytes = encoder.encode(contentStream).length;
        const contentId = objects.length + 1;
        objects.push(
          `<< /Length ${contentBytes} >>\nstream\n${contentStream}endstream`
        );
        const pageId = objects.length + 1;
        pageObjIds.push(pageId);
        objects.push(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(PAGE_W)} ${n(PAGE_H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`
        );
      }

      objects[1] = `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjIds.length} >>`;

      const header = "%PDF-1.4\n";
      const chunks = [encoder.encode(header)];
      let offset = chunks[0].length;
      const offsets = [0];

      for (let i = 0; i < objects.length; i++) {
        offsets.push(offset);
        const block = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
        const bytes = encoder.encode(block);
        chunks.push(bytes);
        offset += bytes.length;
      }

      const xrefOffset = offset;
      let trailer = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
      for (let i = 1; i < offsets.length; i++) {
        trailer += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
      }
      trailer += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
      chunks.push(encoder.encode(trailer));

      return new Blob(chunks, { type: "application/pdf" });
    }

    newPage();

    return {
      PAGE_W,
      PAGE_H,
      MARGIN_X,
      CONTENT_W,
      TOP_Y,
      BOTTOM_Y,
      getY: () => y,
      setY: (val) => {
        y = val;
      },
      newPage,
      ensureSpace,
      drawRect,
      drawCircle,
      drawLine,
      drawText,
      drawRightText,
      drawBriefReadyLogo,
      buildBlob,
    };
  }

  function extractLinesFromNode(node, out) {
    if (!node) return;
    if (node.nodeType === Node.TEXT_NODE) {
      const t = node.textContent.replace(/\s+/g, " ").trim();
      if (t) out.push(t);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const tag = node.tagName.toUpperCase();
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "SVG" || tag === "BUTTON") return;

    if (tag === "TEXTAREA" || tag === "INPUT") {
      const val = (node.value || "").trim();
      if (val) {
        val.split(/\n+/).forEach((l) => {
          if (l.trim()) out.push(l.trim());
        });
      }
      return;
    }

    if (tag === "LI") {
      const txt = node.textContent.replace(/\s+/g, " ").trim();
      if (txt) out.push("- " + txt);
      return;
    }

    const isLeafBlock =
      ["P", "H3", "H4", "H5", "H6", "STRONG"].includes(tag) &&
      !node.querySelector("p, div, ul, ol, li, h3, h4, h5, h6");

    if (isLeafBlock) {
      const txt = node.textContent.replace(/\s+/g, " ").trim();
      if (txt) out.push(txt);
      return;
    }

    const children = Array.from(node.childNodes);
    if (children.length === 0) return;

    let inlineBuf = [];
    for (const child of children) {
      const isBlock =
        child.nodeType === Node.ELEMENT_NODE &&
        [
          "DIV",
          "P",
          "SECTION",
          "ARTICLE",
          "UL",
          "OL",
          "LI",
          "H1",
          "H2",
          "H3",
          "H4",
          "H5",
          "H6",
          "HEADER",
          "BR",
        ].includes(child.tagName.toUpperCase());

      if (isBlock) {
        if (inlineBuf.length) {
          const joined = inlineBuf.join(" ").replace(/\s+/g, " ").trim();
          if (joined) out.push(joined);
          inlineBuf = [];
        }
        if (child.tagName.toUpperCase() !== "BR") {
          extractLinesFromNode(child, out);
        }
      } else {
        const txt = child.textContent.replace(/\s+/g, " ").trim();
        if (txt) inlineBuf.push(txt);
      }
    }
    if (inlineBuf.length) {
      const joined = inlineBuf.join(" ").replace(/\s+/g, " ").trim();
      if (joined) out.push(joined);
    }
  }

  function titleCase(str) {
    return str
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }

  function inferProjectName(rawChat, coreText) {
    const combined = `${coreText} ${rawChat}`.toLowerCase();

    const typeMatch = coreText.match(/project type\s*:\s*([a-z0-9\s/-]+)/i);
    let baseType = typeMatch ? typeMatch[1].split(/[.,(]/)[0].trim() : "";

    if (!baseType) {
      const typeHints = [
        [/shopify|e-?commerce|online store/i, "E-Commerce Website"],
        [/mobile app|android|ios/i, "Mobile App"],
        [/saas|dashboard|erp|crm|portal/i, "Web Application & Portal"],
        [/landing page/i, "Landing Page"],
        [/website|web app|site|redesign/i, "Website Project"],
        [/youtube|reel|reels|video/i, "Video & Reels Production"],
        [/logo|branding|brand identity|menu card/i, "Brand Identity & Design"],
        [/social media|marketing|ads|seo/i, "Digital Marketing Campaign"],
      ];
      for (const [rx, label] of typeHints) {
        if (rx.test(combined)) {
          baseType = label;
          break;
        }
      }
    }

    const industryHints = [
      [/bakery|cake/i, "Bakery"],
      [/jewellery|jewelry/i, "Jewellery Brand"],
      [/home decor|furniture|modular kitchen/i, "Home Decor & D2C"],
      [/gym|fitness/i, "Fitness & Gym"],
      [/cafe|coffee|restaurant/i, "Cafe & Hospitality"],
      [/logistics|delivery/i, "Logistics"],
      [/gaming/i, "Gaming Channel"],
      [/fashion|clothing|apparel/i, "Fashion Brand"],
      [/real estate|property/i, "Real Estate"],
      [/clinic|health|medical|dental/i, "Healthcare"],
      [/education|coaching|edtech/i, "Education"],
      [/startup|d2c/i, "D2C / Startup"],
    ];

    let domain = "";
    for (const [rx, label] of industryHints) {
      if (rx.test(combined)) {
        domain = label;
        break;
      }
    }

    const cleanBase = baseType ? titleCase(baseType) : "Client Project";
    if (domain && !cleanBase.toLowerCase().includes(domain.toLowerCase())) {
      return `${domain} - ${cleanBase} Brief`;
    }
    return `${cleanBase} - Project Brief`;
  }

  function extractClientInfo(rawChat, metaTimeline, metaBudget) {
    const text = rawChat || "";

    // 1. Client / Organization cue
    let clientContext = "Direct Client Inquiry";
    const orgHints = [
      [/family-run|established.*business/i, "Established Business / D2C Brand"],
      [/jewellery brand|jewelry brand/i, "Jewellery Brand"],
      [/bakery/i, "Local Bakery Business"],
      [/gym chain/i, "Fitness / Gym Chain"],
      [/coffee cafe|cafe/i, "Specialty Cafe"],
      [/gaming youtube channel/i, "Content Creator (YouTube / IG)"],
      [/startup/i, "Startup Founder / Team"],
      [/agency/i, "Agency Partner"],
      [/company|accounts department|managing director/i, "Company / Business Team"],
    ];
    for (const [rx, label] of orgHints) {
      if (rx.test(text)) {
        clientContext = label;
        break;
      }
    }

    // 2. Location / Timezone
    const locations = [];
    const locRegex =
      /\b(Pune|Nagpur|Mumbai|Bengaluru|Bangalore|Delhi|NCR|Jaipur|Indore|Hyderabad|Chennai|Kolkata|Ahmedabad|Surat|Noida|Gurgaon|India|US|USA|UK|EST|PST|IST|GMT)\b/gi;
    let m;
    while ((m = locRegex.exec(text)) !== null) {
      const val = m[1].toUpperCase() === "US" || m[1].length <= 3 ? m[1].toUpperCase() : titleCase(m[1]);
      if (!locations.includes(val)) locations.push(val);
      if (locations.length >= 3) break;
    }
    const locationStr = locations.length
      ? locations.join(", ")
      : "Not specified (confirm timezone)";

    // 3. Budget figure or status
    const budgetMatches = text.match(/(?:₹|rs\.?|\$|usd|inr)\s*[\d,.]+(?:\s*(?:k|lakh|lakhs|cr|m))?|\b\d+\s?k\b/gi);
    const budgetStr = budgetMatches && budgetMatches.length
      ? `${toPdfSafeText(budgetMatches[0]).trim()} (${metaBudget || "Noted"})`
      : metaBudget || "Not specified";

    // 4. Channel / Communication cue
    let channelStr = "Direct Message / Raw Chat";
    if (/whatsapp/i.test(text)) channelStr = "WhatsApp / Chat Inquiry";
    else if (/email|mail/i.test(text)) channelStr = "Email Inquiry";
    else if (/upwork|fiverr|freelancer/i.test(text)) channelStr = "Freelance Platform Inquiry";
    else if (/reference|cousin|referred/i.test(text)) channelStr = "Referral Inquiry";

    return {
      clientContext,
      locationStr,
      timelineStr: metaTimeline || "Pending confirmation",
      budgetStr,
      channelStr,
    };
  }

  function computeReadiness(confirmedCount, unclearCount, missingCount, timelineTitle, budgetTitle) {
    const total = confirmedCount + unclearCount + missingCount;
    const tlLow = (timelineTitle || "").toLowerCase();
    const bgLow = (budgetTitle || "").toLowerCase();

    const timelineClear =
      tlLow && !tlLow.includes("missing") && !tlLow.includes("pending") && !tlLow.includes("unclear");
    const budgetClear =
      bgLow && !bgLow.includes("missing") && !bgLow.includes("pending") && !bgLow.includes("unclear");

    const baseScore =
      total > 0 ? ((confirmedCount * 1.0 + unclearCount * 0.35) / total) * 80 : 20;
    const metaBonus = (timelineClear ? 10 : 0) + (budgetClear ? 10 : 0);
    const score = Math.round(Math.max(10, Math.min(100, baseScore + metaBonus)));

    let label = "High Scope Risk - Clarify Before Quoting";
    let color = "0.72 0.19 0.19"; // red
    let softBg = "0.99 0.93 0.93";

    if (score >= 75) {
      label = "Ready to Quote & Kick Off";
      color = "0.18 0.42 0.31"; // green
      softBg = "0.93 0.97 0.95";
    } else if (score >= 45) {
      label = "Partially Ready - Needs Clarification";
      color = "0.71 0.45 0.07"; // amber
      softBg = "0.99 0.96 0.90";
    }

    return { score, label, color, softBg };
  }

  function readBriefData() {
    const getTxt = (id) => {
      const el = document.getElementById(id);
      return el ? el.textContent.trim() : "";
    };

    const rawChatEl = document.getElementById("chat-input");
    const rawChat = rawChatEl ? rawChatEl.value.trim() : "";

    const metaTimelineTitle = getTxt("meta-timeline-title");
    const metaTimelineSub = getTxt("meta-timeline-sub");
    const metaBudgetTitle = getTxt("meta-budget-title");
    const metaBudgetSub = getTxt("meta-budget-sub");

    const sumConfirmed = parseInt(getTxt("sum-confirmed"), 10) || 0;
    const sumUnclear = parseInt(getTxt("sum-unclear"), 10) || 0;
    const sumMissing = parseInt(getTxt("sum-missing"), 10) || 0;

    const confirmedSections = [];
    const unclearSections = [];
    const missingSections = [];
    const techSections = [];

    let coreText = "";
    const container = document.getElementById("brief-sections");
    if (container) {
      const cards = Array.from(container.children).filter(
        (el) => !el.classList.contains("empty-brief-msg")
      );

      for (const card of cards) {
        const clone = card.cloneNode(true);
        const origTas = card.querySelectorAll("textarea");
        const cloneTas = clone.querySelectorAll("textarea");
        origTas.forEach((ta, idx) => {
          if (cloneTas[idx]) cloneTas[idx].value = ta.value;
        });

        let badge = "";
        const badgeEl = clone.querySelector(
          "[class*='badge'], [class*='status-pill'], [class*='section-status'], [class*='tag']"
        );
        if (badgeEl) {
          badge = badgeEl.textContent.replace(/\s+/g, " ").trim();
          badgeEl.remove();
        }

        let title = "";
        const titleEl = clone.querySelector("h2, h3, h4, .section-title, .brief-section-title");
        if (titleEl) {
          title = titleEl.textContent.replace(/\s+/g, " ").trim();
          titleEl.remove();
        }

        const rawLines = [];
        extractLinesFromNode(clone, rawLines);

        const lines = [];
        for (const l of rawLines) {
          if (l && l !== badge && l !== title && lines[lines.length - 1] !== l) {
            lines.push(l);
          }
        }

        if (/project core/i.test(title) && lines.length) {
          coreText = lines.join(" ");
        }

        const badgeLow = badge.toLowerCase();
        const titleLow = title.toLowerCase();
        const item = { badge, title: title || "Project Requirement", lines };

        if (
          badgeLow.includes("tech") ||
          titleLow.includes("technical stack") ||
          titleLow.includes("implied modules")
        ) {
          techSections.push(item);
        } else if (badgeLow.includes("confirm")) {
          confirmedSections.push(item);
        } else if (badgeLow.includes("missing")) {
          missingSections.push(item);
        } else if (badgeLow.includes("unclear")) {
          unclearSections.push(item);
        } else {
          unclearSections.push(item);
        }
      }
    }

    const checklist = [];
    const checklistWrap = document.getElementById("checklist-wrap");
    if (checklistWrap && !checklistWrap.hidden) {
      checklistWrap.querySelectorAll("#brief-checklist li").forEach((li) => {
        const cb = li.querySelector("input[type='checkbox']");
        const txt = li.textContent.replace(/\s+/g, " ").trim();
        if (txt) checklist.push({ done: Boolean(cb && cb.checked), text: txt });
      });
    }

    // Agar checklist empty ho toh smart default next steps add karein
    if (checklist.length === 0) {
      if (missingSections.length || unclearSections.length) {
        checklist.push({
          done: false,
          text: "Send the follow-up clarification questions to the client before locking a quote.",
        });
      }
      checklist.push({
        done: false,
        text: "Confirm exact deliverables, revision limits, and milestone payment terms in writing.",
      });
      checklist.push({
        done: false,
        text: "Collect advance payment and brand assets before kicking off execution.",
      });
    }

    const followupEl = document.getElementById("followup-output");
    const followupText = followupEl ? followupEl.value.trim() : "";

    const projectName = inferProjectName(rawChat, coreText);
    const clientInfo = extractClientInfo(
      rawChat,
      `${metaTimelineTitle}${metaTimelineSub ? " - " + metaTimelineSub : ""}`,
      metaBudgetTitle
    );

    const readiness = computeReadiness(
      sumConfirmed,
      sumUnclear,
      sumMissing,
      metaTimelineTitle,
      metaBudgetTitle
    );

    // Executive summary banana
    const summaryParts = [];
    if (coreText) {
      summaryParts.push(coreText);
    } else if (confirmedSections.length && confirmedSections[0].lines.length) {
      summaryParts.push(confirmedSections[0].lines[0]);
    } else {
      summaryParts.push(
        "Client inquiry analyzed locally to separate confirmed project requirements from vague or missing scope items."
      );
    }
    summaryParts.push(
      `Diagnostic snapshot: ${sumConfirmed} confirmed, ${sumUnclear} unclear, and ${sumMissing} missing scope areas (${readiness.score}% requirement readiness).`
    );

    return {
      projectName,
      clientInfo,
      projectSummary: summaryParts.join(" "),
      readiness,
      counts: { confirmed: sumConfirmed, unclear: sumUnclear, missing: sumMissing },
      confirmedSections,
      unclearSections,
      missingSections,
      techSections,
      followupText,
      checklist,
    };
  }

  function showExportToast(msg) {
    const toast = document.getElementById("toast");
    if (toast) {
      toast.textContent = msg;
      toast.classList.add("show", "is-visible");
      clearTimeout(toast.__brTimer);
      toast.__brTimer = setTimeout(() => {
        toast.classList.remove("show", "is-visible");
      }, 2600);
      return;
    }
    const el = document.createElement("div");
    el.textContent = msg;
    Object.assign(el.style, {
      position: "fixed",
      bottom: "24px",
      left: "50%",
      transform: "translateX(-50%)",
      background: "#1c1b18",
      color: "#ffffff",
      padding: "10px 18px",
      borderRadius: "8px",
      fontSize: "13px",
      zIndex: "99999",
    });
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }

  function drawSectionLabel(pdf, text, x) {
    pdf.drawText(text, x, pdf.getY() - 9, 8.8, true, "0.42 0.40 0.36");
    pdf.setY(pdf.getY() - 16);
  }

  function drawRequirementGroup(pdf, heading, items, accentRgb, softBgRgb, emptyFallback) {
    const X = pdf.MARGIN_X;
    const W = pdf.CONTENT_W;

    pdf.ensureSpace(58);
    // Group header pill line
    pdf.drawRect(X, pdf.getY(), 4, 15, accentRgb, null, 0);
    pdf.drawText(heading, X + 11, pdf.getY() - 11, 11, true, "0.11 0.11 0.09");
    pdf.setY(pdf.getY() - 22);

    if (!items || items.length === 0) {
      pdf.ensureSpace(34);
      const boxH = 28;
      pdf.drawRect(X, pdf.getY(), W, boxH, "0.98 0.97 0.95", "0.88 0.86 0.82", 0.6);
      pdf.drawText(emptyFallback, X + 12, pdf.getY() - 17, 9.2, false, "0.45 0.43 0.39");
      pdf.setY(pdf.getY() - boxH - 12);
      return;
    }

    for (const item of items) {
      const textW = W - 26;
      const wrappedBlocks = [];

      for (const rawLine of item.lines) {
        const isUpperLabel =
          rawLine === rawLine.toUpperCase() &&
          rawLine.length <= 44 &&
          /[A-Z]/.test(rawLine);
        const fSize = isUpperLabel ? 8.3 : 9.4;
        const wLines = wrapParagraph(rawLine, textW, fSize, isUpperLabel);
        wrappedBlocks.push({ lines: wLines, fontSize: fSize, isBold: isUpperLabel });
      }

      let bodyH = 0;
      wrappedBlocks.forEach((b) => {
        if (b.isBold) bodyH += 3;
        bodyH += b.lines.length * (b.fontSize + 3.8) + 3;
      });

      const titleText = item.badge ? `${item.title}  (${item.badge})` : item.title;
      const titleLines = wrapParagraph(titleText, textW, 10.2, true);
      const cardH = 12 + titleLines.length * 13.5 + Math.max(10, bodyH) + 8;

      if (cardH <= 580) {
        pdf.ensureSpace(cardH + 10);
        const cTop = pdf.getY();
        pdf.drawRect(X, cTop, W, cardH, "1 1 1", "0.86 0.84 0.79", 0.7);
        pdf.drawRect(X, cTop, 3.5, cardH, accentRgb, null, 0);

        let cy = cTop - 16;
        for (const tl of titleLines) {
          pdf.drawText(tl, X + 13, cy, 10.2, true, "0.11 0.11 0.09");
          cy -= 13.5;
        }
        cy -= 2;

        for (const b of wrappedBlocks) {
          if (b.isBold) cy -= 3;
          for (const line of b.lines) {
            pdf.drawText(
              line,
              X + 13,
              cy,
              b.fontSize,
              b.isBold,
              b.isBold ? "0.40 0.38 0.34" : "0.22 0.21 0.19"
            );
            cy -= b.fontSize + 3.8;
          }
          cy -= 3;
        }
        pdf.setY(cTop - cardH - 8);
      } else {
        pdf.ensureSpace(32);
        for (const tl of titleLines) {
          pdf.drawText(tl, X + 6, pdf.getY() - 12, 10.5, true, "0.11 0.11 0.09");
          pdf.setY(pdf.getY() - 14);
        }
        for (const b of wrappedBlocks) {
          for (const line of b.lines) {
            pdf.ensureSpace(15);
            pdf.drawText(line, X + 6, pdf.getY() - 10, b.fontSize, b.isBold, "0.22 0.21 0.19");
            pdf.setY(pdf.getY() - (b.fontSize + 3.8));
          }
          pdf.setY(pdf.getY() - 3);
        }
        pdf.setY(pdf.getY() - 8);
      }
    }

    pdf.setY(pdf.getY() - 6);
  }

  function generateAndDownloadPdf() {
    if (isExporting) return;

    const briefCard = document.querySelector(".brief-card");
    if (briefCard && briefCard.classList.contains("br-guard-active")) {
      showExportToast("Paste a valid client brief before exporting PDF.");
      return;
    }

    isExporting = true;

    try {
      const data = readBriefData();
      const pdf = createPdfDoc();
      const X = pdf.MARGIN_X;
      const W = pdf.CONTENT_W;

      const now = new Date();
      const dateLabel = now.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });

      /* ==============================================================
         PAGE 1: PROJECT OVERVIEW
         ============================================================== */

      // 1. BriefReady Logo & Header Bar
      const headerTop = pdf.getY();
      pdf.drawBriefReadyLogo(X, headerTop, 34);
      pdf.drawText("BriefReady", X + 44, headerTop - 14, 16, true, "0.11 0.11 0.09");
      pdf.drawText(
        "PROJECT OVERVIEW & READINESS REPORT",
        X + 44,
        headerTop - 28,
        8.5,
        true,
        "0.44 0.42 0.38"
      );
      pdf.drawRightText("PAGE 1: PROJECT OVERVIEW", X + W, headerTop - 13, 8.5, true, "0.18 0.42 0.31");
      pdf.drawRightText(`Generated ${dateLabel}`, X + W, headerTop - 27, 8.2, false, "0.45 0.43 0.39");
      pdf.drawLine(X, headerTop - 44, X + W, headerTop - 44, "0.15 0.15 0.13", 1.15);
      pdf.setY(headerTop - 56);

      // 2. Project Name Card
      const projNameLines = wrapParagraph(data.projectName, W - 28, 15, true).slice(0, 2);
      const projBoxH = 26 + projNameLines.length * 18;
      const projTop = pdf.getY();
      pdf.drawRect(X, projTop, W, projBoxH, "0.98 0.97 0.95", "0.86 0.84 0.79", 0.75);
      pdf.drawRect(X, projTop, 4, projBoxH, "0.11 0.11 0.09", null, 0);
      pdf.drawText("PROJECT NAME", X + 14, projTop - 14, 8, true, "0.45 0.43 0.39");
      let py = projTop - 32;
      for (const pl of projNameLines) {
        pdf.drawText(pl, X + 14, py, 15, true, "0.11 0.11 0.09");
        py -= 18;
      }
      pdf.setY(projTop - projBoxH - 14);

      // 3. Client Information (2x2 Grid)
      drawSectionLabel(pdf, "CLIENT INFORMATION", X);
      const infoH = 88;
      const infoTop = pdf.getY();
      pdf.drawRect(X, infoTop, W, infoH, "1 1 1", "0.86 0.84 0.79", 0.75);

      const halfW = W / 2;
      pdf.drawLine(X + halfW, infoTop - 8, X + halfW, infoTop - infoH + 8, "0.90 0.88 0.84", 0.6);
      pdf.drawLine(X + 12, infoTop - 44, X + W - 12, infoTop - 44, "0.90 0.88 0.84", 0.6);

      const clientCells = [
        { k: "CLIENT / BUSINESS", v: data.clientInfo.clientContext },
        { k: "LOCATION / TIMEZONE", v: data.clientInfo.locationStr },
        { k: "INQUIRY CHANNEL", v: data.clientInfo.channelStr },
        { k: "BUDGET / TERMS CUE", v: data.clientInfo.budgetStr },
      ];

      clientCells.forEach((cell, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cx = X + 14 + col * halfW;
        const cy = infoTop - 16 - row * 44;
        pdf.drawText(cell.k, cx, cy, 7.8, true, "0.46 0.44 0.40");
        const valLine = wrapParagraph(cell.v, halfW - 26, 9.6, true)[0] || "-";
        pdf.drawText(valLine, cx, cy - 14, 9.6, true, "0.14 0.14 0.12");
      });
      pdf.setY(infoTop - infoH - 14);

      // 4. Project Summary
      drawSectionLabel(pdf, "PROJECT SUMMARY", X);
      const summaryLines = wrapParagraph(data.projectSummary, W - 28, 9.6, false).slice(0, 5);
      const summaryH = 18 + summaryLines.length * 13.8;
      const sumTop = pdf.getY();
      pdf.drawRect(X, sumTop, W, summaryH, "0.98 0.97 0.95", "0.86 0.84 0.79", 0.75);
      let sy = sumTop - 17;
      for (const sl of summaryLines) {
        pdf.drawText(sl, X + 14, sy, 9.6, false, "0.20 0.19 0.17");
        sy -= 13.8;
      }
      pdf.setY(sumTop - summaryH - 14);

      // 5. Requirement Readiness Score (with Visual Progress Bar)
      drawSectionLabel(pdf, "REQUIREMENT READINESS SCORE", X);
      const scoreH = 82;
      const scoreTop = pdf.getY();
      pdf.drawRect(X, scoreTop, W, scoreH, "1 1 1", "0.86 0.84 0.79", 0.75);

      // Left score badge box
      pdf.drawRect(X + 12, scoreTop - 12, 86, 58, data.readiness.softBg, data.readiness.color, 0.8);
      pdf.drawText(`${data.readiness.score}%`, X + 28, scoreTop - 42, 22, true, data.readiness.color);
      pdf.drawText("READINESS", X + 31, scoreTop - 58, 7.5, true, data.readiness.color);

      // Right status, progress bar, and counts
      const barX = X + 112;
      const barW = W - 126;
      pdf.drawText(data.readiness.label, barX, scoreTop - 25, 11.2, true, "0.11 0.11 0.09");

      // Progress track + fill
      const trackTop = scoreTop - 35;
      const trackH = 10;
      pdf.drawRect(barX, trackTop, barW, trackH, "0.92 0.90 0.86", null, 0);
      const fillW = Math.max(8, (barW * data.readiness.score) / 100);
      pdf.drawRect(barX, trackTop, fillW, trackH, data.readiness.color, null, 0);

      // Counts row below progress bar
      const countsLine = `Confirmed: ${data.counts.confirmed}    |    Unclear: ${data.counts.unclear}    |    Missing: ${data.counts.missing}`;
      pdf.drawText(countsLine, barX, scoreTop - 62, 9.2, true, "0.35 0.33 0.30");
      pdf.setY(scoreTop - scoreH - 14);

      // 6. Confirmed & Unclear Requirements Snapshot (Side-by-Side, strictly fits Page 1)
      drawSectionLabel(pdf, "CONFIRMED & UNCLEAR REQUIREMENTS (SNAPSHOT)", X);
      const snapTop = pdf.getY();
      const remainingH = Math.max(120, snapTop - (pdf.BOTTOM_Y + 8));
      const colGap = 12;
      const colBoxW = (W - colGap) / 2;

      // Left column: Confirmed
      pdf.drawRect(X, snapTop, colBoxW, remainingH, "1 1 1", "0.86 0.84 0.79", 0.75);
      pdf.drawRect(X, snapTop, colBoxW, 24, "0.93 0.97 0.95", "0.86 0.84 0.79", 0.6);
      pdf.drawText(
        `CONFIRMED (${data.confirmedSections.length})`,
        X + 12,
        snapTop - 15.5,
        8.8,
        true,
        "0.18 0.42 0.31"
      );

      // Right column: Unclear
      const rightColX = X + colBoxW + colGap;
      pdf.drawRect(rightColX, snapTop, colBoxW, remainingH, "1 1 1", "0.86 0.84 0.79", 0.75);
      pdf.drawRect(rightColX, snapTop, colBoxW, 24, "0.99 0.96 0.90", "0.86 0.84 0.79", 0.6);
      pdf.drawText(
        `UNCLEAR (${data.unclearSections.length})`,
        rightColX + 12,
        snapTop - 15.5,
        8.8,
        true,
        "0.71 0.45 0.07"
      );

      function fillSnapshotColumn(items, startX, emptyMsg) {
        const innerW = colBoxW - 22;
        const bottomLimit = snapTop - remainingH + 20;
        let cy = snapTop - 38;

        if (!items.length) {
          const fallbackLines = wrapParagraph(emptyMsg, innerW, 9, false);
          for (const fl of fallbackLines) {
            if (cy < bottomLimit) break;
            pdf.drawText(fl, startX + 11, cy, 9, false, "0.46 0.44 0.40");
            cy -= 13;
          }
          return;
        }

        let truncated = false;
        for (const it of items) {
          if (cy - 14 < bottomLimit) {
            truncated = true;
            break;
          }
          const tLine = wrapParagraph(`- ${it.title}`, innerW, 9.2, true)[0];
          pdf.drawText(tLine, startX + 11, cy, 9.2, true, "0.14 0.14 0.12");
          cy -= 13;

          const previewText = it.lines.join(" ");
          const descLines = wrapParagraph(previewText, innerW - 8, 8.6, false).slice(0, 3);
          for (const dl of descLines) {
            if (cy < bottomLimit) {
              truncated = true;
              break;
            }
            pdf.drawText(dl, startX + 17, cy, 8.6, false, "0.32 0.30 0.27");
            cy -= 11.8;
          }
          cy -= 6;
          if (truncated) break;
        }

        if (truncated) {
          pdf.drawText(
            "Full details continue on Page 2...",
            startX + 11,
            snapTop - remainingH + 10,
            8.2,
            true,
            "0.45 0.43 0.39"
          );
        }
      }

      fillSnapshotColumn(
        data.confirmedSections,
        X,
        "No confirmed requirements detected yet. Clarify core project goals first."
      );
      fillSnapshotColumn(
        data.unclearSections,
        rightColX,
        "No ambiguous items flagged. Check Page 2 for missing fields and next steps."
      );

      /* ==============================================================
         PAGE 2: REQUIREMENTS & ACTION PLAN
         ============================================================== */
      pdf.newPage();

      const p2Top = pdf.getY();
      pdf.drawText("Requirements & Action Plan", X, p2Top - 15, 16, true, "0.11 0.11 0.09");
      pdf.drawText(
        data.projectName,
        X,
        p2Top - 30,
        9.2,
        false,
        "0.44 0.42 0.38"
      );
      pdf.drawRightText("PAGE 2: REQUIREMENTS & ACTION PLAN", X + W, p2Top - 14, 8.5, true, "0.18 0.42 0.31");
      pdf.drawLine(X, p2Top - 40, X + W, p2Top - 40, "0.15 0.15 0.13", 1.15);
      pdf.setY(p2Top - 54);

      // 1. Confirmed Requirements
      drawRequirementGroup(
        pdf,
        "1. Confirmed Requirements",
        data.confirmedSections,
        "0.18 0.42 0.31",
        "0.93 0.97 0.95",
        "No confirmed requirements extracted yet from the client message."
      );

      // 2. Unclear Requirements
      drawRequirementGroup(
        pdf,
        "2. Unclear Requirements",
        data.unclearSections,
        "0.71 0.45 0.07",
        "0.99 0.96 0.90",
        "No vague or unclear phrases flagged in this brief."
      );

      // 3. Missing Information
      drawRequirementGroup(
        pdf,
        "3. Missing Information",
        data.missingSections,
        "0.72 0.19 0.19",
        "0.99 0.93 0.93",
        "No critical missing fields flagged (core scope, timeline, and budget are noted)."
      );

      // 4. Follow-up Questions
      pdf.ensureSpace(64);
      pdf.drawRect(X, pdf.getY(), 4, 15, "0.11 0.11 0.09", null, 0);
      pdf.drawText("4. Follow-up Questions for Client", X + 11, pdf.getY() - 11, 11, true, "0.11 0.11 0.09");
      pdf.setY(pdf.getY() - 22);

      if (data.followupText) {
        const paragraphs = data.followupText.split(/\n/);
        const allLines = [];
        for (const p of paragraphs) {
          if (!p.trim()) {
            allLines.push("");
          } else {
            wrapParagraph(p, W - 26, 9.4, false).forEach((l) => allLines.push(l));
          }
        }

        const totalBoxH =
          20 + allLines.reduce((acc, l) => acc + (l === "" ? 7 : 13.4), 0);

        if (totalBoxH <= 560) {
          pdf.ensureSpace(totalBoxH + 10);
          const fqTop = pdf.getY();
          pdf.drawRect(X, fqTop, W, totalBoxH, "0.98 0.97 0.95", "0.86 0.84 0.79", 0.7);
          let fy = fqTop - 16;
          for (const line of allLines) {
            if (line === "") {
              fy -= 7;
            } else {
              pdf.drawText(line, X + 13, fy, 9.4, false, "0.18 0.17 0.15");
              fy -= 13.4;
            }
          }
          pdf.setY(fqTop - totalBoxH - 12);
        } else {
          for (const line of allLines) {
            if (line === "") {
              pdf.setY(pdf.getY() - 7);
            } else {
              pdf.ensureSpace(15);
              pdf.drawText(line, X + 8, pdf.getY() - 10, 9.4, false, "0.18 0.17 0.15");
              pdf.setY(pdf.getY() - 13.4);
            }
          }
          pdf.setY(pdf.getY() - 10);
        }
      } else {
        pdf.ensureSpace(34);
        pdf.drawRect(X, pdf.getY(), W, 28, "0.98 0.97 0.95", "0.88 0.86 0.82", 0.6);
        pdf.drawText(
          "No pending follow-up questions generated.",
          X + 12,
          pdf.getY() - 17,
          9.2,
          false,
          "0.45 0.43 0.39"
        );
        pdf.setY(pdf.getY() - 40);
      }

      // 5. Technical Recommendations
      drawRequirementGroup(
        pdf,
        "5. Technical Recommendations",
        data.techSections,
        "0.24 0.30 0.42",
        "0.94 0.96 0.98",
        "No specific technical stack constraints mentioned - confirm hosting, CMS, and third-party integrations before quoting."
      );

      // 6. Suggested Next Steps
      pdf.ensureSpace(64);
      pdf.drawRect(X, pdf.getY(), 4, 15, "0.18 0.42 0.31", null, 0);
      pdf.drawText("6. Suggested Next Steps", X + 11, pdf.getY() - 11, 11, true, "0.11 0.11 0.09");
      pdf.setY(pdf.getY() - 22);

      const stepLines = [];
      data.checklist.forEach((step, idx) => {
        const prefix = step.done ? `[x] ${idx + 1}. ` : `[ ] ${idx + 1}. `;
        const wrapped = wrapParagraph(prefix + step.text, W - 26, 9.5, false);
        stepLines.push(wrapped);
      });

      const stepsBoxH =
        18 +
        stepLines.reduce((acc, lines) => acc + lines.length * 13.5 + 5, 0);

      if (stepsBoxH <= 420) {
        pdf.ensureSpace(stepsBoxH + 10);
        const stTop = pdf.getY();
        pdf.drawRect(X, stTop, W, stepsBoxH, "1 1 1", "0.86 0.84 0.79", 0.7);
        pdf.drawRect(X, stTop, 3.5, stepsBoxH, "0.18 0.42 0.31", null, 0);
        let sy2 = stTop - 16;
        for (const lines of stepLines) {
          for (const line of lines) {
            pdf.drawText(line, X + 14, sy2, 9.5, false, "0.18 0.17 0.15");
            sy2 -= 13.5;
          }
          sy2 -= 5;
        }
        pdf.setY(stTop - stepsBoxH - 10);
      } else {
        for (const lines of stepLines) {
          for (const line of lines) {
            pdf.ensureSpace(16);
            pdf.drawText(line, X + 8, pdf.getY() - 10, 9.5, false, "0.18 0.17 0.15");
            pdf.setY(pdf.getY() - 13.5);
          }
          pdf.setY(pdf.getY() - 5);
        }
      }

      // Trigger direct .pdf download (no Print Preview modal)
      const blob = pdf.buildBlob();
      const url = URL.createObjectURL(blob);
      const safeSlug = data.projectName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 36);
      const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

      const a = document.createElement("a");
      a.href = url;
      a.download = `BriefReady-${safeSlug || "project-brief"}-${stamp}.pdf`;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      a.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showExportToast("2-Page Project Brief PDF downloaded!");
    } catch (err) {
      console.error("BriefReady PDF export failed:", err);
      showExportToast("Could not generate PDF. Please try again.");
    } finally {
      setTimeout(() => {
        isExporting = false;
      }, 350);
    }
  }

  // Capture-phase intercept so app.js's window.print() never fires
  document.addEventListener(
    "click",
    function (e) {
      const btn = e.target.closest("#export-pdf-btn");
      if (!btn || btn.disabled) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      e.stopPropagation();
      generateAndDownloadPdf();
    },
    true
  );
})();
