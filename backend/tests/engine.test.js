import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { cleanPostText, deduplicatePosts, validatePostRecord } from '../src/engine/textCleaner.js';
import { simulateHdfsStorage } from '../src/engine/hdfsSimulator.js';
import { parseDatasetBuffer, normalizeRowToPost, detectColumns } from '../src/engine/fileParser.js';
import { runMultiAgentPipeline } from '../src/engine/multiAgentEngine.js';

function fakeOpenRouter() {
  return async (_url, options) => {
    const body = JSON.parse(options.body);
    const userContent = body.messages.find((message) => message.role === 'user').content;
    const input = JSON.parse(userContent.split('\n\n').at(-1));
    const predictions = input.map((record) => {
      const text = record.comment.toLowerCase();
      const sentiment = text.includes('fixture-positive') ? 'Positive'
        : text.includes('fixture-negative') ? 'Negative'
          : text.includes('fixture-uncertain') ? 'Uncertain' : 'Neutral';
      return {
        id: record.id,
        language: text.includes('tanglish') ? 'Tanglish' : 'English',
        sentiment,
        confidence: sentiment === 'Uncertain' ? 0.45 : 0.92,
        rationale: 'Deterministic test fixture output.',
        sarcasmDetected: false,
      };
    });
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ predictions }) } }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
}

async function withFakeOpenRouter(callback) {
  const originalFetch = global.fetch;
  const originalKey = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = 'test-key';
  global.fetch = fakeOpenRouter();
  try { return await callback(); }
  finally {
    global.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = originalKey;
  }
}

test('1. 50 comments: exactly 50 validated predictions and aggregate totals match', async () => withFakeOpenRouter(async () => {
  const records = [
    ...Array.from({ length: 20 }, (_, i) => ({ id: `p_${i}`, platform: 'X', content: `fixture-positive ${i}` })),
    ...Array.from({ length: 15 }, (_, i) => ({ id: `n_${i}`, platform: 'Instagram', content: `fixture-neutral ${i}` })),
    ...Array.from({ length: 10 }, (_, i) => ({ id: `neg_${i}`, platform: 'YouTube', content: `fixture-negative ${i}` })),
    ...Array.from({ length: 5 }, (_, i) => ({ id: `u_${i}`, platform: 'Facebook', content: `fixture-uncertain ${i}` })),
  ];
  const result = await runMultiAgentPipeline(records);
  assert.equal(result.totalRecords, 50);
  assert.equal(result.processedRecords, 50);
  assert.equal(result.mapperOutputs.length, 50);
  assert.equal(result.positiveCount, 20);
  assert.equal(result.neutralCount, 15);
  assert.equal(result.negativeCount, 10);
  assert.equal(result.uncertainCount, 5);
  assert.equal(result.positiveCount + result.negativeCount + result.neutralCount + result.uncertainCount, 50);
  assert.equal(result.mapperOutputs[0].originalText, 'fixture-positive 0');
  assert.equal(result.agentRun.agents.length, 6);
  assert.ok(Math.abs(result.positivePercentage + result.negativePercentage + result.neutralPercentage + result.uncertainPercentage - 100) < 0.05);
}));

test('2. 100 comments: one prediction per input and original text preserved', async () => withFakeOpenRouter(async () => {
  const records = Array.from({ length: 100 }, (_, i) => ({
    id: `c_${i}`,
    platform: i % 2 === 0 ? 'X' : 'YouTube',
    content: i % 3 === 0 ? `fixture-positive comment ${i}` : i % 3 === 1 ? `fixture-negative comment ${i}` : `neutral text ${i}`,
  }));
  const result = await runMultiAgentPipeline(records);
  assert.equal(result.processedRecords, 100);
  assert.equal(result.mapperOutputs.length, 100);
  assert.equal(result.mapperOutputs[0].originalText, 'fixture-positive comment 0');
  assert.equal(new Set(result.mapperOutputs.map((row) => row.postId)).size, 100);
}));

test('3. Empty records are skipped and explicitly reported', async () => withFakeOpenRouter(async () => {
  const result = await runMultiAgentPipeline([
    { id: 'a', content: 'fixture-positive' },
    { id: 'b', content: '   ' },
    { id: 'c', content: 'fixture-negative' },
  ]);
  assert.equal(result.totalRecords, 2);
  assert.equal(result.processedRecords, 2);
  assert.equal(result.skippedRecords.length, 1);
}));

test('4. Duplicate comments remain separate records when IDs differ', async () => withFakeOpenRouter(async () => {
  const result = await runMultiAgentPipeline([
    { id: 'a', content: 'same fixture-positive comment' },
    { id: 'b', content: 'same fixture-positive comment' },
  ]);
  assert.equal(result.processedRecords, 2);
}));

test('5. Duplicate IDs are rejected before any prediction is saved', async () => withFakeOpenRouter(async () => {
  await assert.rejects(() => runMultiAgentPipeline([
    { id: 'same', content: 'fixture-positive' },
    { id: 'same', content: 'fixture-negative' },
  ]), /duplicate record IDs/i);
}));

test('6. Empty files and empty JSON buffers are rejected', async () => {
  await assert.rejects(() => parseDatasetBuffer(Buffer.from('', 'utf8'), 'empty.csv'), /empty/i);
  await assert.rejects(() => parseDatasetBuffer(Buffer.from('   ', 'utf8'), 'empty.json'), /empty/i);
  await assert.rejects(() => parseDatasetBuffer(Buffer.from('[]', 'utf8'), 'empty.json'), /no records/i);
});

test('7. Duplicate utility removes duplicate comments and preserves source text', () => {
  const { unique, duplicateCount } = deduplicatePosts([
    { platform: 'X', username: 'alice', content: 'Great product!!' },
    { platform: 'Instagram', username: 'bob', content: '  great product!!  ' },
    { platform: 'YouTube', username: 'charlie', content: 'Terrible audio.' },
  ]);
  assert.equal(unique.length, 2);
  assert.equal(duplicateCount, 1);
  assert.equal(unique[0].content, 'Great product!!');
});

test('8. Missing comment columns are detected', () => {
  const { detectedCommentColumn } = detectColumns([{ id: 1, likes: 25, shares: 4 }, { id: 2, likes: 10, shares: 1 }]);
  assert.equal(detectedCommentColumn, null);
});

test('9. CSV/Excel/JSON parsing, manual column mapping and HDFS simulation', async () => {
  const jsonBuf = Buffer.from(JSON.stringify([{ src: 'X', author: 'maya', user_feedback: 'Excellent tool!' }]), 'utf8');
  const jsonParsed = await parseDatasetBuffer(jsonBuf, 'feedback.json');
  assert.equal(jsonParsed.detectedFormat, 'json');
  const mapped = normalizeRowToPost(jsonParsed.records[0], 0, undefined, { commentColumn: 'user_feedback', platformColumn: 'src' });
  assert.equal(mapped.content, 'Excellent tool!');
  assert.equal(mapped.platform, 'X');
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet([{ platform: 'Instagram', username: 'bob', content: 'Great visual design!' }]);
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const xlsxParsed = await parseDatasetBuffer(xlsxBuf, 'posts.xlsx');
  assert.equal(xlsxParsed.detectedFormat, 'excel');
  assert.equal(xlsxParsed.records.length, 1);
  const hdfs = simulateHdfsStorage({ datasetId: 'ds_12345678', fileName: 'sample.csv', recordCount: 50, sizeBytes: 12000, recordsPerBlock: 25, replicationFactor: 3 });
  assert.equal(hdfs.blockCount, 2);
  assert.equal(hdfs.blocks[0].replicas.length, 3);
  assert.equal(cleanPostText('Text https://example.com link'), 'Text link');
  assert.equal(validatePostRecord({ content: 'valid comment' }).valid, true);
});
