import path from 'path';
import { parse as parseCsv } from 'csv-parse/sync';
import * as XLSX from 'xlsx';
import { extractText } from 'unpdf';

const PLATFORM_KEYS = new Set([
  'platform', 'source', 'socialmedia', 'channel', 'network', 'app', 'site',
]);
const USERNAME_KEYS = new Set([
  'username', 'user', 'author', 'handle', 'screenname', 'account', 'name', 'userid', 'customer',
]);
const CONTENT_KEYS = new Set([
  'content', 'text', 'post', 'message', 'comment', 'comments', 'review', 'reviews',
  'feedback', 'tweet', 'body', 'description', 'caption', 'postcontent', 'posttext',
  'reviewtext', 'commenttext', 'socialcomment',
]);
const DATE_KEYS = new Set([
  'posttimestamp', 'timestamp', 'date', 'datetime', 'createdat', 'time', 'postedat',
]);

function normalizeKey(key) {
  return String(key || '')
    .toLowerCase()
    .replace(/[\s_-]+/g, '')
    .trim();
}

/**
 * Inspects column names from parsed records and auto-detects the comment column.
 */
export function detectColumns(records) {
  if (!Array.isArray(records) || records.length === 0) {
    return { columns: [], detectedCommentColumn: null };
  }
  const columns = Object.keys(records[0] || {});
  let detectedCommentColumn = null;

  for (const col of columns) {
    if (CONTENT_KEYS.has(normalizeKey(col))) {
      detectedCommentColumn = col;
      break;
    }
  }

  // Fallback: choose the column with longest average non-numeric string value (excluding platform/username/date)
  if (!detectedCommentColumn) {
    let bestCol = null;
    let bestAvgLen = 0;
    for (const col of columns) {
      const k = normalizeKey(col);
      if (PLATFORM_KEYS.has(k) || USERNAME_KEYS.has(k) || DATE_KEYS.has(k)) continue;
      let totalLen = 0;
      let nonNumericCount = 0;
      for (const row of records.slice(0, 20)) {
        const val = String(row[col] ?? '').trim();
        if (val && Number.isNaN(Number(val))) {
          totalLen += val.length;
          nonNumericCount += 1;
        }
      }
      const avg = nonNumericCount > 0 ? totalLen / nonNumericCount : 0;
      if (avg > bestAvgLen && avg >= 4) {
        bestAvgLen = avg;
        bestCol = col;
      }
    }
    detectedCommentColumn = bestCol;
  }

  return { columns, detectedCommentColumn };
}

/**
 * Maps a row object into { platform, username, content, postTimestamp },
 * honoring optional user-selected column names.
 */
export function normalizeRowToPost(
  row,
  idx = 0,
  fallbackTimestamp = new Date().toISOString(),
  columnMap = {}
) {
  let platform = '';
  let username = '';
  let content = '';
  let postTimestamp = '';

  if (columnMap.commentColumn && row[columnMap.commentColumn] !== undefined) {
    content = String(row[columnMap.commentColumn] ?? '');
  }
  if (columnMap.platformColumn && row[columnMap.platformColumn] !== undefined) {
    platform = String(row[columnMap.platformColumn] ?? '').trim();
  }
  if (columnMap.usernameColumn && row[columnMap.usernameColumn] !== undefined) {
    username = String(row[columnMap.usernameColumn] ?? '').trim();
  }

  const entries = Object.entries(row || {});
  const usedKeys = new Set(
    [columnMap.commentColumn, columnMap.platformColumn, columnMap.usernameColumn].filter(Boolean)
  );

  for (const [rawKey, rawVal] of entries) {
    const k = normalizeKey(rawKey);
    const val = rawVal instanceof Date ? rawVal.toISOString() : String(rawVal ?? '').trim();
    if (!val) continue;

    if (!platform && PLATFORM_KEYS.has(k)) {
      platform = val;
      usedKeys.add(rawKey);
    } else if (!username && USERNAME_KEYS.has(k)) {
      username = val;
      usedKeys.add(rawKey);
    } else if (!content && CONTENT_KEYS.has(k)) {
      content = String(rawVal ?? '');
      usedKeys.add(rawKey);
    } else if (!postTimestamp && DATE_KEYS.has(k)) {
      postTimestamp = val;
      usedKeys.add(rawKey);
    }
  }

  // Fallback only if no explicit commentColumn was passed
  if (!content && !columnMap.commentColumn) {
    let longest = '';
    for (const [rawKey, rawVal] of entries) {
      if (usedKeys.has(rawKey)) continue;
      const val = String(rawVal ?? '').trim();
      if (val.length > longest.length && Number.isNaN(Number(val))) {
        longest = String(rawVal ?? '');
      }
    }
    content = longest;
  }

  return {
    platform: platform || 'Other',
    username: (username || `user_${idx + 1}`).replace(/^@+/, ''),
    content,
    postTimestamp: postTimestamp || fallbackTimestamp,
  };
}

/**
 * Parses an uploaded dataset file (.csv, .xlsx, .xls, .pdf, .json) into raw record objects.
 */
export async function parseDatasetBuffer(buffer, originalName = 'dataset.csv') {
  if (!buffer || buffer.length === 0) {
    throw new Error('Uploaded file is empty.');
  }
  const ext = path.extname(originalName).toLowerCase();

  if (ext === '.json') {
    const text = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
    if (!text) throw new Error('Uploaded JSON file is empty.');
    const parsed = JSON.parse(text);
    const records = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.records)
      ? parsed.records
      : Array.isArray(parsed?.data)
      ? parsed.data
      : Array.isArray(parsed?.comments)
      ? parsed.comments
      : [];
    if (!records.length) {
      throw new Error('JSON file contains no records array.');
    }
    return { records, detectedFormat: 'json' };
  }

  if (ext === '.xlsx' || ext === '.xls') {
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('Excel workbook contains no sheets.');
    }
    const sheet = workbook.Sheets[firstSheetName];
    const records = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    if (!records.length) {
      throw new Error('Excel sheet contains no rows.');
    }
    return { records, detectedFormat: 'excel' };
  }

  if (ext === '.pdf') {
    const { text } = await extractText(new Uint8Array(buffer), { mergePages: true });
    const isNoiseLine = (l) => {
      if (l.length < 4) return true;
      if (/^(page\s*)?\d+(\s*(of|\/)\s*\d+)?$/i.test(l)) return true;
      if (/unlabelled\s+synthetic\s+test\s+data/i.test(l)) return true;
      if (/^(id|s\.?\s*no\.?|no\.?)\s+platform\s+user/i.test(l)) return true;
      if (/^platform\s+username\s+(post|content|comment)/i.test(l)) return true;
      if (/^(hadoop-based\s+social\s+media|unlabelled\s+sample\s+input|testing\s+purpose:|note:|website\s+should\s+determine|records\s+to\s+csv)/i.test(l)) return true;
      return false;
    };

    const rawLines = String(text || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => !isNoiseLine(l));

    if (!rawLines.length) {
      throw new Error('No readable text lines found in PDF.');
    }

    // Detect structured numbered table rows: "1 X @arun_reviews This new phone..."
    const tableRowRegex = /^(\d+)\s+(X|Twitter|Instagram|YouTube|Facebook|Other)\s+(@?\S+)\s+(.+)$/i;
    const tableRowMatches = rawLines.filter((l) => tableRowRegex.test(l));

    if (tableRowMatches.length >= 2) {
      const records = tableRowMatches.map((line) => {
        const m = line.match(tableRowRegex);
        return {
          platform: m[2],
          username: m[3].replace(/^@/, ''),
          content: m[4].trim(),
        };
      });
      return { records, detectedFormat: 'pdf' };
    }

    const isRowStart = (line) =>
      /^(\d+[.)]\s+|[•\-*]\s+|@[a-zA-Z0-9_.-]+\s*[:\-]|(X|Twitter|Instagram|YouTube|Facebook|Other)\s*\|)/i.test(line);
    const hasStructuredStarts =
      rawLines.filter(isRowStart).length >= Math.max(2, Math.floor(rawLines.length * 0.3));

    const lines = [];
    if (hasStructuredStarts) {
      for (const line of rawLines) {
        if (isRowStart(line) || lines.length === 0) {
          lines.push(line.replace(/^\d+[.)]\s+|^[•\-*]\s+/, '').trim());
        } else {
          lines[lines.length - 1] = `${lines[lines.length - 1]} ${line}`.trim();
        }
      }
    } else {
      lines.push(...rawLines);
    }

    const firstLower = lines[0].toLowerCase();
    if (
      firstLower.includes(',') &&
      (firstLower.includes('content') ||
        firstLower.includes('post') ||
        firstLower.includes('text') ||
        firstLower.includes('comment') ||
        firstLower.includes('review'))
    ) {
      try {
        const csvRecords = parseCsv(lines.join('\n'), {
          columns: true,
          skip_empty_lines: true,
          trim: true,
          relax_column_count: true,
        });
        if (csvRecords.length > 0) {
          return { records: csvRecords, detectedFormat: 'pdf' };
        }
      } catch {
        // Fall back to line-by-line extraction
      }
    }

    const records = lines.map((line, idx) => {
      const pipeParts = line.split('|').map((s) => s.trim());
      if (pipeParts.length >= 3) {
        return {
          platform: pipeParts[0],
          username: pipeParts[1].replace(/^@/, ''),
          content: pipeParts.slice(2).join(' '),
        };
      }
      const mentionMatch = line.match(/^@([a-zA-Z0-9_.-]+)\s*[:\-]\s*(.+)$/);
      if (mentionMatch) {
        return {
          platform: 'Other',
          username: mentionMatch[1],
          content: mentionMatch[2],
        };
      }
      return {
        platform: 'Other',
        username: `pdf_record_${idx + 1}`,
        content: line,
      };
    });

    return { records, detectedFormat: 'pdf' };
  }

  // Default: CSV
  const csvString = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
  if (!csvString) {
    throw new Error('Uploaded CSV file is empty.');
  }
  const records = parseCsv(csvString, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
  });
  if (!records.length) {
    throw new Error('CSV file contains no data rows.');
  }
  return { records, detectedFormat: 'csv' };
}
