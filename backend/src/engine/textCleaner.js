const ALLOWED_PLATFORMS = ['X', 'Instagram', 'YouTube', 'Facebook', 'Other'];

/**
 * Normalizes whitespace for analysis while preserving original raw text separately.
 */
export function cleanPostText(rawText) {
  if (typeof rawText !== 'string') return '';
  return rawText
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePlatform(platform) {
  if (!platform || typeof platform !== 'string') return 'Other';
  const trimmed = platform.trim();
  const match = ALLOWED_PLATFORMS.find(
    (p) => p.toLowerCase() === trimmed.toLowerCase()
  );
  if (match) return match;
  if (trimmed.toLowerCase() === 'twitter') return 'X';
  return 'Other';
}

function parseFlexibleDate(value) {
  if (!value) return new Date();
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;

  const str = String(value).trim();
  const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+(.*))?$/);
  if (dmy) {
    const [, d, m, y, timePart] = dmy;
    const isoCandidate = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}${timePart ? `T${timePart}` : 'T00:00:00Z'}`;
    const parsedDmy = new Date(isoCandidate);
    if (!Number.isNaN(parsedDmy.getTime())) return parsedDmy;
  }

  const direct = new Date(str);
  if (!Number.isNaN(direct.getTime())) return direct;
  return new Date();
}

export function validatePostRecord(record) {
  const errors = [];
  const platform = normalizePlatform(record?.platform);
  const username =
    typeof record?.username === 'string' && record.username.trim()
      ? record.username.trim()
      : 'anonymous';
  // Preserve original comment text exactly (only check it is non-empty after trim)
  const rawContent = typeof record?.content === 'string' ? record.content : String(record?.content ?? '');
  const trimmedContent = rawContent.trim();
  const postTimestamp = parseFlexibleDate(record?.postTimestamp);

  if (username.length > 80) {
    errors.push('Username must be 80 characters or fewer.');
  }
  if (!trimmedContent || trimmedContent.length < 1 || trimmedContent.length > 5000) {
    errors.push('Comment text cannot be empty and must be under 5000 characters.');
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      platform,
      username: username.replace(/^@+/, ''),
      content: rawContent, // Preserves original comment text
      cleanedContent: cleanPostText(rawContent),
      postTimestamp: postTimestamp.toISOString(),
    },
  };
}

/**
 * Removes duplicate comments based on normalized comment text.
 */
export function deduplicatePosts(records) {
  const seen = new Set();
  const unique = [];
  let duplicateCount = 0;

  for (const rec of records) {
    const normalizedText = String(rec.content || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
    if (!normalizedText) continue;
    if (seen.has(normalizedText)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(normalizedText);
    unique.push(rec);
  }

  return { unique, duplicateCount };
}

export { ALLOWED_PLATFORMS };
