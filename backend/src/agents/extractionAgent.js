import { detectColumns, normalizeRowToPost, parseDatasetBuffer } from '../engine/fileParser.js';

/**
 * AGENT 1: Data Extraction Agent
 * - Accepts CSV, XLSX, JSON (and PDF)
 * - Detects comment columns & honors manual column selection
 * - Preserves row IDs and original comments
 * - Verifies uploaded record count without silently skipping valid comments
 */
export async function runExtractionAgent({ buffer, fileName, records: directRecords, columnMap = {} }) {
  const startTime = performance.now();
  let rawRecords = [];
  let detectedFormat = 'json';

  if (buffer) {
    const parsed = await parseDatasetBuffer(buffer, fileName);
    rawRecords = parsed.records;
    detectedFormat = parsed.detectedFormat;
  } else if (Array.isArray(directRecords)) {
    rawRecords = directRecords;
  } else {
    throw new Error('Extraction Agent: No file buffer or records array provided.');
  }

  const { columns, detectedCommentColumn } = detectColumns(rawRecords);
  const activeCommentColumn = columnMap.commentColumn || detectedCommentColumn;

  if (!activeCommentColumn && !directRecords) {
    throw new Error(
      'Extraction Agent: Missing comment column. Please select a valid comment/text column.'
    );
  }

  const extractedRecords = rawRecords.map((row, idx) => {
    const rowId = row.rowId || row.id || `row_${String(idx + 1).padStart(4, '0')}`;
    const normalized = normalizeRowToPost(row, idx, undefined, {
      commentColumn: activeCommentColumn || undefined,
      platformColumn: columnMap.platformColumn || undefined,
      usernameColumn: columnMap.usernameColumn || undefined,
    });

    return {
      rowId: String(rowId),
      rowIndex: idx + 1,
      platform: normalized.platform,
      username: normalized.username,
      originalComment: normalized.content, // Preserves exact original comment text
      postTimestamp: normalized.postTimestamp,
    };
  });

  return {
    agent: 'Agent 1: Data Extraction Agent',
    status: 'Completed',
    detectedFormat,
    columns,
    selectedCommentColumn: activeCommentColumn,
    uploadedRowCount: rawRecords.length,
    extractedCount: extractedRecords.length,
    records: extractedRecords,
    durationMs: Math.max(1, Math.round(performance.now() - startTime)),
  };
}
