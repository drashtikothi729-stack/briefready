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

  function detectProjectType(text, projectTypes) {
    for (const type of projectTypes || []) {
      for (const kw of type.keywords || []) {
        const regex = buildPhraseRegex(kw);
        if (!regex) continue;
        const hit = regex.exec(text);
        if (hit && hit[0] && !isNegated(text, hit.index, hit.index + hit[0].length)) {
          return {
            id: type.id,
            label: type.label || hit[0].toLowerCase(),
            keyword: hit[0],
            start: hit.index,
            end: hit.index + hit[0].length,
            coreSummary: type.coreSummary || `Building a ${type.label || 'project'} for the client.`
          };
        }
      }
    }
    return null;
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

  function analyzeTechScope(text, projectType, techConfig) {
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

    const isTechProject = Boolean(projectType && techProjectIds.has(projectType.id));
    const visible = isTechProject || mentionedTech.length > 0 || impliedModules.length > 0;

    const recommendedStack = [];
    if (visible) {
      const typeId = projectType && techProjectIds.has(projectType.id) ? projectType.id : 'default';
      const recs =
        (cfg.stackRecommendations && (cfg.stackRecommendations[typeId] || cfg.stackRecommendations.default)) || [];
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
        techScope: null
      };
    }

    const projectType = detectProjectType(text, config.projectTypes);
    const { techHighlights, techScope } = analyzeTechScope(text, projectType, config.techScope);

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

    /* Build clean non-overlapping inline highlights */
    const highlightPool = [
      ...criticalCandidates,
      ...vagueCandidates
    ];

    if (projectType) {
      highlightPool.push({
        start: projectType.start,
        end: projectType.end,
        text: projectType.keyword,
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

    const concreteDeliverables = uniqueLabels(deliverableHits.map((h) => h.text), 6);
    const concreteTimeline = uniqueLabels(timelineConcreteHits.map((h) => h.text), 4);
    const concreteBudget = uniqueLabels(budgetConcreteHits.map((h) => h.text), 3);
    const concreteGoals = uniqueLabels(goalConcreteHits.map((h) => h.text), 3);
    const concreteAudience = uniqueLabels(audienceHits.map((h) => h.text), 3);
    const concreteAssets = uniqueLabels(brandAssetHits.map((h) => h.text), 4);

    const sections = [];
    const checklist = [];

    /* 1. Project Core */
    const coreMeta = getSectionMeta(config, 'core', 'Project Core');
    if (projectType || concreteGoals.length > 0) {
      let content = projectType
        ? `Project type: ${projectType.label}, as stated by the client.`
        : `Client shared a goal around ${formatQuotedList(concreteGoals, 2)}.`;
      if (projectType && concreteGoals.length > 0) {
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
      checklist.push({
        id: 'confirm-core',
        text: 'Confirm main project type and measurable goal',
        done: false
      });
    }

    /* 2. Scope & Deliverables */
    const scopeMeta = getSectionMeta(config, 'scope', 'Scope & Deliverables');
    if (concreteDeliverables.length > 0 && scopeFlags.length === 0) {
      sections.push({
        id: 'scope',
        status: 'confirmed',
        badgeLabel: scopeMeta.confirmedLabel,
        title: scopeMeta.title,
        content: `Identified deliverables: ${concreteDeliverables.join(', ')}. Confirm page/screen counts and what is out of scope before kickoff.`
      });
    } else if (concreteDeliverables.length > 0 && scopeFlags.length > 0) {
      const quoted = formatQuotedList(scopeFlags.map((s) => s.text), 3);
      sections.push({
        id: 'scope',
        status: 'unclear',
        badgeLabel: scopeMeta.unclearLabel,
        title: scopeMeta.title,
        content: `Draft deliverables noted (${concreteDeliverables.join(', ')}), but ambiguous wording remains: ${quoted}. Clarify exact features and visual references.`
      });
      checklist.push({
        id: 'clarify-scope',
        text: 'Clarify design examples and exact deliverables with client',
        done: false
      });
    } else if (scopeFlags.length > 0) {
      const quoted = formatQuotedList(scopeFlags.map((s) => s.text), 3);
      sections.push({
        id: 'scope',
        status: 'unclear',
        badgeLabel: scopeMeta.unclearLabel,
        title: scopeMeta.title,
        content: `Ambiguous requirements: ${quoted}. Specific features, page or screen count, and visual branding direction need to be defined.`
      });
      checklist.push({
        id: 'clarify-scope',
        text: 'Clarify design examples and feature list with client',
        done: false
      });
    } else {
      sections.push({
        id: 'scope',
        status: 'missing',
        badgeLabel: scopeMeta.missingLabel,
        title: scopeMeta.title,
        content: 'No concrete deliverables or features were listed. Specify exact outputs, revisions, and visual style expectations.'
      });
      checklist.push({
        id: 'define-scope',
        text: 'Define concrete deliverables and revision limits',
        done: false
      });
    }

    if (excludedItems.length > 0) {
      const scopeSec = sections.find((s) => s.id === 'scope');
      if (scopeSec) scopeSec.content += ` Excluded by the client: ${excludedItems.join(', ')}.`;
    }

    /* 3. Schedule & Deadlines */
    const timeMeta = getSectionMeta(config, 'timeline', 'Schedule & Deadlines');
    if (concreteTimeline.length > 0 && timelineFlags.length === 0) {
      sections.push({
        id: 'timeline',
        status: 'confirmed',
        badgeLabel: timeMeta.confirmedLabel,
        title: timeMeta.title,
        content: `Schedule references found: ${concreteTimeline.join(', ')}. Confirm review turnaround times and final sign-off dates.`
      });
    } else if (concreteTimeline.length > 0 && timelineFlags.length > 0) {
      const quoted = formatQuotedList(timelineFlags.map((t) => t.text), 2);
      sections.push({
        id: 'timeline',
        status: 'unclear',
        badgeLabel: timeMeta.unclearLabel,
        title: timeMeta.title,
        content: `Mentions ${concreteTimeline.join(', ')}, alongside uncertain timing (${quoted}). Lock in concrete milestone and launch dates.`
      });
      checklist.push({
        id: 'lock-timeline',
        text: 'Lock down launch date & milestone timeline',
        done: false
      });
    } else if (timelineFlags.length > 0) {
      const quoted = formatQuotedList(timelineFlags.map((t) => t.text), 2);
      sections.push({
        id: 'timeline',
        status: 'missing',
        badgeLabel: timeMeta.missingLabel,
        title: timeMeta.title,
        content: `${quoted} does not establish a firm launch date. A realistic milestone schedule (draft, review, and launch) needs to be agreed upon.`
      });
      checklist.push({
        id: 'lock-timeline',
        text: 'Lock down launch date & timeline',
        done: false
      });
    } else {
      sections.push({
        id: 'timeline',
        status: 'missing',
        badgeLabel: timeMeta.missingLabel,
        title: timeMeta.title,
        content: 'No launch date, milestone, or turnaround window was mentioned. Set a target delivery schedule before starting work.'
      });
      checklist.push({
        id: 'lock-timeline',
        text: 'Lock down launch date & timeline',
        done: false
      });
    }

    /* 4. Financials & Terms */
    const budgetMeta = getSectionMeta(config, 'budget', 'Financials & Terms');
    if (concreteBudget.length > 0 && budgetFlags.length === 0) {
      const hasTerms = /\b(deposit|milestone|50\/50|upfront|net\s*\d+|retainer|hourly|fixed[- ]?price)\b/i.test(text);
      sections.push({
        id: 'budget',
        status: 'confirmed',
        badgeLabel: budgetMeta.confirmedLabel,
        title: budgetMeta.title,
        content: hasTerms
          ? `Budget and terms noted: ${concreteBudget.join(', ')}. Include these figures directly in the proposal/contract.`
          : `Budget noted: ${concreteBudget.join(', ')}. Confirm payment schedule (for example: upfront deposit and milestone split).`
      });
      if (!hasTerms) {
        checklist.push({
          id: 'confirm-terms',
          text: 'Confirm deposit & milestone payment terms',
          done: false
        });
      }
    } else if (concreteBudget.length > 0 && budgetFlags.length > 0) {
      const quoted = formatQuotedList(budgetFlags.map((b) => b.text), 2);
      sections.push({
        id: 'budget',
        status: 'unclear',
        badgeLabel: budgetMeta.unclearLabel,
        title: budgetMeta.title,
        content: `Mentions ${concreteBudget.join(', ')}, but wording like ${quoted} keeps pricing ambiguous. Confirm a fixed cap and payment terms.`
      });
      checklist.push({
        id: 'establish-budget',
        text: 'Confirm fixed budget cap & milestone terms',
        done: false
      });
    } else if (budgetFlags.length > 0) {
      const quoted = formatQuotedList(budgetFlags.map((b) => b.text), 2);
      sections.push({
        id: 'budget',
        status: 'missing',
        badgeLabel: budgetMeta.missingLabel,
        title: budgetMeta.title,
        content: `${quoted} lacks numeric scope. Establish a budget range and milestone payment terms before beginning.`
      });
      checklist.push({
        id: 'establish-budget',
        text: 'Establish budget & milestone terms',
        done: false
      });
    } else {
      sections.push({
        id: 'budget',
        status: 'missing',
        badgeLabel: budgetMeta.missingLabel,
        title: budgetMeta.title,
        content: 'No budget range or payment structure was provided. Agree on pricing boundaries and payment milestones first.'
      });
      checklist.push({
        id: 'establish-budget',
        text: 'Establish budget & milestone terms',
        done: false
      });
    }

    /* 5. Audience & Brand Context (shown when mentioned or on longer threads) */
    const audMeta = getSectionMeta(config, 'audience', 'Audience & Brand Context');
    if (concreteAudience.length > 0 || concreteAssets.length > 0) {
      const parts = [];
      if (concreteAudience.length > 0) parts.push(`Audience signals: ${concreteAudience.join(', ')}.`);
      if (concreteAssets.length > 0) parts.push(`Assets/constraints: ${concreteAssets.join(', ')}.`);
      sections.push({
        id: 'audience',
        status: concreteAudience.length > 0 ? 'confirmed' : 'unclear',
        badgeLabel: concreteAudience.length > 0 ? audMeta.confirmedLabel : audMeta.unclearLabel,
        title: audMeta.title,
        content: parts.join(' ')
      });
      if (concreteAudience.length === 0) {
        checklist.push({
          id: 'confirm-audience',
          text: 'Confirm primary target audience',
          done: false
        });
      }
    } else if (wordCount >= 45) {
      sections.push({
        id: 'audience',
        status: 'missing',
        badgeLabel: audMeta.missingLabel,
        title: audMeta.title,
        content: 'Target audience and existing brand assets (logo, copy, Figma files) were not specified in this thread.'
      });
      checklist.push({
        id: 'confirm-audience',
        text: 'Request brand assets and confirm target audience',
        done: false
      });
    }

    if (checklist.length === 0) {
      checklist.push({
        id: 'kickoff-ready',
        text: 'Send brief summary for final client sign-off',
        done: false
      });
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
    } else if (activeCritical.length > 0) {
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
      projectLabel: projectType ? projectType.label : 'project',
      sections,
      activeVague,
      goalFlags
    });

    return {
      highlights,
      diagnostics: { chips },
      summary,
      sections,
      checklist,
      followupMessage,
      techScope
    };
  }

  function buildFollowupMessage({ projectLabel, sections, activeVague, goalFlags }) {
    const questions = [];
    const seen = new Set();

    function addQuestion(q) {
      const clean = String(q || '').trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key) && questions.length < 5) {
        seen.add(key);
        questions.push(clean);
      }
    }

    const byId = {};
    for (const sec of sections) {
      byId[sec.id] = sec;
    }

    /* Prioritize scope clarity first */
    const scopeVague = activeVague.find((v) => v.category === 'scope' && v.question);
    if (byId.scope && byId.scope.status !== 'confirmed') {
      if (scopeVague) {
        addQuestion(scopeVague.question);
      } else {
        addQuestion('Which specific pages, features, or deliverables should be included in phase 1?');
      }
    }

    /* Schedule */
    if (byId.timeline && byId.timeline.status !== 'confirmed') {
      addQuestion('When is your ideal target launch date?');
    }

    /* Budget */
    if (byId.budget && byId.budget.status !== 'confirmed') {
      addQuestion('What is the approximate budget range you have in mind?');
    }

    /* Core goal / measurable target */
    const goalVague = goalFlags.find((g) => g.question);
    if (byId.core && byId.core.status !== 'confirmed') {
      addQuestion('What main problem should this project solve, and how will we measure success?');
    } else if (goalVague) {
      addQuestion(goalVague.question);
    }

    /* Audience / assets */
    if (byId.audience && byId.audience.status !== 'confirmed') {
      addQuestion('Who is the primary target audience, and do you have existing brand assets or copy ready?');
    }

    if (questions.length === 0) {
      return `Hi! Thanks for sending such a clear brief for the ${projectLabel}. Could you confirm you're happy with the scope, timeline, and budget above so we can schedule kickoff?`;
    }

    const lines = [
      `Hi! Excited about this project. To make sure we're aligned on the ${projectLabel}, could you clarify:`,
      ''
    ];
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
        sections: result.sections.length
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
