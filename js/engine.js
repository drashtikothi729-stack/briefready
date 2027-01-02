(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.BriefEngine = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const KIND_PRIORITY = {
    excluded: 4,
    critical: 3,
    vague: 2,
    confirmed: 1
  };

  function escapeRegex(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function buildPhraseRegex(phrase) {
    const trimmed = String(phrase || '').trim();
    if (!trimmed) return null;
    const escaped = escapeRegex(trimmed);
    const start = /^\w/.test(trimmed) ? '\\b' : '';
    const end = /\w$/.test(trimmed) ? '\\b' : '';
    return new RegExp(`${start}${escaped}${end}`, 'gi');
  }

  function safeRegex(pattern) {
    try {
      return new RegExp(pattern, 'gi');
    } catch (err) {
      console.warn('Invalid regex pattern in rules.json:', pattern, err);
      return null;
    }
  }

  function countWords(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }

  function uniqueLabels(items, limit) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      const value = String(item || '').trim();
      const key = value.toLowerCase();
      if (value && !seen.has(key)) {
        seen.add(key);
        out.push(value);
      }
      if (limit && out.length >= limit) break;
    }
    return out;
  }

  function formatQuotedList(items, limit = 3) {
    const list = uniqueLabels(items, limit).map((item) => `'${item}'`);
    if (list.length === 0) return '';
    if (list.length === 1) return list[0];
    if (list.length === 2) return `${list[0]} & ${list[1]}`;
    return `${list.slice(0, -1).join(', ')}, and ${list[list.length - 1]}`;
  }

  function formatNaturalList(items, limit = 5) {
    const list = uniqueLabels(items, limit);
    if (list.length === 0) return '';
    if (list.length === 1) return list[0];
    if (list.length === 2) return `${list[0]} and ${list[1]}`;
    return `${list.slice(0, -1).join(', ')}, and ${list[list.length - 1]}`;
  }

  function collectPhraseMatches(text, entries, defaultKind) {
    const matches = [];
    for (const entry of entries || []) {
      const phrase = typeof entry === 'string' ? entry : entry && entry.phrase;
      if (!phrase) continue;
      const regex = buildPhraseRegex(phrase);
      if (!regex) continue;

      let match;
      while ((match = regex.exec(text)) !== null) {
        if (!match[0]) break;
        matches.push({
          start: match.index,
          end: match.index + match[0].length,
          text: match[0],
          phrase: String(phrase).toLowerCase(),
          category: (entry && entry.category) || 'scope',
          kind: (entry && entry.kind) || defaultKind || 'vague',
          question: (entry && entry.question) || ''
        });
      }
    }
    return matches;
  }

  function collectPatternMatches(text, patterns, category, kind) {
    const matches = [];
    for (const pattern of patterns || []) {
      const regex = safeRegex(pattern);
      if (!regex) continue;

      let match;
      while ((match = regex.exec(text)) !== null) {
        if (!match[0]) break;
        matches.push({
          start: match.index,
          end: match.index + match[0].length,
          text: match[0],
          category: category || 'general',
          kind: kind || 'confirmed'
        });
      }
    }
    return matches;
  }

  /* True when the client said they do NOT want this item (e.g. "no blog", "logo is out of scope") */
  function isNegated(text, start, end) {
    const before = text.slice(0, start);
    const lower = before.toLowerCase();
    const segStart = Math.max(
      before.lastIndexOf('.'),
      before.lastIndexOf('!'),
      before.lastIndexOf('?'),
      before.lastIndexOf('\n'),
      before.lastIndexOf(';'),
      lower.lastIndexOf(' but '),
      lower.lastIndexOf(' however ')
    );
    const lead = before
      .slice(segStart + 1)
      .slice(-60)
      .replace(/\b(no (problem|worries|rush)|not sure)\b/gi, '');
    const afterRaw = text.slice(end, end + 40);
    const stop = afterRaw.search(/[.!?\n;]/);
    const trail = stop === -1 ? afterRaw : afterRaw.slice(0, stop);
    const negBefore = /\b(no|not|without|skip|exclude|excluding|excluded|don['’]?t need|do not need|don['’]?t want|do not want)\b/i;
    const negAfter = /\b(not needed|isn['’]?t needed|is not needed|not required|isn['’]?t required|out of scope|excluded|not included|no need)\b/i;
    return negBefore.test(lead) || negAfter.test(trail);
  }

  /* Keeps longest, highest-priority non-overlapping spans */
  function resolveOverlaps(candidates) {
    const sorted = [...candidates].sort((a, b) => {
      const lenDiff = (b.end - b.start) - (a.end - a.start);
      if (lenDiff !== 0) return lenDiff;
      const prioDiff = (KIND_PRIORITY[b.kind] || 0) - (KIND_PRIORITY[a.kind] || 0);
      if (prioDiff !== 0) return prioDiff;
      return a.start - b.start;
    });

    const chosen = [];
    for (const cand of sorted) {
      const overlaps = chosen.some((c) => cand.start < c.end && cand.end > c.start);
      if (!overlaps) {
        chosen.push(cand);
      }
    }
    return chosen.sort((a, b) => a.start - b.start);
  }

  /* Detect ALL matching project types */
  function detectProjectTypes(text, projectTypes) {
    const found = [];
    for (const type of projectTypes || []) {
      for (const kw of type.keywords || []) {
        const regex = buildPhraseRegex(kw);
        if (!regex) continue;
        const hit = regex.exec(text);
        if (hit && hit[0] && !isNegated(text, hit.index, hit.index + hit[0].length)) {
          found.push({
            id: type.id,
            label: type.label || hit[0].toLowerCase(),
            keyword: hit[0],
            start: hit.index,
            end: hit.index + hit[0].length,
            coreSummary: type.coreSummary || `Building a ${type.label || 'project'} for the client.`
          });
          break;
        }
      }
    }
    return found;
  }

  /* Detect high-risk commercial, scope, approval, and operational clauses */
  function detectRisks(text, riskTriggers) {
    const riskHits = [];
    const riskHighlights = [];
    const seenIds = new Set();

    for (const trigger of riskTriggers || []) {
      let matchedText = '';
      for (const pattern of trigger.patterns || []) {
        const regex = safeRegex(pattern);
        if (!regex) continue;

        let match;
        while ((match = regex.exec(text)) !== null) {
          if (!match[0]) break;
          const start = match.index;
          const end = start + match[0].length;
          if (isNegated(text, start, end)) continue;

          const highlightKind = trigger.severity === 'critical' ? 'critical' : 'vague';
          riskHighlights.push({
            start,
            end,
            text: match[0],
            kind: highlightKind,
            category: trigger.category || 'scope'
          });
          if (!matchedText) {
            matchedText = match[0];
          }
        }
      }

      if (matchedText && !seenIds.has(trigger.id)) {
        seenIds.add(trigger.id);
        riskHits.push({
          id: trigger.id,
          category: trigger.category || 'scope',
          severity: trigger.severity || 'vague',
          priority: Number(trigger.priority) || 60,
          label: trigger.label || trigger.id,
          matchedText,
          question: trigger.question || '',
          checklistText: trigger.checklistText || ''
        });
      }
    }

    riskHits.sort((a, b) => b.priority - a.priority);
    return { riskHits, riskHighlights };
  }

  function capitalizeFirst(str) {
    const clean = String(str || '').trim();
    return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : '';
  }

  /* Extract clean sub-clause quote around a matched span so Requirement A & B stay distinct */
  function extractClauseSnippet(text, index, matchLen) {
    const boundaries = ['\n', '.', '!', '?', ';'];
    let segStart = 0;
    for (const ch of boundaries) {
      const pos = text.lastIndexOf(ch, Math.max(0, index - 1));
      if (pos !== -1 && pos + 1 > segStart) segStart = pos + 1;
    }
    let segEnd = text.length;
    for (const ch of boundaries) {
      const pos = text.indexOf(ch, index + matchLen);
      if (pos !== -1 && pos < segEnd) segEnd = pos;
    }

    const sentence = text.slice(segStart, segEnd);
    const relStart = index - segStart;
    const relEnd = relStart + matchLen;

    const splitter = /,\s*(?:but|and|yet|however|while|although|though)\b\s*|\s+(?:but|however|while|although|though)\s+|\s*[—–]\s*/gi;
    let clauseStart = 0;
    let clauseEnd = sentence.length;
    let m;
    while ((m = splitter.exec(sentence)) !== null) {
      const splitStart = m.index;
      const splitEnd = m.index + m[0].length;
      if (splitEnd <= relStart) {
        clauseStart = splitEnd;
      } else if (splitStart >= relEnd) {
        clauseEnd = splitStart;
        break;
      }
    }

    let snippet = sentence
      .slice(clauseStart, clauseEnd)
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^(?:also|plus|and|but|however|so|then),?\s+/i, '')
      .trim();

    if (snippet.length > 115) {
      const rel = Math.max(0, relStart - clauseStart - 25);
      snippet = `${rel > 0 ? '…' : ''}${snippet.slice(rel, rel + 108).trim()}…`;
    }
    return capitalizeFirst(snippet || text.slice(index, index + matchLen).trim());
  }


  function findFirstMatch(text, patterns, ignoreNegated = false) {
    for (const pattern of patterns || []) {
      const regex = safeRegex(pattern);
      if (!regex) continue;
      let match;
      while ((match = regex.exec(text)) !== null) {
        if (!match[0]) break;
        if (ignoreNegated && isNegated(text, match.index, match.index + match[0].length)) {
          continue;
        }
        return {
          index: match.index,
          length: match[0].length,
          text: match[0],
          snippet: extractClauseSnippet(text, match.index, match[0].length)
        };
      }
    }
    return null;
  }

  function findLowBudgetClause(text, cfg, isHeavyMultiScope) {
    const maxInr = isHeavyMultiScope && cfg.multiScopeMaxInr ? cfg.multiScopeMaxInr : cfg.maxInr || 35000;
    const maxUsd = isHeavyMultiScope && cfg.multiScopeMaxUsd ? cfg.multiScopeMaxUsd : cfg.maxUsd || 800;

    function parseAmount(numStr, unit) {
      const base = parseFloat(String(numStr || '').replace(/,/g, ''));
      if (!Number.isFinite(base)) return 0;
      const u = String(unit || '').toLowerCase();
      if (u === 'k' || u === 'thousand') return base * 1000;
      if (u === 'lakh' || u === 'lakhs') return base * 100000;
      if (u === 'crore' || u === 'crores') return base * 10000000;
      return base;
    }

    const inrHits = [];
    const usdHits = [];

      const inrPatterns = [
      /(?:₹|rs\.?|inr)\s*(\d(?:[\d,]*\d)?(?:\.\d+)?)\s*(k|thousand|lakh|lakhs|crore|crores)?/gi,
      /\b(\d(?:[\d,]*\d)?(?:\.\d+)?)\s*(k|thousand|lakh|lakhs|crore|crores)?\s*(?:rupees?|rs\.?|inr)\b/gi
    ];

    for (const rx of inrPatterns) {
      let m;
      while ((m = rx.exec(text)) !== null) {
        const val = parseAmount(m[1], m[2]);
        if (val > 0) inrHits.push({ val, index: m.index, length: m[0].length, text: m[0] });
      }
    }

     const usdPatterns = [
      /(?:\$|usd)\s*(\d(?:[\d,]*\d)?(?:\.\d+)?)\s*(k|thousand)?/gi,
      /\b(\d(?:[\d,]*\d)?(?:\.\d+)?)\s*(k|thousand)?\s*(?:dollars?|bucks|usd)\b/gi
    ];

    for (const rx of usdPatterns) {
      let m;
      while ((m = rx.exec(text)) !== null) {
        const val = parseAmount(m[1], m[2]);
        if (val > 0) usdHits.push({ val, index: m.index, length: m[0].length, text: m[0] });
      }
    }

    if (inrHits.length > 0) {
      const highestInr = inrHits.reduce((best, cur) => (cur.val > best.val ? cur : best), inrHits[0]);
      if (highestInr.val <= maxInr) {
        return {
          ...highestInr,
          snippet: extractClauseSnippet(text, highestInr.index, highestInr.length)
        };
      }
    }

    if (usdHits.length > 0) {
      const highestUsd = usdHits.reduce((best, cur) => (cur.val > best.val ? cur : best), usdHits[0]);
      if (highestUsd.val <= maxUsd) {
        return {
          ...highestUsd,
          snippet: extractClauseSnippet(text, highestUsd.index, highestUsd.length)
        };
      }
    }

    return findFirstMatch(text, ['\\b(?:tight budget|low budget|very limited budget|small budget|cheap)\\b'], false);
  }

  /* Detect logical requirement contradictions & feasibility mismatches */
  function detectConflicts(text, conflictRules, context) {
    const conflicts = [];
    const seen = new Set();
    const isHeavyMultiScope = Boolean(context && context.projectTypes && context.projectTypes.length >= 3);

    for (const rule of conflictRules || []) {
      if (!rule || seen.has(rule.id)) continue;

      const hitA = rule.checkBudget
        ? findLowBudgetClause(text, rule.checkBudget, isHeavyMultiScope)
        : findFirstMatch(text, rule.sideA, false);
      if (!hitA) continue;

      let hitB = findFirstMatch(text, rule.sideB, true);
      if (!hitB && rule.checkBudget && isHeavyMultiScope) {
        const firstType = context.projectTypes[0];
        hitB = {
          index: firstType.start,
          length: firstType.end - firstType.start,
          text: firstType.keyword,
          snippet: `Bundled multi-discipline scope (${context.projectTypes.map((p) => p.label).join(', ')})`
        };
      }
      if (!hitB) continue;

      seen.add(rule.id);
            let reqA = hitA.snippet;
      let reqB = hitB.snippet;
      if (reqA.toLowerCase() === reqB.toLowerCase()) {
        reqA = capitalizeFirst(hitA.text);
        reqB = capitalizeFirst(hitB.text);
      }

      conflicts.push({
        id: rule.id,
        kind: rule.kind || 'logical',
        badge: rule.badge || 'Potential Conflict',
        title: rule.title || 'Potential Requirement Conflict',
        reqA,
        reqB,
        question: rule.question || ''
      });

    }

    return conflicts;
  }

  function getSectionMeta(rulesConfig, key, fallbackTitle) {
    const configured = (rulesConfig && rulesConfig.sections && rulesConfig.sections[key]) || {};
    return {
      title: configured.title || fallbackTitle,
      confirmedLabel: configured.confirmedLabel || 'Confirmed',
      unclearLabel: configured.unclearLabel || 'Unclear',
      missingLabel: configured.missingLabel || 'Missing'
    };
  }

  function analyzeTechScope(text, projectTypes, techConfig) {
    const cfg = techConfig || {};
    const techProjectIds = new Set(cfg.techProjectIds || ['website', 'ecommerce', 'webapp', 'mobile-app']);
    const mentionedTech = [];
    const mentionedKeys = new Set();
    const mentionedLayers = new Set();
    const excludedTech = [];
    const excludedKeys = new Set();
    const techHighlights = [];

    for (const item of cfg.mentionedTech || []) {
      let matched = false;
      for (const kw of item.keywords || []) {
        const regex = buildPhraseRegex(kw);
        if (!regex) continue;

        let hit;
        while ((hit = regex.exec(text)) !== null) {
          if (!hit[0]) break;
          const start = hit.index;
          const end = start + hit[0].length;
          const key = String(item.label || kw).toLowerCase();

          if (isNegated(text, start, end)) {
            if (!excludedKeys.has(key)) {
              excludedKeys.add(key);
              excludedTech.push(item.label);
            }
          } else {
            techHighlights.push({
              start,
              end,
              text: hit[0],
              kind: 'confirmed',
              category: 'tech'
            });
            if (!mentionedKeys.has(key)) {
              mentionedKeys.add(key);
              mentionedTech.push({
                label: item.label,
                category: item.category || 'Tech',
                layer: item.layer || 'general'
              });
              if (item.layer) mentionedLayers.add(item.layer);
            }
            matched = true;
          }
        }
        if (matched) break;
      }
    }

    const impliedModules = [];
    const moduleKeys = new Set();

    for (const mod of cfg.impliedModules || []) {
      for (const kw of mod.triggers || []) {
        const regex = buildPhraseRegex(kw);
        if (!regex) continue;
        const hit = regex.exec(text);
        if (hit && hit[0] && !isNegated(text, hit.index, hit.index + hit[0].length)) {
          const key = String(mod.name || '').toLowerCase();
          if (key && !moduleKeys.has(key)) {
            moduleKeys.add(key);
            impliedModules.push({
              name: mod.name,
              category: mod.category || 'Module',
              trigger: hit[0]
            });
          }
          break;
        }
      }
    }

    const matchedTechTypes = (projectTypes || []).filter((pt) => techProjectIds.has(pt.id));
    const isTechProject = matchedTechTypes.length > 0;
    const visible = isTechProject || mentionedTech.length > 0 || impliedModules.length > 0;

    const recommendedStack = [];
    if (visible) {
      const stackOrder = ['mobile-app', 'webapp', 'ecommerce', 'website'];
      const primaryTechType =
        stackOrder.find((id) => matchedTechTypes.some((pt) => pt.id === id)) || 'default';
      const recs =
        (cfg.stackRecommendations && (cfg.stackRecommendations[primaryTechType] || cfg.stackRecommendations.default)) || [];
      const hasPlatform = mentionedLayers.has('platform');

      for (const rec of recs) {
        if (rec.layer && mentionedLayers.has(rec.layer)) continue;
        if (
          hasPlatform &&
          rec.layer === 'backend' &&
          !impliedModules.some((m) => m.category === 'Backend' || m.category === 'Auth')
        ) {
          continue;
        }
        recommendedStack.push({
          layer: rec.layerLabel || rec.layer || 'Stack',
          options: rec.options
        });
      }
    }

    return {
      techHighlights,
      techScope: {
        visible,
        mentionedTech,
        excludedTech,
        impliedModules,
        recommendedStack
      }
    };
  }

  function analyze(rawText, rulesConfig) {
    const text = String(rawText || '');
    const config = rulesConfig || {};
    const patterns = config.patterns || {};
    const wordCount = countWords(text);

    if (!text.trim()) {
      return {
        highlights: [],
        diagnostics: { chips: [] },
        summary: { confirmed: 0, unclear: 0, missing: 0 },
        sections: [],
        checklist: [],
        followupMessage: '',
        techScope: null,
        conflicts: []
      };
    }

    const projectTypes = detectProjectTypes(text, config.projectTypes);
    const primaryProjectType = projectTypes[0] || null;
    const { techHighlights, techScope } = analyzeTechScope(text, projectTypes, config.techScope);
    const { riskHits, riskHighlights } = detectRisks(text, config.riskTriggers);
    const conflicts = detectConflicts(text, config.conflictRules, { projectTypes });

    /* Collect flagged phrases & concrete details */
    const vagueCandidates = collectPhraseMatches(text, config.vaguePhrases, 'vague');
    const criticalCandidates = collectPhraseMatches(text, config.criticalMarkers, 'critical');

    const allDeliverableHits = collectPatternMatches(text, patterns.deliverables, 'scope', 'confirmed');
    const deliverableHits = allDeliverableHits.filter((h) => !isNegated(text, h.start, h.end));
    const excludedItems = uniqueLabels(
      allDeliverableHits.filter((h) => isNegated(text, h.start, h.end)).map((h) => h.text),
      5
    );
    const timelineConcreteHits = collectPatternMatches(text, patterns.timelineConcrete, 'timeline', 'confirmed');
    const timelineUnclearHits = collectPatternMatches(text, patterns.timelineUnclear, 'timeline', 'critical');
    const budgetConcreteHits = collectPatternMatches(text, patterns.budgetConcrete, 'budget', 'confirmed');
    const budgetUnclearHits = collectPatternMatches(text, patterns.budgetUnclear, 'budget', 'critical');
    const goalConcreteHits = collectPatternMatches(text, patterns.goalConcrete, 'goal', 'confirmed');
    const audienceHits = collectPatternMatches(text, patterns.audienceConcrete, 'audience', 'confirmed');
    const brandAssetHits = collectPatternMatches(text, patterns.brandAssets, 'audience', 'confirmed').filter(
      (h) => !/out of scope/i.test(h.text)
    );

    const concreteDeliverables = uniqueLabels(deliverableHits.map((h) => h.text), 8);
    const concreteTimeline = uniqueLabels(timelineConcreteHits.map((h) => h.text), 4);
    const concreteBudget = uniqueLabels(budgetConcreteHits.map((h) => h.text), 4);
    const concreteGoals = uniqueLabels(goalConcreteHits.map((h) => h.text), 3);
    const concreteAudience = uniqueLabels(audienceHits.map((h) => h.text), 4);
    const concreteAssets = uniqueLabels(brandAssetHits.map((h) => h.text), 5);

    /* Flag multi-scope bundling when 2+ distinct project disciplines or 8+ deliverables appear together */
    const isMultiScope = projectTypes.length >= 2 || concreteDeliverables.length >= 8;
    if (isMultiScope) {
      const disciplineList =
        projectTypes.length >= 2
          ? formatNaturalList(projectTypes.map((p) => p.label), 5)
          : `${concreteDeliverables.length}+ deliverables`;
      riskHits.unshift({
        id: 'multi-scope-bundle',
        category: 'scope',
        severity: 'critical',
        priority: 94,
        label: `Multi-scope bundle (${disciplineList})`,
        matchedText: disciplineList,
        question: `This brief bundles multiple disciplines (${disciplineList}) into one engagement—which deliverables are launch-critical for Phase 1 vs. Phase 2?`,
        checklistText: 'Split bundled disciplines into Phase 1 (MVP) vs. Phase 2'
      });
    }

    const isOngoingRole =
      riskHits.some((r) => r.id === 'ongoing-retainer') ||
      projectTypes.some((p) => p.id === 'content-strategy');

    /* Build clean non-overlapping inline highlights */
    const highlightPool = [
      ...criticalCandidates,
      ...vagueCandidates,
      ...riskHighlights
    ];

    for (const pt of projectTypes) {
      highlightPool.push({
        start: pt.start,
        end: pt.end,
        text: pt.keyword,
        kind: 'confirmed',
        category: 'goal'
      });
    }
    highlightPool.push(...timelineConcreteHits, ...budgetConcreteHits, ...techHighlights);

    /* Items the client said they do NOT want (e.g. "no login") get their own highlight */
    const excludedSpans = allDeliverableHits
      .filter((h) => isNegated(text, h.start, h.end))
      .map((h) => {
        const lead = text.slice(Math.max(0, h.start - 25), h.start);
        const cue = lead.match(/\b(?:no|not|without|skip|exclude|excluding|don['’]?t need|do not need)\s+(?:an?\s+|the\s+)?$/i);
        const start = cue ? h.start - cue[0].length : h.start;
        return { start, end: h.end, text: text.slice(start, h.end), kind: 'excluded', category: 'scope' };
      });
    highlightPool.push(...excludedSpans);

    const highlights = resolveOverlaps(highlightPool).map((span) => ({
      start: span.start,
      end: span.end,
      kind: span.kind
    }));

    /* Resolve non-overlapping vague & critical phrase lists for counts and messages */
    const flaggedSpans = resolveOverlaps([...criticalCandidates, ...vagueCandidates]);
    const activeVague = flaggedSpans.filter((s) => s.kind === 'vague');
    const activeCritical = flaggedSpans.filter((s) => s.kind === 'critical');

    const scopeFlags = flaggedSpans.filter((s) => s.category === 'scope');
    const timelineFlags = [
      ...flaggedSpans.filter((s) => s.category === 'timeline'),
      ...timelineUnclearHits
    ];
    const budgetFlags = [
      ...flaggedSpans.filter((s) => s.category === 'budget'),
      ...budgetUnclearHits
    ];
    const goalFlags = flaggedSpans.filter((s) => s.category === 'goal');

    const scopeRisks = riskHits.filter((r) => r.category === 'scope');
    const timelineRisks = riskHits.filter((r) => r.category === 'timeline');
    const budgetRisks = riskHits.filter((r) => r.category === 'budget');
    const audienceRisks = riskHits.filter((r) => r.category === 'audience');

    const sections = [];
    const checklist = [];
    const checklistSeen = new Set();

    function addChecklistItem(id, itemText) {
      const clean = String(itemText || '').trim();
      const key = clean.toLowerCase();
      if (clean && !checklistSeen.has(key)) {
        checklistSeen.add(key);
        checklist.push({ id, text: clean, done: false });
      }
    }

    /* 1. Project Core */
    const coreMeta = getSectionMeta(config, 'core', 'Project Core');
    if (projectTypes.length > 0 || concreteGoals.length > 0) {
      let content =
        projectTypes.length > 1
          ? `Multiple project areas bundled: ${formatNaturalList(projectTypes.map((p) => p.label), 5)}.`
          : primaryProjectType
            ? `Project type: ${primaryProjectType.label}, as stated by the client.`
            : `Client shared a goal around ${formatQuotedList(concreteGoals, 2)}.`;
      if (projectTypes.length > 0 && concreteGoals.length > 0) {
        content += ` Mentioned objective cues: ${formatQuotedList(concreteGoals, 2)}.`;
      }
      if (goalFlags.length > 0) {
        content += ` Note: ${formatQuotedList(goalFlags.map((g) => g.text), 2)} still needs a measurable target.`;
      }
      sections.push({
        id: 'core',
        status: 'confirmed',
        badgeLabel: coreMeta.confirmedLabel,
        title: coreMeta.title,
        content
      });
    } else {
      sections.push({
        id: 'core',
        status: 'missing',
        badgeLabel: coreMeta.missingLabel,
        title: coreMeta.title,
        content: 'No clear project type or business objective was found. Confirm what is being built and the expected outcome.'
      });
      addChecklistItem('confirm-core', 'Confirm main project type and measurable goal');
    }

    /* 2. Scope & Deliverables */
    const scopeMeta = getSectionMeta(config, 'scope', 'Scope & Deliverables');
    if (concreteDeliverables.length > 0 && scopeFlags.length === 0 && scopeRisks.length === 0) {
      sections.push({
        id: 'scope',
        status: 'confirmed',
        badgeLabel: scopeMeta.confirmedLabel,
        title: scopeMeta.title,
        content: `Identified deliverables: ${concreteDeliverables.join(', ')}. Confirm page/screen counts and what is out of scope before kickoff.`
      });
    } else if (concreteDeliverables.length > 0 && (scopeFlags.length > 0 || scopeRisks.length > 0)) {
      const parts = [`Deliverables noted (${concreteDeliverables.slice(0, 6).join(', ')}).`];
      if (scopeRisks.length > 0) {
        parts.push(`Scope risks flagged: ${scopeRisks.map((r) => r.label).join('; ')}.`);
      }
      if (scopeFlags.length > 0) {
        parts.push(`Ambiguous wording remains: ${formatQuotedList(scopeFlags.map((s) => s.text), 3)}.`);
      }
      sections.push({
        id: 'scope',
        status: 'unclear',
        badgeLabel: scopeMeta.unclearLabel,
        title: scopeMeta.title,
        content: parts.join(' ')
      });
      addChecklistItem('clarify-scope', 'Clarify phase boundaries, revision limits, and exact deliverables');
    } else if (scopeFlags.length > 0 || scopeRisks.length > 0) {
      const parts = [];
      if (scopeFlags.length > 0) {
        parts.push(`Ambiguous requirements: ${formatQuotedList(scopeFlags.map((s) => s.text), 3)}.`);
      }
      if (scopeRisks.length > 0) {
        parts.push(`Scope risks flagged: ${scopeRisks.map((r) => r.label).join('; ')}.`);
      }
      parts.push('Specific features, deliverable counts, and boundaries need to be defined.');
      sections.push({
        id: 'scope',
        status: 'unclear',
        badgeLabel: scopeMeta.unclearLabel,
        title: scopeMeta.title,
        content: parts.join(' ')
      });
      addChecklistItem('clarify-scope', 'Clarify design examples and feature list with client');
    } else {
      sections.push({
        id: 'scope',
        status: 'missing',
        badgeLabel: scopeMeta.missingLabel,
        title: scopeMeta.title,
        content: 'No concrete deliverables or features were listed. Specify exact outputs, revisions, and visual style expectations.'
      });
      addChecklistItem('define-scope', 'Define concrete deliverables and revision limits');
    }

    if (excludedItems.length > 0) {
      const scopeSec = sections.find((s) => s.id === 'scope');
      if (scopeSec) scopeSec.content += ` Excluded by the client: ${excludedItems.join(', ')}.`;
    }

    /* 3. Schedule & Deadlines */
    const timeMeta = getSectionMeta(config, 'timeline', 'Schedule & Deadlines');
    if (concreteTimeline.length > 0 && timelineFlags.length === 0 && timelineRisks.length === 0) {
      sections.push({
        id: 'timeline',
        status: 'confirmed',
        badgeLabel: timeMeta.confirmedLabel,
        title: timeMeta.title,
        content: `Schedule references found: ${concreteTimeline.join(', ')}. Confirm review turnaround times and final sign-off dates.`
      });
    } else if (concreteTimeline.length > 0 && (timelineFlags.length > 0 || timelineRisks.length > 0)) {
      const parts = [`Mentions ${concreteTimeline.join(', ')}.`];
      if (timelineFlags.length > 0) {
        parts.push(`Uncertain urgency (${formatQuotedList(timelineFlags.map((t) => t.text), 2)}).`);
      }
      if (timelineRisks.length > 0) {
        parts.push(`Process risks: ${timelineRisks.map((r) => r.label).join('; ')}.`);
      }
      parts.push('Lock in realistic milestones and sign-off turnaround times.');
      sections.push({
        id: 'timeline',
        status: 'unclear',
        badgeLabel: timeMeta.unclearLabel,
        title: timeMeta.title,
        content: parts.join(' ')
      });
      addChecklistItem('lock-timeline', 'Lock down launch date, sign-off SLA & milestone timeline');
    } else if (timelineFlags.length > 0 || timelineRisks.length > 0) {
      const cues = [
        ...timelineFlags.map((t) => t.text),
        ...timelineRisks.map((r) => r.label)
      ];
      sections.push({
        id: 'timeline',
        status: 'missing',
        badgeLabel: timeMeta.missingLabel,
        title: timeMeta.title,
        content: `${formatQuotedList(cues, 3)} does not establish a firm schedule. Agree on target dates, cadence, and review turnaround times.`
      });
      addChecklistItem('lock-timeline', 'Lock down start date, cadence & milestone timeline');
    } else {
      sections.push({
        id: 'timeline',
        status: 'missing',
        badgeLabel: timeMeta.missingLabel,
        title: timeMeta.title,
        content: isOngoingRole
          ? 'No start date or weekly/monthly deliverable cadence was mentioned. Agree on posting/work frequency before starting.'
          : 'No launch date, milestone, or turnaround window was mentioned. Set a target delivery schedule before starting work.'
      });
      addChecklistItem('lock-timeline', 'Lock down launch date & timeline');
    }

    /* 4. Financials & Terms */
    const budgetMeta = getSectionMeta(config, 'budget', 'Financials & Terms');
    if (concreteBudget.length > 0 && budgetFlags.length === 0 && budgetRisks.length === 0) {
      const hasHealthyTerms = /\b(deposit|milestone|50\/50|upfront|hourly|fixed[- ]?price)\b/i.test(text);
      sections.push({
        id: 'budget',
        status: 'confirmed',
        badgeLabel: budgetMeta.confirmedLabel,
        title: budgetMeta.title,
        content: hasHealthyTerms
          ? `Budget and terms noted: ${concreteBudget.join(', ')}. Include these figures directly in the proposal/contract.`
          : `Budget noted: ${concreteBudget.join(', ')}. Confirm payment schedule (for example: upfront deposit and milestone split).`
      });
      if (!hasHealthyTerms) {
        addChecklistItem('confirm-terms', 'Confirm deposit & milestone payment terms');
      }
    } else if (concreteBudget.length > 0 && (budgetFlags.length > 0 || budgetRisks.length > 0)) {
      const parts = [`Mentions ${concreteBudget.join(', ')}.`];
      if (budgetRisks.length > 0) {
        parts.push(`Commercial risks flagged: ${budgetRisks.map((r) => r.label).join('; ')}.`);
      }
      if (budgetFlags.length > 0) {
        parts.push(`Ambiguous wording: ${formatQuotedList(budgetFlags.map((b) => b.text), 2)}.`);
      }
      parts.push('Clarify third-party costs, upfront deposit, and milestone billing before starting.');
      sections.push({
        id: 'budget',
        status: 'unclear',
        badgeLabel: budgetMeta.unclearLabel,
        title: budgetMeta.title,
        content: parts.join(' ')
      });
      addChecklistItem('establish-budget', 'Align on realistic pricing, deposit & payment terms');
    } else if (budgetFlags.length > 0 || budgetRisks.length > 0) {
      const cues = [
        ...budgetFlags.map((b) => b.text),
        ...budgetRisks.map((r) => r.label)
      ];
      sections.push({
        id: 'budget',
        status: 'missing',
        badgeLabel: budgetMeta.missingLabel,
        title: budgetMeta.title,
        content: `${formatQuotedList(cues, 3)} lacks safe numeric scope. Establish a budget range and milestone payment terms before beginning.`
      });
      addChecklistItem('establish-budget', 'Establish budget & milestone terms');
    } else {
      sections.push({
        id: 'budget',
        status: 'missing',
        badgeLabel: budgetMeta.missingLabel,
        title: budgetMeta.title,
        content: isOngoingRole
          ? 'No monthly retainer range or payment schedule was provided. Agree on retainer boundaries before starting.'
          : 'No budget range or payment structure was provided. Agree on pricing boundaries and payment milestones first.'
      });
      addChecklistItem('establish-budget', 'Establish budget & milestone terms');
    }

    /* 5. Audience & Brand Context */
    const audMeta = getSectionMeta(config, 'audience', 'Audience & Brand Context');
    if (concreteAudience.length > 0 || concreteAssets.length > 0 || audienceRisks.length > 0) {
      const parts = [];
      if (concreteAudience.length > 0) parts.push(`Audience signals: ${concreteAudience.join(', ')}.`);
      if (concreteAssets.length > 0) parts.push(`Assets/constraints: ${concreteAssets.join(', ')}.`);
      if (audienceRisks.length > 0) {
        parts.push(`Asset gaps flagged: ${audienceRisks.map((r) => r.label).join('; ')}.`);
      }
      const isAudienceConfirmed = concreteAudience.length > 0 && audienceRisks.length === 0;
      sections.push({
        id: 'audience',
        status: isAudienceConfirmed ? 'confirmed' : 'unclear',
        badgeLabel: isAudienceConfirmed ? audMeta.confirmedLabel : audMeta.unclearLabel,
        title: audMeta.title,
        content: parts.join(' ')
      });
      if (concreteAudience.length === 0) {
        addChecklistItem('confirm-audience', 'Confirm primary target audience');
      }
    } else if (wordCount >= 45) {
      sections.push({
        id: 'audience',
        status: 'missing',
        badgeLabel: audMeta.missingLabel,
        title: audMeta.title,
        content: 'Target audience and existing brand assets (logo, copy, Figma files) were not specified in this thread.'
      });
      addChecklistItem('confirm-audience', 'Request brand assets and confirm target audience');
    }

    /* Append conflict & risk-driven checklist actions */
    for (const conflict of conflicts.slice(0, 3)) {
      addChecklistItem(`conflict-${conflict.id}`, `Resolve conflict: ${conflict.title}`);
    }
    for (const risk of riskHits.slice(0, 5)) {
      if (risk.checklistText) {
        addChecklistItem(`risk-${risk.id}`, risk.checklistText);
      }
    }

    if (checklist.length === 0) {
      addChecklistItem('kickoff-ready', 'Send brief summary for final client sign-off');
    }

    /* Summary counts computed directly from rendered sections */
    const summary = sections.reduce(
      (acc, sec) => {
        if (sec.status === 'confirmed') acc.confirmed += 1;
        else if (sec.status === 'unclear') acc.unclear += 1;
        else acc.missing += 1;
        return acc;
      },
      { confirmed: 0, unclear: 0, missing: 0 }
    );

    /* Input diagnostic chips */
    const chips = [];
    const distinctVagueCount = uniqueLabels(activeVague.map((v) => v.phrase)).length;

    if (conflicts.length > 0) {
      chips.push({
        kind: 'missing',
        label: `${conflicts.length} Requirement ${conflicts.length === 1 ? 'Conflict' : 'Conflicts'}`
      });
    }

    if (riskHits.length > 0) {
      chips.push({
        kind: 'missing',
        label: `${riskHits.length} Risk ${riskHits.length === 1 ? 'Flag' : 'Flags'}`
      });
    }

    if (distinctVagueCount > 0) {
      chips.push({
        kind: 'unclear',
        label: `${distinctVagueCount} Vague ${distinctVagueCount === 1 ? 'Phrase' : 'Phrases'}`
      });
    }

    if (summary.missing > 0) {
      chips.push({
        kind: 'missing',
        label: `${summary.missing} Critical Missing ${summary.missing === 1 ? 'Item' : 'Items'}`
      });
    } else if (activeCritical.length > 0 && riskHits.length === 0 && conflicts.length === 0) {
      chips.push({
        kind: 'missing',
        label: `${uniqueLabels(activeCritical.map((c) => c.phrase)).length} Unresolved Flag${activeCritical.length === 1 ? '' : 's'}`
      });
    }

    if (summary.confirmed > 0) {
      const confirmedWord =
        summary.confirmed === 1 && sections[0] && sections[0].status === 'confirmed'
          ? 'Confirmed Goal'
          : `Confirmed ${summary.confirmed === 1 ? 'Detail' : 'Details'}`;
      chips.push({
        kind: 'confirmed',
        label: `${summary.confirmed} ${confirmedWord}`
      });
    }

    if (chips.length === 0) {
      chips.push({
        kind: 'missing',
        label: 'Needs Core Details'
      });
    }

    /* Follow-up questions message */
    const followupMessage = buildFollowupMessage({
      projectTypes,
      sections,
      activeVague,
      goalFlags,
      riskHits,
      conflicts,
      wordCount,
      isOngoingRole
    });

    return {
      highlights,
      diagnostics: { chips },
      summary,
      sections,
      checklist,
      followupMessage,
      techScope,
      conflicts
    };
  }

  function buildFollowupMessage({
    projectTypes,
    sections,
    activeVague,
    goalFlags,
    riskHits,
    conflicts,
    wordCount,
    isOngoingRole
  }) {
    const candidates = [];
    const seen = new Set();

    function queueQuestion(priority, q) {
      const clean = String(q || '').trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        candidates.push({ priority, text: clean });
      }
    }

    const byId = {};
    for (const sec of sections) {
      byId[sec.id] = sec;
    }

    /* 0. Highest priority: Direct requirement conflicts & feasibility mismatches */
    for (const conflict of conflicts || []) {
      if (conflict.question) {
        queueQuestion(conflict.kind === 'logical' ? 105 : 98, conflict.question);
      }
    }

    /* 1. High-priority commercial, multi-scope, revision, approval, and asset risks */
    for (const risk of riskHits || []) {
      if (risk.question) {
        queueQuestion(risk.priority || 75, risk.question);
      }
    }

    /* 2. Missing or unclear core sections */
    if (byId.core && byId.core.status !== 'confirmed') {
      queueQuestion(84, 'What main problem should this project solve, and how will we measure success?');
    }

    if (byId.budget && byId.budget.status === 'missing') {
      queueQuestion(
        83,
        isOngoingRole
          ? 'What approximate monthly retainer range do you have in mind?'
          : 'What is the approximate budget range you have in mind?'
      );
    } else if (byId.budget && byId.budget.status === 'unclear' && !riskHits.some((r) => r.category === 'budget')) {
      queueQuestion(70, 'What is the approximate budget range and payment milestone schedule you have in mind?');
    }

    if (byId.timeline && byId.timeline.status === 'missing') {
      queueQuestion(
        81,
        isOngoingRole
          ? 'What is your ideal start date and expected weekly/monthly posting or delivery cadence?'
          : 'When is your ideal target launch date?'
      );
    } else if (byId.timeline && byId.timeline.status === 'unclear' && !riskHits.some((r) => r.id === 'multi-approver')) {
      queueQuestion(68, 'What is the firm target launch date, and what milestones do we need to hit along the way?');
    }

    /* 3. Scope clarity & vague wording (lower priority than conflicts & commercial risks) */
    const scopeVague = activeVague.filter((v) => v.category === 'scope' && v.question);
    if (byId.scope && byId.scope.status !== 'confirmed') {
      if (scopeVague.length > 0) {
        scopeVague.slice(0, 2).forEach((v, idx) => {
          queueQuestion(58 - idx * 4, v.question);
        });
      } else if (!riskHits.some((r) => r.id === 'multi-scope-bundle')) {
        queueQuestion(66, 'Which specific pages, features, or deliverables should be included in phase 1?');
      }
    }

    const goalVague = goalFlags.find((g) => g.question);
    if (goalVague) {
      queueQuestion(54, goalVague.question);
    }

    if (byId.audience && byId.audience.status !== 'confirmed' && !riskHits.some((r) => r.category === 'audience')) {
      queueQuestion(52, 'Who is the primary target audience, and do you have existing brand assets or copy ready?');
    }

    /* Dynamically scale question cap based on brief length, conflicts & risk density */
    const issueCount = (riskHits ? riskHits.length : 0) + (conflicts ? conflicts.length : 0);
    const maxQuestions =
      wordCount >= 200 || issueCount >= 3
        ? 8
        : wordCount >= 100 || issueCount >= 2
          ? 6
          : 5;

    const questions = candidates
      .sort((a, b) => b.priority - a.priority)
      .slice(0, maxQuestions)
      .map((item) => item.text);

    const projectLabel =
      projectTypes && projectTypes.length === 1 ? projectTypes[0].label : 'project';

    if (questions.length === 0) {
      return `Hi! Thanks for sending such a clear brief for the ${projectLabel}. Could you confirm you're happy with the scope, timeline, and budget above so we can schedule kickoff?`;
    }

    const intro =
      (projectTypes && projectTypes.length > 1) || (conflicts && conflicts.length > 0)
        ? "Hi! Thanks for sharing all the details. Before we jump on a call and quote this accurately, could you clarify a few key scope and terms questions:"
        : `Hi! Excited about this project. To make sure we're aligned on the ${projectLabel}, could you clarify:`;

    const lines = [intro, ''];
    questions.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q}`);
    });

    return lines.join('\n');
  }

  function toMarkdown(brief) {
    const data = brief || {};
    const summary = data.summary || { confirmed: 0, unclear: 0, missing: 0 };
    const lines = [
      '# Actionable Project Brief',
      '',
      `> **Confirmed:** ${summary.confirmed} | **Unclear:** ${summary.unclear} | **Missing:** ${summary.missing}`,
      ''
    ];

    if (Array.isArray(data.conflicts) && data.conflicts.length > 0) {
      lines.push('## Potential Requirement Conflicts');
      for (const c of data.conflicts) {
        lines.push(`### [${c.badge}] ${c.title}`);
        lines.push(`- **Requirement A:** "${c.reqA}"`);
        lines.push(`- **Requirement B:** "${c.reqB}"`);
        if (c.question) lines.push(`- **Suggested Clarification:** ${c.question}`);
        lines.push('');
      }
    }

    for (const sec of data.sections || []) {
      const label = String(sec.badgeLabel || sec.status || '').toUpperCase();
      lines.push(`## [${label}] ${sec.title}`);
      lines.push(sec.content || '');
      lines.push('');
    }

    if (data.techScope && data.techScope.visible) {
      lines.push('## Technical Scope & Implied Modules');
      if (data.techScope.mentionedTech && data.techScope.mentionedTech.length > 0) {
        const list = data.techScope.mentionedTech.map((t) => `${t.label} (${t.category})`).join(', ');
        lines.push(`- **Client-Mentioned Tech:** ${list}`);
      } else {
        lines.push('- **Client-Mentioned Tech:** None specified');
      }
      if (data.techScope.excludedTech && data.techScope.excludedTech.length > 0) {
        lines.push(`- **Excluded Tech:** ${data.techScope.excludedTech.join(', ')}`);
      }
      if (data.techScope.impliedModules && data.techScope.impliedModules.length > 0) {
        lines.push('- **Implied Modules to Scope:**');
        for (const mod of data.techScope.impliedModules) {
          lines.push(`  - ${mod.name} (from "${mod.trigger}")`);
        }
      }
      if (data.techScope.recommendedStack && data.techScope.recommendedStack.length > 0) {
        lines.push('- **Suggested Stack Options:**');
        for (const rec of data.techScope.recommendedStack) {
          lines.push(`  - **${rec.layer}:** ${rec.options}`);
        }
      }
      lines.push('');
    }

    if (Array.isArray(data.checklist) && data.checklist.length > 0) {
      lines.push('## Next Steps Checklist');
      for (const item of data.checklist) {
        lines.push(`- [${item.done ? 'x' : ' '}] ${item.text}`);
      }
      lines.push('');
    }

    if (data.followupMessage && String(data.followupMessage).trim()) {
      lines.push('## Client Follow-up Message');
      lines.push(String(data.followupMessage).trim());
      lines.push('');
    }

    return lines.join('\n').trim();
  }

  function runSampleChecks(samples, rulesConfig) {
    return (samples || []).map((sample) => {
      const result = analyze(sample.text || '', rulesConfig);
      return {
        id: sample.id,
        label: sample.label,
        confirmed: result.summary.confirmed,
        unclear: result.summary.unclear,
        missing: result.summary.missing,
        highlights: result.highlights.length,
        sections: result.sections.length,
        conflicts: result.conflicts.length
      };
    });
  }

  return {
    countWords,
    analyze,
    toMarkdown,
    runSampleChecks
  };
});
