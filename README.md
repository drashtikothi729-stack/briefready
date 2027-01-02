# BriefReady

**Turning raw client messages into verified, editable project briefs — without inventing assumptions.**

Built for **MeetAndHack (Round 2)** by **Team VEYRON**.

> **Tech Stack:** 100% Local · Vanilla HTML, CSS & JavaScript · Bundled JSON Rules · Zero External Dependencies · No Backend / No API Keys

---

## 1. The Problem & Real-World Evidence

Solo freelancers, student builders, and lean agencies (2–5 people) routinely receive informal project requests over WhatsApp, DMs, or email instead of structured requirement forms—for example:

> *"Build a modern website quickly."*

Without a dedicated Business Analyst or Project Manager, builders end up guessing missing details such as page count, exact deliverables, content ownership, firm deadlines, revision limits, and payment terms. Based on our Round 1 research across 6 real-world freelance threads (`r/webdev`, `r/UXDesign`, `r/GraphicDesigning`, and `r/freelance`), this guesswork causes mismatched expectations, mid-project scope creep, and unpaid revision cycles.

**BriefReady** runs 100% locally in the browser using a **Paste -> Analyze -> Edit -> Copy / Export** workflow that keeps the client's original wording visible side-by-side and flags every gap instead of guessing.

---

## 2. Quick Setup & Running Locally

BriefReady requires **zero build tools, zero npm packages, and zero environment variables or API keys**.

### Prerequisites
- Any modern web browser (Chrome, Edge, Firefox, or Safari)
- A local static server (required so browser `fetch()` can read local JSON files in `data/` and `tests/`)

### Run Locally
1. Clone the repository:
   ```bash
   git clone [https://github.com/drashtikothi729-stack/briefready.git](https://github.com/drashtikothi729-stack/briefready.git)
   cd briefready
   ```

2. Start a local static server using any one option:
   - **VS Code Live Server:** Right-click `index.html` -> **Open with Live Server** (`http://127.0.0.1:5500/index.html`)
   - **Python 3:**
     ```bash
     python -m http.server 5500
     ```
     Then open `http://localhost:5500` in your browser.
   - **Node.js (optional):**
     ```bash
     npx serve .
     ```

### Dependencies, Environment Variables & Deployment
- **External Dependencies:** None (`0` npm packages, `0` CDN libraries).
- **Environment Variables:** None required. All processing runs deterministically on-device.
- **Deployment:** Static HTML/CSS/JS app — deploys directly with zero build step on **GitHub Pages**, **Netlify**, or **Vercel** (root directory `/`).

---

## 3. Diagnostic, Reliability & Export Modules

1. **Welcome Onboarding, Input Guard & Browser Back Sync (`js/input-guard.js`)**
   - Clean first-time onboarding screen with instant sample loaders (*Paste Your Message* / *See Detailed Example*).
   - Validates raw input against empty states, greeting-only messages (e.g., `"hello"`), keyboard smashes, and context-free gibberish—refusing to fabricate a brief when no project signal exists.
   - Syncs workspace views and open modals/drawers with the browser's History API (`pushState` / `popstate`) so Back/Forward navigation stays inside the app.

2. **Smart Project Readiness Score (`js/readiness-score.js`)**
   - Live `Project Readiness: XX/100` badge in the toolbar with traffic-light health (Green: 75–100 Ready to Quote, Yellow: 45–74 Needs Clarification, Red: 0–44 High Scope Risk).
   - Evaluates 4 transparent factors: **Scope Clarity (40 pts)**, **Timeline Definition (20 pts)**, **Budget & Terms (20 pts)**, and **Risk & Clarity Health (20 pts)**—penalizing commercial traps like *"unlimited revisions"*, *"unpaid trial"*, or *"Net-60 post-delivery"*.
   - Clickable popover shows the exact point breakdown and recommended next fix.

3. **Zero-Library 2-Page Executive PDF Export (`js/pdf-export.js`)**
   - Directly generates and downloads a multi-page binary `.pdf` (PDF-1.4) in pure Vanilla JS—no `window.print()` freeze and zero external PDF libraries.
   - **Page 1 (Project Overview):** Vector BriefReady logo, inferred Project Name, Client Information grid, Project Summary, Readiness Score bar, and Confirmed vs. Unclear snapshot.
   - **Page 2+ (Requirements & Action Plan):** Confirmed, Unclear, and Missing sections, Client Follow-up Questions, Technical Recommendations, and Suggested Next Steps checklist.

4. **Scope Creep & Change Impact Detector (`js/scope-creep.js`)**
   - Compares an original agreed brief (loaded from the current workspace, Saved Drafts, or History) against a new client follow-up message.
   - Surfaces newly requested out-of-scope items, a 4-card **Impact Analysis** (Scope, Complexity, Timeline, Budget), a **1-click Rs. 30k Demo**, and a **Generate Scope Change Request** composer (Polite / Firm Boundary / Detailed).

5. **Hidden Dependency Detector (`js/hidden-dependencies.js`)**
   - Detects implied technical requirements behind simple client asks (e.g., *"customers should track their orders"*, online payments, WhatsApp alerts, booking systems, AI chatbots) in a **Dependency | Reason** table.
   - Explicitly labeled **`AI Suggested: Needs Verification`** and kept separate from Confirmed counts so scope metrics are never inflated.
   - One-click **`+ Add to Follow-up`** inserts clarifying questions directly into the follow-up box.

6. **Multi-Message Client Decision Tracker (`js/decision-tracker.js`)**
   - Tracks evolving client decisions (Platform, Payment Gateway, Launch Date, Budget, Payment Terms) across initial and follow-up replies with `localStorage` persistence.
   - Distinguishes **Confirmed**, **Proposed change**, and **Awaiting approval** (automatically catching hesitation cues like *"maybe"* or flip-flops such as *Shopify -> Custom -> Shopify*).
   - Generates an editable **Decision Confirmation Message** with a built-in **Try Demo** walkthrough.

7. **Dynamic Layout Balancer (`js/dynamic-layout.js`)**
   - Automatically balances the workspace columns as brief sections expand or collapse.

---

## 4. Architecture & Project Structure

All parsing, diagnostics, and exports execute 100% locally in the browser—client messages never leave the user's device.

```text
briefready/
├── index.html                  # Main application shell & script orchestration
├── README.md                   # Project documentation, setup & Round 1->2 changelog
├── css/
│   ├── styles.css              # Core workspace & responsive layout styles
│   └── assistant.css           # Smart Assistant UI styles
├── data/
│   ├── rules.json              # Core extraction, vague-word & risk rules
│   └── assistant-rules.json    # Smart Assistant diagnostic rules
├── js/
│   ├── engine.js               # Core text parser & 3-state triage engine
│   ├── app.js                  # Main UI bindings, drafts & brief rendering
│   ├── history.js              # Local brief history drawer & persistence
│   ├── assistant.js            # Smart Assistant guidance module
│   ├── share.js                # Local shareable brief link module
│   ├── tabs.js                 # Workspace tab navigation module
│   ├── input-guard.js          # Welcome screen, input validation & Back button sync
│   ├── dynamic-layout.js       # Workspace layout balancer
│   ├── pdf-export.js           # Zero-dependency binary 2-page PDF generator
│   ├── readiness-score.js      # Live 4-factor Project Readiness Score badge
│   ├── scope-creep.js          # Baseline vs. new request scope impact detector
│   ├── hidden-dependencies.js  # Implied technical dependency & question detector
│   └── decision-tracker.js     # Multi-message client decision history tracker
└── tests/
    └── samples.json            # Sample Weak / Needs Revision / Strong briefs
```
---

## 5. Core Workspace, UI/UX & Live Demo

> **Live Demo:** `[Drashti: Paste GitHub Pages / Netlify URL here]`

### Core Scoping & Interface Modules
- **Core Extraction & Triage Engine (`js/engine.js`, `data/rules.json`):** `[Drashti: Add 1–2 lines on sentence-level parsing, Confirmed/Unclear/Missing triage, and vague-word highlighting]`
- **Workspace Controller, Drafts & History (`js/app.js`, `js/history.js`):** `[Drashti: Add 1–2 lines on inline editing, Save Drafts, Copy Markdown/Follow-ups, and History drawer]`
- **Workspace Tabs (`js/tabs.js`):** `[Drashti: Add 1–2 lines explaining what tabs.js switches between]`
- **Smart Assistant (`js/assistant.js`, `data/assistant-rules.json`, `css/assistant.css`):** `[Drashti: Add 1–2 lines explaining how Smart Assistant guides the freelancer]`
- **Shareable Briefs (`js/share.js`):** `[Drashti: Add 1–2 lines on how client-side brief sharing works]`
- **UI/UX & Responsive Design (`css/styles.css`):** `[Drashti: Add 1–2 lines on visual hierarchy, desktop/mobile layout, and accessibility]`

---

## 6. Progress Against Round 1 Plan (Change Log)

| Area | Round 1 Proposal | Round 2 Delivered | Status / Explanation |
| :--- | :--- | :--- | :--- |
| **Core Workflow** | Paste -> Analyze -> Edit -> Copy with 3-state triage & phrase citations | End-to-end local workspace with side-by-side reference & editable sections | **100% Delivered** |
| **Edge-Case Guardrails** | Sentence-level negation/hedging filter + short/long message fallbacks | Added `input-guard.js` blocking greetings/gibberish and handling 1,000+ word briefs cleanly | **Delivered + Expanded** |
| **Styling Stack** | Listed Tailwind CSS in Round 1 plan | Built with clean custom Vanilla CSS (`styles.css`, `assistant.css`) | **Simplified (Zero-Dependency)** — Removed CDN/build step so app runs 100% offline |
| **PDF Export** | Planned for Post-Hackathon Roadmap | Shipped in Round 2 as a zero-library, direct-download 2-page executive PDF (`pdf-export.js`) | **Pulled Forward from Roadmap** |
| **Shareable Links** | Planned for Post-Hackathon Roadmap | Shipped via client-side brief sharing (`share.js`) | **Pulled Forward** |
| **Diagnostic Suite** | Not in original MVP | Added Readiness Score, Scope Creep Detector, Hidden Dependency Detector, Decision Tracker, and Smart Assistant | **Value-Add Extensions** — Built on top of local rules without breaking non-goals |
| **Strict Non-Goals** | No logins, no backend DB, no Gmail/Slack sync, no invoicing/Gantt PM | Strictly maintained — 100% browser-local, zero autonomous client outreach | **Maintained** |

---

## 7. Known Limitations

1. **English-Primary Rule Matching:** Current extraction, hedging, and decision rules are tuned for English (along with Indian freelance cues like `₹`, `INR`, `UPI`, `GST`). Regional-language or heavily misspelled Hinglish chats may yield fewer automatic extractions.
2. **Deterministic Rules vs. Semantic AI:** Because BriefReady runs 100% locally without external LLM APIs, unusual phrasing, sarcasm, or niche domain jargon outside the bundled rules may require manual edits by the freelancer.
3. **Browser-Local Storage Only:** Saved Drafts, History, and Decision Tracker updates live in `localStorage`. Clearing browser site data or switching devices does not sync records across machines.
4. **PDF Character Encoding:** The zero-library PDF engine uses standard Type-1 Helvetica (`WinAnsiEncoding`), normalizing emojis and non-ASCII symbols (e.g., `₹` -> `Rs.`) for reliable rendering across PDF viewers.

---

## 8. Future Roadmap (Next 3 Steps)

1. **Domain-Specific Scoping Packs:** Selectable rule presets for Web Development, UI/UX Design, Video/Reels Production, and Copywriting so extracted deliverables and hidden dependencies match each craft closely.
2. **Client Response Ingestion & Auto Re-Triage:** Paste a client's reply to generated follow-up questions to automatically promote resolved `Missing` / `Unclear` items into `Confirmed` while updating Readiness Score and Decision History.
3. **Optional Hybrid AI & Tool Export (Opt-In):** An opt-in, user-supplied API mode for nuanced multilingual parsing alongside clean exports to Notion, GitHub Issues, and Figma while keeping the default offline privacy-first mode intact.

---

## 9. Team VEYRON

- **Siddhesh Sangare** — Extraction Logic, Research, Diagnostic Modules, Testing & Presentation
- **Drashti Kothi** — Frontend, UI/UX, Core Workspace, Demo & Presentation