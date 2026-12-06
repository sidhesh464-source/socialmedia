import { classifySentiment } from './sentimentClassifier.js';

const SENTIMENT_CATEGORIES = ['Negative', 'Neutral', 'Positive', 'Uncertain'];

/**
 * Executes a JavaScript MapReduce pipeline over social media records:
 * Step 1: Read collected records
 * Step 2: Clean and normalize post text (preserving original text)
 * Step 3: Mapper -> emit (sentimentLabel, 1 + metadata)
 * Step 4: Shuffle & Sort -> group mapper outputs by sentiment key
 * Step 5: Reducer -> aggregate counts, percentages, and keyword frequencies
 * Step 6: Generate final analysis report
 */
export function runMapReducePipeline(records, lexiconConfig = {}) {
  const startTime = performance.now();
  const inputCount = records.length;

  // Step 3: Mapper phase
  const mapperOutputs = records.map((record, index) => {
    const classification = classifySentiment(record.content || '', lexiconConfig);
    return {
      mapTaskId: `map_task_${String(index + 1).padStart(4, '0')}`,
      key: classification.sentiment,
      value: 1,
      postId: record.id,
      platform: record.platform || 'Other',
      username: record.username || 'anonymous',
      postTimestamp: record.postTimestamp || record.createdAt || new Date().toISOString(),
      originalText: record.content,
      cleanedText: classification.cleanedText,
      score: classification.score,
      confidence: classification.confidence,
      isMixed: classification.isMixed,
      sarcasmDetected: classification.sarcasmDetected,
      matchedPositive: classification.matchedPositive,
      matchedNegative: classification.matchedNegative,
      negatedMatches: classification.negatedMatches,
      method: classification.method,
    };
  });

  // Step 4: Shuffle & Sort phase
  const shuffleGroups = {
    Negative: [],
    Neutral: [],
    Positive: [],
    Uncertain: [],
  };

  for (const item of mapperOutputs) {
    if (!shuffleGroups[item.key]) {
      shuffleGroups[item.key] = [];
    }
    shuffleGroups[item.key].push(item);
  }

  // Step 5: Reducer phase
  const reducerOutput = {};
  const keywordCounts = {};
  const platformBreakdown = {};

  for (const key of SENTIMENT_CATEGORIES) {
    const group = shuffleGroups[key];
    const count = group.reduce((acc, item) => acc + item.value, 0);
    const percentage = inputCount > 0 ? Number(((count / inputCount) * 100).toFixed(2)) : 0;
    const avgConfidence =
      count > 0
        ? Number((group.reduce((acc, item) => acc + item.confidence, 0) / count).toFixed(2))
        : 0;

    reducerOutput[key] = {
      sentiment: key,
      count,
      percentage,
      avgConfidence,
    };

    for (const item of group) {
      if (!platformBreakdown[item.platform]) {
        platformBreakdown[item.platform] = {
          platform: item.platform,
          Positive: 0,
          Negative: 0,
          Neutral: 0,
          Uncertain: 0,
          total: 0,
        };
      }
      platformBreakdown[item.platform][key] += 1;
      platformBreakdown[item.platform].total += 1;

      for (const kw of [...item.matchedPositive, ...item.matchedNegative]) {
        keywordCounts[kw] = (keywordCounts[kw] || 0) + 1;
      }
    }
  }

  const topKeywords = Object.entries(keywordCounts)
    .map(([keyword, count]) => ({ keyword, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  const positiveCount = reducerOutput.Positive.count;
  const negativeCount = reducerOutput.Negative.count;
  const neutralCount = reducerOutput.Neutral.count;
  const uncertainCount = reducerOutput.Uncertain.count;

  const avgConfidence =
    mapperOutputs.length > 0
      ? Number(
          (
            mapperOutputs.reduce((acc, m) => acc + (m.confidence || 0), 0) /
            mapperOutputs.length
          ).toFixed(2)
        )
      : 0;

  const processingTimeMs = Math.max(1, Math.round(performance.now() - startTime));

  return {
    totalRecords: inputCount,
    processedRecords: mapperOutputs.length,
    positiveCount,
    negativeCount,
    neutralCount,
    uncertainCount,
    positivePercentage: reducerOutput.Positive.percentage,
    negativePercentage: reducerOutput.Negative.percentage,
    neutralPercentage: reducerOutput.Neutral.percentage,
    uncertainPercentage: reducerOutput.Uncertain.percentage,
    avgConfidence,
    processingTimeMs,
    mapperOutputs,
    shuffleSummary: {
      Negative: negativeCount,
      Neutral: neutralCount,
      Positive: positiveCount,
      Uncertain: uncertainCount,
    },
    reducerOutput,
    platformBreakdown: Object.values(platformBreakdown),
    topKeywords,
    overallSentiment:
      positiveCount > negativeCount && positiveCount >= neutralCount
        ? 'Predominantly Positive'
        : negativeCount > positiveCount && negativeCount >= neutralCount
        ? 'Predominantly Negative'
        : neutralCount > positiveCount && neutralCount > negativeCount
        ? 'Predominantly Neutral'
        : 'Balanced / Mixed',
  };
}
