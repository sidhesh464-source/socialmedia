const TAMIL_SCRIPT_REGEX = /[\u0B80-\u0BFF]/;

const TANGLISH_MARKERS = new Set([
  'semma', 'sema', 'mass', 'massu', 'veralevel', 'vera', 'level', 'adipoli',
  'tharam', 'tharama', 'arumai', 'kalakkal', 'nalla', 'nallave', 'nallaruku',
  'nallairuku', 'iruku', 'irukku', 'illa', 'illai', 'pidichiruku', 'pidikum',
  'pidikala', 'pidikavilla', 'mokka', 'mokkai', 'kevalam', 'kevalama',
  'kaduppu', 'sothappal', 'kashtam', 'thappu', 'mosam', 'mosama', 'kuppai',
  'kuppa', 'romba', 'migavum', 'aana', 'da', 'bro', 'machan', 'machi',
  'nanba', 'thala', 'pakka', 'gethu', 'sumar', 'paravala', 'santhosham',
  'magizhchi', 'azhagu', 'azhaga', 'intha', 'andha', 'enna', 'epdi',
]);

/**
 * AGENT 3: Language Detection Agent
 * - Detects English, Tamil (Unicode), Tanglish (Romanized Tamil), and Mixed
 * - Preserves original text without unreliable automatic translations
 */
export function detectCommentLanguage(text) {
  const raw = String(text || '');
  const hasTamilScript = TAMIL_SCRIPT_REGEX.test(raw);
  const hasLatinScript = /[a-zA-Z]/.test(raw);

  const tokens = raw
    .toLowerCase()
    .replace(/[^\w\s']/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const matchedTanglish = tokens.filter((t) => TANGLISH_MARKERS.has(t));

  if (hasTamilScript && hasLatinScript) {
    return {
      language: 'Mixed',
      confidence: 0.92,
      detectedMarkers: matchedTanglish.slice(0, 5),
    };
  }

  if (hasTamilScript) {
    return {
      language: 'Tamil',
      confidence: 0.96,
      detectedMarkers: ['tamil_unicode'],
    };
  }

  if (matchedTanglish.length > 0) {
    const englishTokens = tokens.filter((t) => !TANGLISH_MARKERS.has(t));
    const language = englishTokens.length >= 2 ? 'Tanglish' : 'Tanglish';
    return {
      language,
      confidence: Math.min(0.95, Number((0.7 + matchedTanglish.length * 0.08).toFixed(2))),
      detectedMarkers: matchedTanglish.slice(0, 5),
    };
  }

  return {
    language: 'English',
    confidence: hasLatinScript ? 0.9 : 0.6,
    detectedMarkers: [],
  };
}

export function runLanguageAgent(cleanedRecords) {
  const startTime = performance.now();
  const languageCounts = { English: 0, Tamil: 0, Tanglish: 0, Mixed: 0 };

  const enriched = cleanedRecords.map((rec) => {
    const langInfo = detectCommentLanguage(rec.originalComment || rec.content || '');
    languageCounts[langInfo.language] = (languageCounts[langInfo.language] || 0) + 1;
    return {
      ...rec,
      language: langInfo.language,
      languageConfidence: langInfo.confidence,
      languageMarkers: langInfo.detectedMarkers,
    };
  });

  return {
    agent: 'Agent 3: Language Detection Agent',
    status: 'Completed',
    languageCounts,
    records: enriched,
    durationMs: Math.max(1, Math.round(performance.now() - startTime)),
  };
}
