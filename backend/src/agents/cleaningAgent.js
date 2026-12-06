import { cleanPostText, normalizePlatform } from '../engine/textCleaner.js';

/**
 * AGENT 2: Data Cleaning Agent
 * - Removes empty records
 * - Detects duplicate comments
 * - Preserves original comments
 * - Handles emojis and special characters safely
 * - Maintains an explicit audit log of removed records
 */
export function runCleaningAgent(extractedRecords) {
  const startTime = performance.now();
  const seenComments = new Set();
  const cleanedRecords = [];
  const removedAuditLog = [];

  for (const rec of extractedRecords) {
    const raw = typeof rec.originalComment === 'string'
      ? rec.originalComment
      : String(rec.originalComment ?? rec.content ?? '');
    const trimmed = raw.trim();

    if (!trimmed) {
      removedAuditLog.push({
        rowId: rec.rowId || rec.id || 'unknown',
        reason: 'EMPTY',
        sample: '',
      });
      continue;
    }

    const dedupeKey = trimmed.toLowerCase().replace(/\s+/g, ' ');
    if (seenComments.has(dedupeKey)) {
      removedAuditLog.push({
        rowId: rec.rowId || rec.id || 'unknown',
        reason: 'DUPLICATE',
        sample: trimmed.slice(0, 80),
      });
      continue;
    }

    seenComments.add(dedupeKey);
    cleanedRecords.push({
      ...rec,
      rowId: rec.rowId || rec.id,
      platform: normalizePlatform(rec.platform),
      username: String(rec.username || 'anonymous').replace(/^@+/, ''),
      originalComment: raw, // Original comment preserved verbatim
      cleanedComment: cleanPostText(raw),
    });
  }

  return {
    agent: 'Agent 2: Data Cleaning Agent',
    status: 'Completed',
    inputCount: extractedRecords.length,
    validCount: cleanedRecords.length,
    emptyRemovedCount: removedAuditLog.filter((r) => r.reason === 'EMPTY').length,
    duplicateRemovedCount: removedAuditLog.filter((r) => r.reason === 'DUPLICATE').length,
    removedAuditLog,
    records: cleanedRecords,
    durationMs: Math.max(1, Math.round(performance.now() - startTime)),
  };
}
