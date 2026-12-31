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

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function buildPhraseRegex(phrase) {
    const trimmed = String(phrase || '').trim();
    const escaped = escapeRegex(trimmed);
    const start = /^\w/.test(trimmed) ? '\\b' : '';
    const end = /\w$/.test(trimmed) ? '\\b' : '';
    return new RegExp(`${start}${escaped}${end}`, 'gi');
  }

  function collectUnique(list, value, seen) {
    const clean = String(value || '').trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      list.push(clean);
    }
  }

  function countWords(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }

  function estimateReadTimeSeconds(wordCount) {
    if (!wordCount || wordCount <= 0) return 0;
    return Math.ceil((wordCount / 200) * 60);
  }

  function evaluateRule(rule, text, wordCount) {
    const matches = [];
    const seen = new Set();
    let passed = false;
    let detail = '';

    if (rule.type === 'keywords_any') {
      for (const keyword of rule.keywords || []) {
        const hit = text.match(buildPhraseRegex(keyword));
        if (hit && hit[0]) {
          collectUnique(matches, hit[0], seen);
        }
      }
      passed = matches.length > 0;
      detail = passed
        ? `Found: ${matches.slice(0, 4).join(', ')}`
        : 'Not detected yet in your brief.';
    } else if (rule.type === 'regex_any') {
      for (const pattern of rule.patterns || []) {
        try {
          const regex = new RegExp(pattern, 'gi');
          const hits = text.match(regex) || [];
          for (const hit of hits) {
            collectUnique(matches, hit, seen);
          }
        } catch (err) {
          console.warn(`Invalid regex in rule "${rule.id}":`, pattern, err);
        }
      }
      passed = matches.length > 0;
      detail = passed
        ? `Detected: ${matches.slice(0, 4).join(', ')}`
        : 'No matching detail found in your brief.';
    } else if (rule.type === 'min_words') {
      const minWords = Number(rule.value) || 0;
      passed = wordCount >= minWords;
      detail = passed
        ? `${wordCount} words meets the ${minWords}-word minimum.`
        : `${wordCount} words so far — aim for at least ${minWords} words.`;
    } else if (rule.type === 'avoid_phrases') {
      if (wordCount === 0) {
        passed = false;
        detail = 'Add brief text to check for vague wording.';
      } else {
        for (const phrase of rule.phrases || []) {
          const hit = text.match(buildPhraseRegex(phrase));
          if (hit && hit[0]) {
            collectUnique(matches, hit[0], seen);
          }
        }
        const maxAllowed = Number(rule.maxAllowed) || 0;
        passed = matches.length <= maxAllowed;
        detail = passed
          ? 'No vague filler phrases detected.'
          : `Flagged wording: ${matches.join(', ')}`;
      }
    } else {
      detail = `Unknown rule type "${rule.type}".`;
    }

    return {
      id: rule.id,
      category: rule.category,
      title: rule.title,
      severity: rule.severity || 'info',
      weight: Number(rule.weight) || 0,
      passed,
      earned: passed ? Number(rule.weight) || 0 : 0,
      description: rule.description || '',
      fix: rule.fix || '',
      example: rule.example || '',
      matches,
      detail
    };
  }

  function analyze(briefText, rulesConfig) {
    const text = String(briefText || '');
    const wordCount = countWords(text);
    const rules = (rulesConfig && rulesConfig.rules) || [];
    const thresholds = Object.assign(
      { ready: 80, needsWork: 50 },
      (rulesConfig && rulesConfig.thresholds) || {}
    );

    const results = rules.map((rule) => evaluateRule(rule, text, wordCount));
    const maxScore = results.reduce((sum, r) => sum + r.weight, 0);
    const earnedScore = results.reduce((sum, r) => sum + r.earned, 0);
    const score = maxScore > 0 ? Math.round((earnedScore / maxScore) * 100) : 0;

    const passedCount = results.filter((r) => r.passed).length;
    const failedCount = results.length - passedCount;
    const criticalMissing = results.filter((r) => !r.passed && r.severity === 'critical').length;

    let status = 'incomplete';
    let statusLabel = 'Not Ready';
    let summary = 'Key fundamentals are missing. Fill in the highlighted sections before kicking off.';

    if (score >= thresholds.ready && criticalMissing === 0) {
      status = 'ready';
      statusLabel = 'Ready to Start';
      summary = failedCount === 0
        ? 'Every readiness check passed. This brief is clear to hand off.'
        : 'All critical requirements are covered. Fix the remaining suggestions for extra clarity.';
    } else if (score >= thresholds.needsWork || (score >= thresholds.ready && criticalMissing > 0)) {
      status = 'needs-work';
      statusLabel = criticalMissing > 0 ? 'Needs Revision (Critical)' : 'Needs Revision';
      summary = criticalMissing > 0
        ? `${criticalMissing} critical item(s) are still missing despite a solid overall score.`
        : 'Good foundation, but a few gaps remain that could cause rework later.';
    }

    return {
      score,
      maxScore,
      status,
      statusLabel,
      wordCount,
      readTimeSeconds: estimateReadTimeSeconds(wordCount),
      passedCount,
      failedCount,
      criticalMissing,
      results,
      summary
    };
  }

  function generateReportText(briefText, analysis) {
    const lines = [
      'BRIEFREADY READINESS REPORT',
      '===========================',
      `Score: ${analysis.score} / 100 (${analysis.statusLabel})`,
      `Words: ${analysis.wordCount} | Passed: ${analysis.passedCount}/${analysis.results.length} | Critical missing: ${analysis.criticalMissing}`,
      `Summary: ${analysis.summary}`,
      '',
      'CHECKLIST BREAKDOWN',
      '-------------------'
    ];

    for (const r of analysis.results) {
      const marker = r.passed ? '[PASS]' : r.severity === 'critical' ? '[CRITICAL]' : '[FIX]';
      lines.push(`${marker} ${r.title} (${r.earned}/${r.weight} pts) — ${r.detail}`);
      if (!r.passed && r.fix) {
        lines.push(`       Fix: ${r.fix}`);
      }
    }

    return lines.join('\n');
  }

  function runSampleChecks(samples, rulesConfig) {
    return (samples || []).map((sample) => {
      const analysis = analyze(sample.text || '', rulesConfig);
      const [min, max] = sample.expectedRange || [0, 100];
      const inRange = analysis.score >= min && analysis.score <= max;
      const statusOk = !sample.expectedStatus || analysis.status === sample.expectedStatus;
      return {
        id: sample.id,
        score: analysis.score,
        expectedRange: `${min}-${max}`,
        status: analysis.status,
        expectedStatus: sample.expectedStatus || 'any',
        pass: inRange && statusOk
      };
    });
  }

  return {
    countWords,
    estimateReadTimeSeconds,
    evaluateRule,
    analyze,
    generateReportText,
    runSampleChecks
  };
});
