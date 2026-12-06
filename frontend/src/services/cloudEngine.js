import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const ALLOWED_PLATFORMS = ['X', 'Instagram', 'YouTube', 'Facebook', 'Other'];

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
  return String(key || '').toLowerCase().replace(/[\s_-]+/g, '').trim();
}

export function cleanPostText(rawText) {
  if (typeof rawText !== 'string') return '';
  return rawText.replace(/https?:\/\/\S+/gi, ' ').replace(/\s+/g, ' ').trim();
}

export function normalizePlatform(platform) {
  if (!platform || typeof platform !== 'string') return 'Other';
  const trimmed = platform.trim();
  const match = ALLOWED_PLATFORMS.find((p) => p.toLowerCase() === trimmed.toLowerCase());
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
    const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}${timePart ? `T${timePart}` : 'T00:00:00Z'}`;
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const direct = new Date(str);
  if (!Number.isNaN(direct.getTime())) return direct;
  return new Date();
}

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
  if (!detectedCommentColumn) {
    let bestCol = null;
    let bestAvgLen = 0;
    for (const col of columns) {
      const k = normalizeKey(col);
      if (PLATFORM_KEYS.has(k) || USERNAME_KEYS.has(k) || DATE_KEYS.has(k)) continue;
      let totalLen = 0;
      let nonNum = 0;
      for (const row of records.slice(0, 20)) {
        const val = String(row[col] ?? '').trim();
        if (val && Number.isNaN(Number(val))) {
          totalLen += val.length;
          nonNum += 1;
        }
      }
      const avg = nonNum > 0 ? totalLen / nonNum : 0;
      if (avg > bestAvgLen && avg >= 4) {
        bestAvgLen = avg;
        bestCol = col;
      }
    }
    detectedCommentColumn = bestCol;
  }
  return { columns, detectedCommentColumn };
}

export function normalizeRowToPost(row, idx = 0, fallbackTimestamp = new Date().toISOString(), columnMap = {}) {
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
  const usedKeys = new Set([columnMap.commentColumn, columnMap.platformColumn, columnMap.usernameColumn].filter(Boolean));

  for (const [rawKey, rawVal] of entries) {
    const k = normalizeKey(rawKey);
    const val = rawVal instanceof Date ? rawVal.toISOString() : String(rawVal ?? '').trim();
    if (!val) continue;
    if (!platform && PLATFORM_KEYS.has(k)) { platform = val; usedKeys.add(rawKey); }
    else if (!username && USERNAME_KEYS.has(k)) { username = val; usedKeys.add(rawKey); }
    else if (!content && CONTENT_KEYS.has(k)) { content = String(rawVal ?? ''); usedKeys.add(rawKey); }
    else if (!postTimestamp && DATE_KEYS.has(k)) { postTimestamp = val; usedKeys.add(rawKey); }
  }

  if (!content && !columnMap.commentColumn) {
    let longest = '';
    for (const [rawKey, rawVal] of entries) {
      if (usedKeys.has(rawKey)) continue;
      const val = String(rawVal ?? '').trim();
      if (val.length > longest.length && Number.isNaN(Number(val))) longest = String(rawVal ?? '');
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

export function validatePostRecord(record) {
  const errors = [];
  const platform = normalizePlatform(record?.platform);
  const username = typeof record?.username === 'string' && record.username.trim()
    ? record.username.trim()
    : 'anonymous';
  const rawContent = typeof record?.content === 'string' ? record.content : String(record?.content ?? '');
  const trimmed = rawContent.trim();
  const postTimestamp = parseFlexibleDate(record?.postTimestamp);

  if (username.length > 80) errors.push('Username must be 80 characters or fewer.');
  if (!trimmed || trimmed.length < 1 || trimmed.length > 5000) {
    errors.push('Comment text cannot be empty and must be under 5000 characters.');
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      platform,
      username: username.replace(/^@+/, ''),
      content: rawContent,
      cleanedContent: cleanPostText(rawContent),
      postTimestamp: postTimestamp.toISOString(),
    },
  };
}

export function deduplicatePosts(records) {
  const seen = new Set();
  const unique = [];
  let duplicateCount = 0;

  for (const rec of records) {
    const normalizedText = String(rec.content || '').toLowerCase().replace(/\s+/g, ' ').trim();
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

export async function parseBrowserFile(file) {
  if (!file || file.size === 0) throw new Error('Uploaded file is empty.');
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (ext === 'json') {
    const text = (await file.text()).replace(/^\uFEFF/, '').trim();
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
    if (!records.length) throw new Error('JSON file contains no records array.');
    return { records, detectedFormat: 'json' };
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', cellDates: true });
    const sheetName = wb.SheetNames[0];
    if (!sheetName) throw new Error('Excel workbook contains no sheets.');
    const records = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
    if (!records.length) throw new Error('Excel sheet contains no rows.');
    return { records, detectedFormat: 'excel' };
  }

  if (ext === 'pdf') {
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
    const pageTexts = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      // Group text items by Y coordinate (4px bucket tolerance so table cells on the same row stay together)
      const linesByY = new Map();
      for (const item of content.items) {
        if (!item.str || !item.str.trim()) continue;
        const rawY = item.transform[5];
        let bucketY = null;
        for (const existingY of linesByY.keys()) {
          if (Math.abs(existingY - rawY) <= 4) {
            bucketY = existingY;
            break;
          }
        }
        if (bucketY === null) {
          bucketY = rawY;
          linesByY.set(bucketY, []);
        }
        linesByY.get(bucketY).push({ x: item.transform[4], str: item.str });
      }
      const sortedYs = [...linesByY.keys()].sort((a, b) => b - a);
      for (const y of sortedYs) {
        const rowItems = linesByY.get(y).sort((a, b) => a.x - b.x);
        pageTexts.push(rowItems.map((it) => it.str).join(' ').trim());
      }
    }
    const rawLines = pageTexts
      .map((l) => l.trim())
      .filter((l) => {
        if (l.length < 4) return false;
        if (/^(page\s*)?\d+(\s*(of|\/)\s*\d+)?$/i.test(l)) return false;
        if (/^(s\.?\s*no\.?|id|no\.?)\s+(platform|user|username|post|content|text|comment)/i.test(l)) return false;
        return true;
      });
    if (!rawLines.length) throw new Error('No readable text lines found in PDF.');

    const isRowStart = (line) =>
      /^(\d+[.)]\s+|[•\-*]\s+|@[a-zA-Z0-9_.-]+\s*[:\-]|(X|Twitter|Instagram|YouTube|Facebook|Other)(\s*\||\s+@?\w+))/i.test(line);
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
    if (firstLower.includes(',') && (firstLower.includes('content') || firstLower.includes('post') || firstLower.includes('text') || firstLower.includes('comment') || firstLower.includes('review'))) {
      const csvParsed = Papa.parse(lines.join('\n'), { header: true, skipEmptyLines: true });
      if (csvParsed.data?.length) return { records: csvParsed.data, detectedFormat: 'pdf' };
    }

    const records = lines.map((line, idx) => {
      const pipeParts = line.split('|').map((s) => s.trim());
      if (pipeParts.length >= 3) {
        return { platform: pipeParts[0], username: pipeParts[1].replace(/^@/, ''), content: pipeParts.slice(2).join(' ') };
      }
      const mentionMatch = line.match(/^@([a-zA-Z0-9_.-]+)\s*[:\-]\s*(.+)$/);
      if (mentionMatch) {
        return { platform: 'Other', username: mentionMatch[1], content: mentionMatch[2] };
      }
      return { platform: 'Other', username: `pdf_record_${idx + 1}`, content: line };
    });
    return { records, detectedFormat: 'pdf' };
  }

  const text = (await file.text()).replace(/^\uFEFF/, '').trim();
  if (!text) throw new Error('Uploaded CSV file is empty.');
  const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
  if (!parsed.data?.length) throw new Error('CSV file contains no data rows.');
  return { records: parsed.data, detectedFormat: 'csv' };
}

export function simulateHdfsStorage({
  datasetId,
  fileName,
  recordCount,
  sizeBytes,
  recordsPerBlock = 25,
  replicationFactor = 3,
}) {
  const safeName = (fileName || 'dataset.csv').replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase();
  const hdfsPath = `/user/hadoop/social_media/datasets/${datasetId.slice(0, 8)}_${safeName}`;
  const blockCount = Math.max(1, Math.ceil(Math.max(1, recordCount) / recordsPerBlock));
  const avgBlockBytes = Math.max(512, Math.ceil(Math.max(512, sizeBytes) / blockCount));
  const nodes = ['datanode-01', 'datanode-02', 'datanode-03', 'datanode-04'];
  const blocks = [];
  const logs = [];

  for (let i = 0; i < blockCount; i++) {
    const startRecord = i * recordsPerBlock + 1;
    const endRecord = Math.min(recordCount, (i + 1) * recordsPerBlock);
    const blockId = `blk_${1000 + i}_${Math.random().toString(16).slice(2, 8)}`;
    const replicas = [];
    for (let r = 0; r < replicationFactor; r++) {
      const nodeId = nodes[(i + r) % nodes.length];
      replicas.push({ nodeId, rack: r < 2 ? '/rack-a' : '/rack-b', status: 'Replicated' });
    }
    blocks.push({
      blockId,
      index: i + 1,
      sizeBytes: avgBlockBytes,
      recordRange: `${startRecord}-${Math.max(startRecord, endRecord)}`,
      checksum: `CRC32C-${Math.random().toString(16).slice(2, 10)}`,
      replicationFactor,
      replicationStatus: 'Healthy (3/3)',
      replicas,
    });
    logs.push({
      action: 'BLOCK_ALLOCATED',
      hdfsPath,
      blockId,
      node: replicas.map((r) => r.nodeId).join(', '),
      status: 'Completed',
      details: `Allocated simulated HDFS block #${i + 1} (${avgBlockBytes} bytes) with ${replicationFactor}x replication.`,
    });
  }

  return { hdfsPath, blockCount, replicationFactor, blocks, logs };
}
