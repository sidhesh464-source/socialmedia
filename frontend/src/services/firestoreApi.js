import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import {
  validatePostRecord,
  deduplicatePosts,
  normalizeRowToPost,
  detectColumns,
  parseBrowserFile,
  simulateHdfsStorage,
} from './cloudEngine';

function tsToIso(val) {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val?.toDate === 'function') return val.toDate().toISOString();
  return new Date().toISOString();
}

function sortDesc(arr) {
  return [...arr].sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

async function listCol(name, filters = {}) {
  let q = collection(db, name);
  const clauses = [];
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== null && v !== '' && v !== 'ALL') {
      clauses.push(where(k, '==', v));
    }
  }
  const snap = await getDocs(clauses.length ? query(q, ...clauses) : q);
  return sortDesc(
    snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        createdAt: tsToIso(data.createdAt),
        completedAt: data.completedAt ? tsToIso(data.completedAt) : undefined,
      };
    })
  );
}

async function batchWrite(colName, items) {
  const chunkSize = 400;
  for (let i = 0; i < items.length; i += chunkSize) {
    const batch = writeBatch(db);
    for (const item of items.slice(i, i + chunkSize)) {
      const { id, ...rest } = item;
      batch.set(doc(db, colName, id), rest, { merge: true });
    }
    await batch.commit();
  }
}

async function batchDelete(colName, docs) {
  const chunkSize = 400;
  for (let i = 0; i < docs.length; i += chunkSize) {
    const batch = writeBatch(db);
    for (const d of docs.slice(i, i + chunkSize)) {
      batch.delete(doc(db, colName, d.id));
    }
    await batch.commit();
  }
}

async function logActivity(user, action, module, details) {
  const id = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await setDoc(doc(db, 'activityLogs', id), {
    uid: user.uid,
    userEmail: user.email || '',
    action,
    module,
    details,
    createdAt: serverTimestamp(),
  });
}

function requireUser() {
  const u = auth?.currentUser;
  if (!u) throw new Error('Authentication required. Please sign in with Google.');
  return u;
}

export async function firestoreApiRequest(endpoint, { method = 'GET', body } = {}) {
  const [pathOnly, queryString] = endpoint.split('?');
  const params = new URLSearchParams(queryString || '');

  if (pathOnly === '/health') {
    return { status: 'ok', firebaseMode: 'cloud-firestore-direct', timestamp: new Date().toISOString() };
  }

  const user = requireUser();

  // POST /posts
  if (pathOnly === '/posts' && method === 'POST') {
    const { valid, errors, normalized } = validatePostRecord(body);
    if (!valid) throw new Error(errors.join(' '));

    const existingDs = await listCol('datasets', { createdBy: user.uid, sourceType: 'manual' });
    let datasetId = body.datasetId || existingDs[0]?.id;

    if (!datasetId) {
      datasetId = `ds_${Math.random().toString(36).slice(2, 10)}`;
      const hdfs = simulateHdfsStorage({
        datasetId,
        fileName: 'manual_input_stream.csv',
        recordCount: 1,
        sizeBytes: normalized.content.length,
      });
      await setDoc(doc(db, 'datasets', datasetId), {
        name: 'Manual Social Media Collection',
        fileName: 'manual_input_stream.csv',
        sourceType: 'manual',
        platform: 'Mixed',
        recordCount: 1,
        duplicateCount: 0,
        sizeBytes: normalized.content.length,
        status: 'Completed',
        hdfsPath: hdfs.hdfsPath,
        blockCount: hdfs.blockCount,
        replicationFactor: hdfs.replicationFactor,
        blocks: hdfs.blocks,
        isHdfsSimulation: true,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
    } else {
      const dsSnap = await getDoc(doc(db, 'datasets', datasetId));
      if (dsSnap.exists()) {
        const ds = dsSnap.data();
        const newCount = (ds.recordCount || 0) + 1;
        const newSize = (ds.sizeBytes || 0) + normalized.content.length;
        const hdfs = simulateHdfsStorage({ datasetId, fileName: ds.fileName, recordCount: newCount, sizeBytes: newSize });
        await updateDoc(doc(db, 'datasets', datasetId), {
          recordCount: newCount,
          sizeBytes: newSize,
          blockCount: hdfs.blockCount,
          blocks: hdfs.blocks,
        });
      }
    }

    const postId = `post_${Math.random().toString(36).slice(2, 12)}`;
    const postPayload = {
      datasetId,
      platform: normalized.platform,
      username: normalized.username,
      content: normalized.content,
      cleanedContent: normalized.cleanedContent,
      postTimestamp: normalized.postTimestamp,
      sentiment: 'Unprocessed',
      createdBy: user.uid,
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'socialMediaPosts', postId), postPayload);
    await logActivity(user, 'POST_COLLECTED', 'Data Collection', `Added manual ${normalized.platform} post by @${normalized.username}`);
    return { post: { id: postId, ...postPayload, createdAt: new Date().toISOString() }, datasetId };
  }

  // POST /datasets/import
  if (pathOnly === '/datasets/import' && method === 'POST') {
    let rawRecords = [];
    let datasetName = 'Imported Social Media Dataset';
    let fileName = 'dataset.csv';
    let sourceType = 'csv';
    let columnMap = {};

    if (body instanceof FormData) {
      const file = body.get('file');
      datasetName = String(body.get('name') || file?.name || datasetName).trim();
      fileName = file?.name || fileName;
      columnMap = {
        commentColumn: body.get('commentColumn') || undefined,
        platformColumn: body.get('platformColumn') || undefined,
        usernameColumn: body.get('usernameColumn') || undefined,
      };
      const parsed = await parseBrowserFile(file);
      rawRecords = parsed.records;
      sourceType = parsed.detectedFormat;
    } else if (Array.isArray(body?.records)) {
      rawRecords = body.records;
      datasetName = body.name || datasetName;
      fileName = body.fileName || fileName;
      sourceType = body.sourceType || 'csv';
      columnMap = {
        commentColumn: body.commentColumn || undefined,
        platformColumn: body.platformColumn || undefined,
        usernameColumn: body.usernameColumn || undefined,
      };
    }

    if (!rawRecords.length) throw new Error('Dataset contains no records.');

    const { detectedCommentColumn } = detectColumns(rawRecords);
    if (!columnMap.commentColumn && !detectedCommentColumn) {
      throw new Error('Missing comment column. Please select a valid comment/text column before importing.');
    }

    const nowIso = new Date().toISOString();
    const validated = [];
    let invalidCount = 0;

    rawRecords.forEach((row, idx) => {
      const check = validatePostRecord(normalizeRowToPost(row, idx, nowIso, columnMap));
      if (check.valid) validated.push(check.normalized);
      else invalidCount += 1;
    });

    if (!validated.length) throw new Error('No valid social media records found in file.');

    const { unique, duplicateCount } = deduplicatePosts(validated);
    const datasetId = `ds_${Math.random().toString(36).slice(2, 10)}`;
    const sizeBytes = new Blob([JSON.stringify(unique)]).size;
    const hdfs = simulateHdfsStorage({ datasetId, fileName, recordCount: unique.length, sizeBytes });
    const platforms = [...new Set(unique.map((r) => r.platform))];

    const dsPayload = {
      name: datasetName,
      fileName,
      sourceType,
      platform: platforms.length === 1 ? platforms[0] : 'Mixed',
      recordCount: unique.length,
      duplicateCount,
      invalidCount,
      sizeBytes,
      status: 'Completed',
      hdfsPath: hdfs.hdfsPath,
      blockCount: hdfs.blockCount,
      replicationFactor: hdfs.replicationFactor,
      blocks: hdfs.blocks,
      isHdfsSimulation: true,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'datasets', datasetId), dsPayload);

    const postItems = unique.map((rec) => ({
      id: `post_${Math.random().toString(36).slice(2, 12)}`,
      datasetId,
      platform: rec.platform,
      username: rec.username,
      content: rec.content,
      cleanedContent: rec.cleanedContent,
      postTimestamp: rec.postTimestamp,
      sentiment: 'Unprocessed',
      createdBy: user.uid,
      createdAt: serverTimestamp(),
    }));
    await batchWrite('socialMediaPosts', postItems);

    const logItems = hdfs.logs.map((l) => ({
      id: `slog_${Math.random().toString(36).slice(2, 12)}`,
      datasetId,
      ...l,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
    }));
    await batchWrite('storageLogs', logItems);
    await logActivity(user, 'DATASET_IMPORTED', 'HDFS Storage Simulation', `Imported "${datasetName}" (${unique.length} records) to ${hdfs.hdfsPath}`);

    return {
      dataset: { id: datasetId, ...dsPayload, createdAt: nowIso },
      importedCount: unique.length,
      duplicateCount,
      invalidCount,
    };
  }

  // DELETE /datasets (clear all user-owned datasets, posts, jobs, results)
  if (pathOnly === '/datasets' && method === 'DELETE') {
    for (const col of ['datasets', 'socialMediaPosts', 'processingJobs', 'sentimentResults']) {
      const items = await listCol(col, { createdBy: user.uid });
      await batchDelete(col, items);
    }
    return { cleared: true };
  }

  // DELETE /datasets/:id
  if (pathOnly.startsWith('/datasets/') && method === 'DELETE') {
    const id = pathOnly.split('/')[2];
    const posts = await listCol('socialMediaPosts', { datasetId: id, createdBy: user.uid });
    await batchDelete('socialMediaPosts', posts);
    await deleteDoc(doc(db, 'datasets', id));
    return { deleted: true, id };
  }

  // GET /datasets
  if (pathOnly === '/datasets' && method === 'GET') {
    return { datasets: await listCol('datasets') };
  }

  // GET /datasets/:id
  if (pathOnly.startsWith('/datasets/') && method === 'GET') {
    const id = pathOnly.split('/')[2];
    const snap = await getDoc(doc(db, 'datasets', id));
    if (!snap.exists()) throw new Error('Dataset not found.');
    const dataset = { id: snap.id, ...snap.data(), createdAt: tsToIso(snap.data().createdAt) };
    const posts = await listCol('socialMediaPosts', { datasetId: id });
    const storageLogs = await listCol('storageLogs', { datasetId: id });
    return { dataset, posts, storageLogs };
  }

  // AI analysis is intentionally unavailable in Firestore-only mode.
  if (pathOnly === '/mapreduce/run' && method === 'POST') {
    throw new Error('AI sentiment analysis requires the Node.js Render backend. Configure VITE_API_BASE_URL and retry.');
  }

  // GET /results
  if (pathOnly === '/results') {
    const jobs = await listCol('processingJobs');
    const jobId = params.get('jobId');
    const results = await listCol('sentimentResults', jobId ? { jobId } : {});
    return { jobs, results };
  }

  // GET /analytics
  if (pathOnly === '/analytics') {
    const datasetId = params.get('datasetId');
    const platform = params.get('platform');
    const startDate = params.get('startDate');
    const endDate = params.get('endDate');

    let posts = await listCol('socialMediaPosts', datasetId && datasetId !== 'ALL' ? { datasetId } : {});
    if (platform && platform !== 'ALL') posts = posts.filter((p) => p.platform === platform);
    if (startDate) {
      const s = new Date(startDate).getTime();
      if (!Number.isNaN(s)) posts = posts.filter((p) => new Date(p.postTimestamp || p.createdAt).getTime() >= s);
    }
    if (endDate) {
      const e = new Date(endDate).getTime() + 86400000;
      if (!Number.isNaN(e)) posts = posts.filter((p) => new Date(p.postTimestamp || p.createdAt).getTime() <= e);
    }

    const totalPosts = posts.length;
    const processedPosts = posts.filter((p) => p.sentiment && p.sentiment !== 'Unprocessed');
    const positivePosts = processedPosts.filter((p) => p.sentiment === 'Positive');
    const negativePosts = processedPosts.filter((p) => p.sentiment === 'Negative');
    const neutralPosts = processedPosts.filter((p) => p.sentiment === 'Neutral');
    const uncertainPosts = processedPosts.filter((p) => p.sentiment === 'Uncertain');
    const denom = processedPosts.length || 1;
    const avgConfidence =
      processedPosts.length > 0
        ? Number((processedPosts.reduce((acc, p) => acc + (p.confidence || 0), 0) / processedPosts.length).toFixed(2))
        : 0;

    const dailyMap = {};
    const platformMap = {};
    const keywordMap = {};

    for (const p of posts) {
      const day = (p.postTimestamp || p.createdAt || new Date().toISOString()).slice(0, 10);
      if (!dailyMap[day]) dailyMap[day] = { date: day, total: 0, Positive: 0, Negative: 0, Neutral: 0, Uncertain: 0 };
      dailyMap[day].total += 1;
      if (['Positive', 'Negative', 'Neutral', 'Uncertain'].includes(p.sentiment)) dailyMap[day][p.sentiment] += 1;

      const plat = p.platform || 'Other';
      if (!platformMap[plat]) platformMap[plat] = { platform: plat, Positive: 0, Negative: 0, Neutral: 0, Uncertain: 0, total: 0 };
      platformMap[plat].total += 1;
      if (['Positive', 'Negative', 'Neutral', 'Uncertain'].includes(p.sentiment)) platformMap[plat][p.sentiment] += 1;

      for (const kw of [...(p.matchedPositive || []), ...(p.matchedNegative || [])]) {
        keywordMap[kw] = (keywordMap[kw] || 0) + 1;
      }
    }

    const jobs = await listCol('processingJobs');
    const activityLogs = await listCol('activityLogs', { uid: user.uid });

    return {
      totals: {
        totalPosts,
        processedRecords: processedPosts.length,
        unprocessedRecords: totalPosts - processedPosts.length,
        positiveCount: positivePosts.length,
        negativeCount: negativePosts.length,
        neutralCount: neutralPosts.length,
        uncertainCount: uncertainPosts.length,
        completionPercentage: totalPosts > 0 ? Number(((processedPosts.length / totalPosts) * 100).toFixed(1)) : 0,
        positivePercentage: Number(((positivePosts.length / denom) * 100).toFixed(2)),
        negativePercentage: Number(((negativePosts.length / denom) * 100).toFixed(2)),
        neutralPercentage: Number(((neutralPosts.length / denom) * 100).toFixed(2)),
        uncertainPercentage: Number(((uncertainPosts.length / denom) * 100).toFixed(2)),
        avgConfidence,
      },
      distribution: [
        { name: 'Positive', value: positivePosts.length, color: '#10b981' },
        { name: 'Negative', value: negativePosts.length, color: '#ef4444' },
        { name: 'Neutral', value: neutralPosts.length, color: '#38bdf8' },
        { name: 'Uncertain', value: uncertainPosts.length, color: '#f59e0b' },
      ],
      dailyTrends: Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date)),
      platformComparison: Object.values(platformMap),
      topKeywords: Object.entries(keywordMap).map(([keyword, count]) => ({ keyword, count })).sort((a, b) => b.count - a.count).slice(0, 12),
      topPositivePosts: [...positivePosts].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 5),
      topNegativePosts: [...negativePosts].sort((a, b) => (a.score || 0) - (b.score || 0)).slice(0, 5),
      latestProcessedPosts: processedPosts.slice(0, 500),
      recentJobs: jobs.slice(0, 5),
      recentActivity: activityLogs.slice(0, 15),
    };
  }

  // GET /reports
  if (pathOnly === '/reports') {
    const jobs = await listCol('processingJobs');
    const jobId = params.get('jobId');
    const targetJob = jobId ? jobs.find((j) => j.id === jobId) : jobs[0];
    if (!targetJob) return { report: null, jobs: [] };
    let dataset = null;
    if (targetJob.datasetId && targetJob.datasetId !== 'ALL') {
      const dsSnap = await getDoc(doc(db, 'datasets', targetJob.datasetId));
      if (dsSnap.exists()) dataset = { id: dsSnap.id, ...dsSnap.data() };
    }
    return { report: { job: targetJob, dataset, generatedAt: new Date().toISOString() }, jobs };
  }

  // Admin endpoints
  if (pathOnly === '/admin/users' && method === 'GET') {
    return { users: await listCol('users') };
  }
  if (pathOnly.startsWith('/admin/users/') && method === 'PATCH') {
    const uid = pathOnly.split('/')[3];
    await updateDoc(doc(db, 'users', uid), { role: body.role, updatedAt: serverTimestamp() });
    return { updated: true };
  }
  if (pathOnly === '/admin/logs' && method === 'GET') {
    return { activityLogs: await listCol('activityLogs'), storageLogs: await listCol('storageLogs') };
  }

  throw new Error(`Unsupported endpoint: ${method} ${pathOnly}`);
}
