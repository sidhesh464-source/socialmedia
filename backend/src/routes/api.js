import express from 'express';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import { v4 as uuidv4 } from 'uuid';
import { isFirebaseConfigured, firebaseInitError } from '../config/firebase.js';
import { verifyAuth, requireAdmin } from '../middleware/auth.js';
import { dataStore } from '../data/store.js';
import {
  validatePostRecord,
  deduplicatePosts,
} from '../engine/textCleaner.js';
import { parseDatasetBuffer, normalizeRowToPost, detectColumns } from '../engine/fileParser.js';
import { simulateHdfsStorage } from '../engine/hdfsSimulator.js';
import { runMultiAgentPipeline } from '../engine/multiAgentEngine.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit for CSV, Excel, PDF
});

// Public health check
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Hadoop-Based Social Media Sentiment Analysis API',
    firebaseMode: isFirebaseConfigured ? 'cloud-firestore' : 'not-configured',
    firebaseInitError: isFirebaseConfigured ? null : firebaseInitError,
    aiProvider: 'OpenRouter',
    aiConfigured: Boolean(process.env.OPENROUTER_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

// All routes below require authentication
router.use(verifyAuth);

// POST /api/posts - Add a single social media post manually
router.post('/posts', async (req, res) => {
  try {
    const { valid, errors, normalized } = validatePostRecord(req.body);
    if (!valid) {
      return res.status(400).json({ error: 'Validation failed', details: errors });
    }

    const now = new Date().toISOString();
    let datasetId = req.body.datasetId;

    if (!datasetId) {
      // Attach to or create a "Manual Input Collection" dataset for this user
      const existingDatasets = await dataStore.listCollection('datasets', {
        createdBy: req.user.uid,
        sourceType: 'manual',
      });
      if (existingDatasets.length > 0) {
        datasetId = existingDatasets[0].id;
      } else {
        datasetId = `ds_${uuidv4().slice(0, 8)}`;
        const hdfs = simulateHdfsStorage({
          datasetId,
          fileName: 'manual_input_stream.csv',
          recordCount: 1,
          sizeBytes: Buffer.byteLength(normalized.content, 'utf8'),
        });
        await dataStore.setDoc('datasets', datasetId, {
          id: datasetId,
          name: 'Manual Social Media Collection',
          fileName: 'manual_input_stream.csv',
          sourceType: 'manual',
          platform: 'Mixed',
          recordCount: 0,
          duplicateCount: 0,
          sizeBytes: 0,
          status: 'Completed',
          hdfsPath: hdfs.hdfsPath,
          blockCount: hdfs.blockCount,
          replicationFactor: hdfs.replicationFactor,
          blocks: hdfs.blocks,
          isHdfsSimulation: true,
          createdBy: req.user.uid,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    // Check duplicate in existing dataset posts
    const existingPosts = await dataStore.listCollection('socialMediaPosts', { datasetId }, 1000);
    const isDuplicate = existingPosts.some(
      (p) =>
        p.platform.toLowerCase() === normalized.platform.toLowerCase() &&
        p.username.toLowerCase() === normalized.username.toLowerCase() &&
        p.cleanedContent.toLowerCase() === normalized.cleanedContent.toLowerCase()
    );

    if (isDuplicate) {
      return res.status(409).json({
        error: 'Duplicate record detected in this dataset.',
      });
    }

    const postId = `post_${uuidv4().slice(0, 10)}`;
    const postDoc = {
      id: postId,
      datasetId,
      ...normalized,
      sentiment: 'Unprocessed',
      score: null,
      confidence: null,
      matchedPositive: [],
      matchedNegative: [],
      createdBy: req.user.uid,
      createdAt: now,
    };

    await dataStore.setDoc('socialMediaPosts', postId, postDoc);

    const ds = await dataStore.getDoc('datasets', datasetId);
    if (ds) {
      const newCount = (ds.recordCount || 0) + 1;
      const newSize = (ds.sizeBytes || 0) + Buffer.byteLength(normalized.content, 'utf8');
      const hdfs = simulateHdfsStorage({
        datasetId,
        fileName: ds.fileName,
        recordCount: newCount,
        sizeBytes: newSize,
      });
      await dataStore.updateDoc('datasets', datasetId, {
        recordCount: newCount,
        sizeBytes: newSize,
        blockCount: hdfs.blockCount,
        blocks: hdfs.blocks,
        updatedAt: now,
      });
    }

    await dataStore.logActivity({
      uid: req.user.uid,
      userEmail: req.user.email,
      action: 'POST_COLLECTED',
      module: 'Data Collection',
      details: `Added manual ${normalized.platform} post by @${normalized.username}`,
    });

    return res.status(201).json({ post: postDoc, datasetId });
  } catch (err) {
    console.error('[POST /api/posts]', err);
    return res.status(500).json({ error: 'Failed to store social media post.' });
  }
});

// GET /api/posts - Paginated & filterable social media posts
router.get('/posts', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const { datasetId, platform, sentiment } = req.query;

    let allPosts = await dataStore.listCollection('socialMediaPosts', { createdBy: req.user.uid }, 2000);
    if (datasetId && datasetId !== 'ALL') allPosts = allPosts.filter((post) => post.datasetId === datasetId);
    if (platform && platform !== 'ALL') allPosts = allPosts.filter((post) => post.platform === platform);
    if (sentiment && sentiment !== 'ALL') allPosts = allPosts.filter((post) => post.sentiment === sentiment);
    const total = allPosts.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const items = allPosts.slice(start, start + limit);

    return res.json({
      items,
      pagination: { page, limit, total, totalPages },
    });
  } catch (err) {
    console.error('[GET /api/posts]', err);
    return res.status(500).json({ error: 'Failed to retrieve posts.' });
  }
});

// POST /api/datasets/import - Import CSV file, CSV text, or JSON records + HDFS simulation
router.post('/datasets/import', upload.single('file'), async (req, res) => {
  try {
    const now = new Date().toISOString();
    const datasetName = (req.body.name || 'Imported Social Media Dataset').trim();
    const sourceType = req.body.sourceType || (req.file ? 'csv' : 'sample');
    const fileName =
      req.file?.originalname ||
      req.body.fileName ||
      `${datasetName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.csv`;

    let rawRecords = [];
    let resolvedSourceType = sourceType;

    if (req.file) {
      const parsed = await parseDatasetBuffer(req.file.buffer, req.file.originalname);
      rawRecords = parsed.records;
      if (!req.body.sourceType || req.body.sourceType === 'csv') {
        resolvedSourceType = parsed.detectedFormat;
      }
    } else if (typeof req.body.csvText === 'string' && req.body.csvText.trim()) {
      rawRecords = parse(req.body.csvText, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } else if (Array.isArray(req.body.records)) {
      rawRecords = req.body.records;
    } else {
      return res.status(400).json({
        error: 'Provide a CSV, Excel (.xlsx/.xls), or PDF (.pdf) file, csvText string, or records JSON array.',
      });
    }

    if (!rawRecords.length) {
      return res.status(400).json({ error: 'Dataset contains no records.' });
    }

    const columnMap = {
      commentColumn: req.body.commentColumn || undefined,
      platformColumn: req.body.platformColumn || undefined,
      usernameColumn: req.body.usernameColumn || undefined,
    };

    const { detectedCommentColumn } = detectColumns(rawRecords);
    if (!columnMap.commentColumn && !detectedCommentColumn) {
      return res.status(400).json({
        error: 'Missing comment column. Please select a valid comment/text column before importing.',
      });
    }

    const validated = [];
    const invalidRows = [];

    rawRecords.forEach((row, idx) => {
      const mapped = normalizeRowToPost(row, idx, now, columnMap);
      const check = validatePostRecord(mapped);
      if (check.valid) {
        validated.push(check.normalized);
      } else {
        invalidRows.push({ row: idx + 1, errors: check.errors });
      }
    });

    if (!validated.length) {
      return res.status(400).json({
        error: 'No valid social media records found in dataset.',
        invalidRows: invalidRows.slice(0, 10),
      });
    }

    const { unique, duplicateCount } = deduplicatePosts(validated);
    const datasetId = `ds_${uuidv4().slice(0, 8)}`;
    const sizeBytes = Buffer.byteLength(JSON.stringify(unique), 'utf8');

    const hdfs = simulateHdfsStorage({
      datasetId,
      fileName,
      recordCount: unique.length,
      sizeBytes,
    });

    const platforms = [...new Set(unique.map((r) => r.platform))];
    const datasetDoc = {
      id: datasetId,
      name: datasetName,
      fileName,
      sourceType: resolvedSourceType,
      platform: platforms.length === 1 ? platforms[0] : 'Mixed',
      recordCount: unique.length,
      duplicateCount,
      invalidCount: invalidRows.length,
      sizeBytes,
      status: 'Completed',
      hdfsPath: hdfs.hdfsPath,
      blockCount: hdfs.blockCount,
      replicationFactor: hdfs.replicationFactor,
      blocks: hdfs.blocks,
      isHdfsSimulation: true,
      createdBy: req.user.uid,
      createdAt: now,
      updatedAt: now,
    };

    await dataStore.setDoc('datasets', datasetId, datasetDoc);

    const postDocs = unique.map((rec) => ({
      id: `post_${uuidv4().slice(0, 10)}`,
      datasetId,
      ...rec,
      sentiment: 'Unprocessed',
      score: null,
      confidence: null,
      matchedPositive: [],
      matchedNegative: [],
      createdBy: req.user.uid,
      createdAt: now,
    }));

    await dataStore.batchInsert('socialMediaPosts', postDocs);

    const logDocs = hdfs.logs.map((l) => ({
      id: `slog_${uuidv4().slice(0, 10)}`,
      datasetId,
      ...l,
      createdBy: req.user.uid,
    }));
    await dataStore.batchInsert('storageLogs', logDocs);

    await dataStore.logActivity({
      uid: req.user.uid,
      userEmail: req.user.email,
      action: 'DATASET_IMPORTED',
      module: 'HDFS Storage Simulation',
      details: `Imported "${datasetName}" (${unique.length} valid records, ${duplicateCount} duplicates removed) to ${hdfs.hdfsPath}`,
    });

    return res.status(201).json({
      dataset: datasetDoc,
      importedCount: unique.length,
      duplicateCount,
      invalidCount: invalidRows.length,
    });
  } catch (err) {
    console.error('[POST /api/datasets/import]', err);
    return res.status(500).json({ error: `Failed to import dataset: ${err.message}` });
  }
});

// GET /api/datasets
router.get('/datasets', async (req, res) => {
  try {
    const datasets = await dataStore.listCollection('datasets', { createdBy: req.user.uid }, 200);
    return res.json({ datasets });
  } catch (err) {
    console.error('[GET /api/datasets]', err);
    return res.status(500).json({ error: 'Failed to retrieve datasets.' });
  }
});

// GET /api/datasets/:id
router.get('/datasets/:id', async (req, res) => {
  try {
    const dataset = await dataStore.getDoc('datasets', req.params.id);
    if (!dataset || (dataset.createdBy !== req.user.uid && req.user.role !== 'admin')) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }
    const ownerPosts = await dataStore.listCollection('socialMediaPosts', { createdBy: dataset.createdBy }, 2000);
    const posts = ownerPosts.filter((post) => post.datasetId === req.params.id).slice(0, 1000);
    const storageLogs = await dataStore.listCollection(
      'storageLogs',
      { datasetId: req.params.id },
      200
    );
    return res.json({ dataset, posts, storageLogs });
  } catch (err) {
    console.error('[GET /api/datasets/:id]', err);
    return res.status(500).json({ error: 'Failed to retrieve dataset details.' });
  }
});

// DELETE /api/datasets - Clear all datasets, posts, jobs, and results
router.delete('/datasets', async (req, res) => {
  try {
    for (const collection of ['datasets', 'socialMediaPosts', 'processingJobs', 'sentimentResults', 'storageLogs']) {
      const owned = await dataStore.listCollection(collection, { createdBy: req.user.uid }, 5000);
      for (const item of owned) await dataStore.deleteDoc(collection, item.id);
    }
    const ownActivity = await dataStore.listCollection('activityLogs', { uid: req.user.uid }, 5000);
    for (const item of ownActivity) await dataStore.deleteDoc('activityLogs', item.id);
    await dataStore.logActivity({
      uid: req.user.uid,
      userEmail: req.user.email,
      action: 'ALL_DATA_CLEARED',
      module: 'Dataset Management',
      details: 'Cleared all datasets, posts, processing jobs, and sentiment results.',
    });
    return res.json({ cleared: true });
  } catch (err) {
    console.error('[DELETE /api/datasets]', err);
    return res.status(500).json({ error: 'Failed to clear datasets.' });
  }
});

// DELETE /api/datasets/:id - Delete a dataset and its posts/logs
router.delete('/datasets/:id', async (req, res) => {
  try {
    const dataset = await dataStore.getDoc('datasets', req.params.id);
    if (!dataset) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }
    if (dataset.createdBy !== req.user.uid && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this dataset.' });
    }
    await dataStore.deleteByField('socialMediaPosts', 'datasetId', req.params.id);
    await dataStore.deleteByField('storageLogs', 'datasetId', req.params.id);
    await dataStore.deleteDoc('datasets', req.params.id);

    await dataStore.logActivity({
      uid: req.user.uid,
      userEmail: req.user.email,
      action: 'DATASET_DELETED',
      module: 'Dataset Management',
      details: `Deleted dataset "${dataset.name}" (${req.params.id})`,
    });

    return res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    console.error('[DELETE /api/datasets/:id]', err);
    return res.status(500).json({ error: 'Failed to delete dataset.' });
  }
});

// POST /api/ai/analyze-text - Analyze one comment through the same AI agent pipeline
router.post('/ai/analyze-text', async (req, res) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text : '';
    if (!text.trim()) return res.status(400).json({ error: 'Enter a comment to analyze.' });
    if (text.length > 5000) return res.status(400).json({ error: 'Comment must be 5,000 characters or fewer.' });

    const result = await runMultiAgentPipeline([{
      id: `single_${uuidv4()}`,
      content: text,
      platform: req.body?.platform || 'Other',
      username: req.user.uid,
    }]);
    return res.json({ analysis: result.mapperOutputs[0], agentRun: result.agentRun });
  } catch (err) {
    console.error('[POST /api/ai/analyze-text]', err.message);
    return res.status(err.status || 502).json({ error: err.message || 'AI comment analysis failed.' });
  }
});

// POST /api/mapreduce/run - AI multi-agent sentiment analysis + MapReduce aggregation
router.post('/mapreduce/run', async (req, res) => {
  try {
    const { datasetId } = req.body || {};
    const userRecords = await dataStore.listCollection('socialMediaPosts', { createdBy: req.user.uid }, 2000);
    const records = datasetId && datasetId !== 'ALL'
      ? userRecords.filter((record) => record.datasetId === datasetId)
      : userRecords;

    if (!records.length) {
      return res.status(400).json({ error: 'No social media records found in your account. Import a dataset first.' });
    }
    if (records.length > 500) {
      return res.status(413).json({ error: 'This AI workflow currently supports up to 500 comments per job. Split the dataset into smaller batches.' });
    }

    let datasetName = 'All Your Collected Datasets';
    if (datasetId && datasetId !== 'ALL') {
      const ds = await dataStore.getDoc('datasets', datasetId);
      if (ds && ds.createdBy === req.user.uid) datasetName = ds.name;
    }

    // No keyword/lexicon fallback is permitted: missing OpenRouter configuration fails explicitly.
    const result = await runMultiAgentPipeline(records);
    const jobId = `job_${uuidv4().slice(0, 8)}`;
    const now = new Date().toISOString();
    const jobDoc = {
      id: jobId,
      datasetId: datasetId || 'ALL',
      datasetName,
      status: 'Completed',
      totalRecords: result.totalRecords,
      processedRecords: result.processedRecords,
      positiveCount: result.positiveCount,
      negativeCount: result.negativeCount,
      neutralCount: result.neutralCount,
      uncertainCount: result.uncertainCount,
      positivePercentage: result.positivePercentage,
      negativePercentage: result.negativePercentage,
      neutralPercentage: result.neutralPercentage,
      uncertainPercentage: result.uncertainPercentage,
      avgConfidence: result.avgConfidence,
      processingTimeMs: result.processingTimeMs,
      shuffleSummary: result.shuffleSummary,
      reducerOutput: result.reducerOutput,
      platformBreakdown: result.platformBreakdown,
      topKeywords: result.topKeywords,
      overallSentiment: result.overallSentiment,
      mapperSample: result.mapperOutputs.slice(0, 50),
      agentRun: result.agentRun,
      skippedRecords: result.skippedRecords,
      createdBy: req.user.uid,
      createdAt: now,
      completedAt: now,
    };

    // Save only after every agent and record-level validation has succeeded.
    await dataStore.setDoc('processingJobs', jobId, jobDoc);
    const sentimentDocs = result.mapperOutputs.map((m) => ({
      id: `res_${uuidv4().slice(0, 10)}`,
      jobId,
      datasetId: datasetId || 'ALL',
      postId: m.postId,
      platform: m.platform,
      username: m.username,
      originalText: m.originalText,
      cleanedText: m.cleanedText,
      sentiment: m.key,
      score: m.score,
      scoreType: m.scoreType,
      confidence: m.confidence,
      language: m.language,
      rationale: m.rationale,
      sarcasmDetected: m.sarcasmDetected,
      reviewStatus: m.reviewStatus,
      reviewerRationale: m.reviewerRationale,
      method: m.method,
      createdBy: req.user.uid,
      createdAt: now,
    }));
    await dataStore.batchInsert('sentimentResults', sentimentDocs);

    const postById = new Map(records.map((record) => [record.id, record]));
    const updatedPosts = result.mapperOutputs.map((m) => ({
      ...(postById.get(m.postId) || {}),
      id: m.postId,
      cleanedContent: m.cleanedText,
      sentiment: m.key,
      score: m.score,
      confidence: m.confidence,
      language: m.language,
      sentimentRationale: m.rationale,
      reviewStatus: m.reviewStatus,
      lastJobId: jobId,
    }));
    await dataStore.batchInsert('socialMediaPosts', updatedPosts);

    await dataStore.logActivity({
      uid: req.user.uid,
      userEmail: req.user.email,
      action: 'AI_MULTI_AGENT_ANALYSIS_COMPLETED',
      module: 'AI Sentiment Analysis',
      details: `AI agents processed ${result.processedRecords}/${result.totalRecords} comments. Positive: ${result.positiveCount}, Negative: ${result.negativeCount}, Neutral: ${result.neutralCount}, Uncertain: ${result.uncertainCount}.`,
    });

    return res.json({
      job: jobDoc,
      mapperOutputs: result.mapperOutputs,
      shuffleSummary: result.shuffleSummary,
      reducerOutput: result.reducerOutput,
      agentRun: result.agentRun,
      skippedRecords: result.skippedRecords,
    });
  } catch (err) {
    console.error('[POST /api/mapreduce/run]', err.message);
    return res.status(err.status || 502).json({ error: err.message || 'AI multi-agent analysis failed. No partial results were saved.' });
  }
});

// GET /api/results - Processing jobs and sentiment results
router.get('/results', async (req, res) => {
  try {
    const { jobId } = req.query;
    const jobs = await dataStore.listCollection('processingJobs', { createdBy: req.user.uid }, 100);
    let results = await dataStore.listCollection('sentimentResults', { createdBy: req.user.uid }, 2000);
    if (jobId) results = results.filter((result) => result.jobId === jobId).slice(0, 500);
    else results = results.slice(0, 500);
    return res.json({ jobs, results });
  } catch (err) {
    console.error('[GET /api/results]', err);
    return res.status(500).json({ error: 'Failed to retrieve processing results.' });
  }
});

// GET /api/analytics - Live aggregated analytics from stored posts
router.get('/analytics', async (req, res) => {
  try {
    const { platform, startDate, endDate, datasetId } = req.query;
    let posts = await dataStore.listCollection('socialMediaPosts', { createdBy: req.user.uid }, 2000);
    if (datasetId && datasetId !== 'ALL') posts = posts.filter((post) => post.datasetId === datasetId);

    if (platform && platform !== 'ALL') {
      posts = posts.filter((p) => p.platform === platform);
    }
    if (startDate) {
      const startMs = new Date(startDate).getTime();
      if (!Number.isNaN(startMs)) {
        posts = posts.filter((p) => new Date(p.postTimestamp || p.createdAt).getTime() >= startMs);
      }
    }
    if (endDate) {
      const endMs = new Date(endDate).getTime() + 86400000;
      if (!Number.isNaN(endMs)) {
        posts = posts.filter((p) => new Date(p.postTimestamp || p.createdAt).getTime() <= endMs);
      }
    }

    const totalPosts = posts.length;
    const processedPosts = posts.filter((p) => p.sentiment && p.sentiment !== 'Unprocessed');
    const positivePosts = processedPosts.filter((p) => p.sentiment === 'Positive');
    const negativePosts = processedPosts.filter((p) => p.sentiment === 'Negative');
    const neutralPosts = processedPosts.filter((p) => p.sentiment === 'Neutral');
    const uncertainPosts = processedPosts.filter((p) => p.sentiment === 'Uncertain');

    const completionPercentage =
      totalPosts > 0 ? Number(((processedPosts.length / totalPosts) * 100).toFixed(1)) : 0;

    const denom = processedPosts.length || 1;
    const positivePercentage = Number(((positivePosts.length / denom) * 100).toFixed(2));
    const negativePercentage = Number(((negativePosts.length / denom) * 100).toFixed(2));
    const neutralPercentage = Number(((neutralPosts.length / denom) * 100).toFixed(2));
    const uncertainPercentage = Number(((uncertainPosts.length / denom) * 100).toFixed(2));
    const avgConfidence =
      processedPosts.length > 0
        ? Number(
            (
              processedPosts.reduce((acc, p) => acc + (p.confidence || 0), 0) /
              processedPosts.length
            ).toFixed(2)
          )
        : 0;

    // Daily trend & collection bar chart
    const dailyMap = {};
    const platformMap = {};
    const keywordMap = {};

    for (const p of posts) {
      const day = (p.postTimestamp || p.createdAt || new Date().toISOString()).slice(0, 10);
      if (!dailyMap[day]) {
        dailyMap[day] = { date: day, total: 0, Positive: 0, Negative: 0, Neutral: 0, Uncertain: 0 };
      }
      dailyMap[day].total += 1;
      if (['Positive', 'Negative', 'Neutral', 'Uncertain'].includes(p.sentiment)) {
        dailyMap[day][p.sentiment] += 1;
      }

      const plat = p.platform || 'Other';
      if (!platformMap[plat]) {
        platformMap[plat] = { platform: plat, Positive: 0, Negative: 0, Neutral: 0, Uncertain: 0, total: 0 };
      }
      platformMap[plat].total += 1;
      if (['Positive', 'Negative', 'Neutral', 'Uncertain'].includes(p.sentiment)) {
        platformMap[plat][p.sentiment] += 1;
      }

      // Topic keywords are counted from text only; they do not determine sentiment.
      for (const kw of (String(p.content || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [])) {
        if (!['the','and','for','with','this','that','you','your','was','are','not','but','have','has','had','from','was','were','its'].includes(kw)) {
          keywordMap[kw] = (keywordMap[kw] || 0) + 1;
        }
      }
    }

    const dailyTrends = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));
    const platformComparison = Object.values(platformMap);
    const topKeywords = Object.entries(keywordMap)
      .map(([keyword, count]) => ({ keyword, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

    const topPositivePosts = [...positivePosts]
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 5);
    const topNegativePosts = [...negativePosts]
      .sort((a, b) => (a.score || 0) - (b.score || 0))
      .slice(0, 5);

    const jobs = await dataStore.listCollection('processingJobs', { createdBy: req.user.uid }, 20);
    const activityLogs = await dataStore.listCollection('activityLogs', { uid: req.user.uid }, 15);

    return res.json({
      totals: {
        totalPosts,
        processedRecords: processedPosts.length,
        unprocessedRecords: totalPosts - processedPosts.length,
        positiveCount: positivePosts.length,
        negativeCount: negativePosts.length,
        neutralCount: neutralPosts.length,
        uncertainCount: uncertainPosts.length,
        completionPercentage,
        positivePercentage,
        negativePercentage,
        neutralPercentage,
        uncertainPercentage,
        avgConfidence,
      },
      distribution: [
        { name: 'Positive', value: positivePosts.length, color: '#10b981' },
        { name: 'Negative', value: negativePosts.length, color: '#ef4444' },
        { name: 'Neutral', value: neutralPosts.length, color: '#38bdf8' },
        { name: 'Uncertain', value: uncertainPosts.length, color: '#f59e0b' },
      ],
      dailyTrends,
      platformComparison,
      topKeywords,
      topPositivePosts,
      topNegativePosts,
      latestProcessedPosts: processedPosts.slice(0, 10),
      recentJobs: jobs.slice(0, 5),
      recentActivity: activityLogs,
    });
  } catch (err) {
    console.error('[GET /api/analytics]', err);
    return res.status(500).json({ error: 'Failed to compute analytics.' });
  }
});

// GET /api/reports - Generate report data for a specific job or latest job
router.get('/reports', async (req, res) => {
  try {
    const jobs = await dataStore.listCollection('processingJobs', { createdBy: req.user.uid }, 50);
    const targetJob = req.query.jobId
      ? jobs.find((j) => j.id === req.query.jobId)
      : jobs[0];

    if (!targetJob) {
      return res.json({ report: null, jobs: [] });
    }

    const dataset =
      targetJob.datasetId && targetJob.datasetId !== 'ALL'
        ? await dataStore.getDoc('datasets', targetJob.datasetId)
        : null;

    return res.json({
      report: {
        job: targetJob,
        dataset,
        generatedAt: new Date().toISOString(),
      },
      jobs,
    });
  } catch (err) {
    console.error('[GET /api/reports]', err);
    return res.status(500).json({ error: 'Failed to generate report.' });
  }
});

// Admin-only routes
router.get('/admin/users', requireAdmin, async (req, res) => {
  try {
    const users = await dataStore.listCollection('users', {}, 200);
    return res.json({ users });
  } catch (err) {
    console.error('[GET /api/admin/users]', err);
    return res.status(500).json({ error: 'Failed to list users.' });
  }
});

router.patch('/admin/users/:uid/role', requireAdmin, async (req, res) => {
  try {
    const { role } = req.body;
    if (role !== 'admin' && role !== 'analyst') {
      return res.status(400).json({ error: 'Role must be "admin" or "analyst".' });
    }
    const updated = await dataStore.updateDoc('users', req.params.uid, {
      role,
      updatedAt: new Date().toISOString(),
    });
    await dataStore.logActivity({
      uid: req.user.uid,
      userEmail: req.user.email,
      action: 'USER_ROLE_UPDATED',
      module: 'Admin Panel',
      details: `Updated user ${req.params.uid} role to ${role}`,
    });
    return res.json({ user: updated });
  } catch (err) {
    console.error('[PATCH /api/admin/users/:uid/role]', err);
    return res.status(500).json({ error: 'Failed to update user role.' });
  }
});

router.get('/admin/logs', requireAdmin, async (req, res) => {
  try {
    const activityLogs = await dataStore.listCollection('activityLogs', {}, 200);
    const storageLogs = await dataStore.listCollection('storageLogs', {}, 200);
    return res.json({ activityLogs, storageLogs });
  } catch (err) {
    console.error('[GET /api/admin/logs]', err);
    return res.status(500).json({ error: 'Failed to fetch system logs.' });
  }
});

export default router;
