const STOPWORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'but', 'in', 'to', 'of',
  'for', 'with', 'this', 'that', 'it', 'its', 'was', 'were', 'are', 'be', 'been',
  'have', 'has', 'had', 'do', 'does', 'did', 'i', 'you', 'we', 'they', 'he', 'she',
  'my', 'your', 'our', 'their', 'from', 'by', 'as', 'so', 'if', 'just', 'very',
  'too', 'also', 'can', 'will', 'all', 'not', 'no', 'da', 'bro',
]);

/**
 * AGENT 6: Analytics Agent
 * Calculates all metrics strictly from verified individual predictions.
 */
export function runAnalyticsAgent(verifiedPredictions) {
  const startTime = performance.now();
  const totalComments = verifiedPredictions.length;

  let positiveCount = 0;
  let negativeCount = 0;
  let neutralCount = 0;
  let uncertainCount = 0;
  let confidenceSum = 0;

  const wordFreq = {};
  const complaintFreq = {};
  const languageCounts = { English: 0, Tamil: 0, Tanglish: 0, Mixed: 0 };
  const dailyMap = {};
  const platformMap = {};

  for (const p of verifiedPredictions) {
    if (p.sentiment === 'Positive') positiveCount += 1;
    else if (p.sentiment === 'Negative') negativeCount += 1;
    else if (p.sentiment === 'Neutral') neutralCount += 1;
    else uncertainCount += 1;

    confidenceSum += p.confidence || 0;

    const lang = p.language || 'English';
    languageCounts[lang] = (languageCounts[lang] || 0) + 1;

    const day = (p.postTimestamp || new Date().toISOString()).slice(0, 10);
    if (!dailyMap[day]) {
      dailyMap[day] = { date: day, total: 0, Positive: 0, Negative: 0, Neutral: 0, Uncertain: 0 };
    }
    dailyMap[day].total += 1;
    dailyMap[day][p.sentiment] = (dailyMap[day][p.sentiment] || 0) + 1;

    const plat = p.platform || 'Other';
    if (!platformMap[plat]) {
      platformMap[plat] = { platform: plat, Positive: 0, Negative: 0, Neutral: 0, Uncertain: 0, total: 0 };
    }
    platformMap[plat].total += 1;
    platformMap[plat][p.sentiment] = (platformMap[plat][p.sentiment] || 0) + 1;

    // Word frequencies from original comments
    const tokens = String(p.originalComment || p.content || '')
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
    for (const tok of tokens) {
      wordFreq[tok] = (wordFreq[tok] || 0) + 1;
    }

    // Common complaints from negative keywords/comments
    if (p.sentiment === 'Negative') {
      for (const negKw of p.matchedNegative || []) {
        complaintFreq[negKw] = (complaintFreq[negKw] || 0) + 1;
      }
    }
  }

  const denom = totalComments || 1;
  const positivePercentage = Number(((positiveCount / denom) * 100).toFixed(2));
  const negativePercentage = Number(((negativeCount / denom) * 100).toFixed(2));
  const neutralPercentage = Number(((neutralCount / denom) * 100).toFixed(2));
  const uncertainPercentage = Number(((uncertainCount / denom) * 100).toFixed(2));
  const avgConfidence = totalComments > 0 ? Number((confidenceSum / totalComments).toFixed(2)) : 0;

  // Customer Satisfaction Indicators
  const netSentimentScore = Number((positivePercentage - negativePercentage).toFixed(2));
  const satisfactionDenom = positiveCount + negativeCount || 1;
  const csatScore = Number(((positiveCount / satisfactionDenom) * 100).toFixed(1));

  const frequentWords = Object.entries(wordFreq)
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  const commonComplaints = Object.entries(complaintFreq)
    .map(([issue, count]) => ({ issue, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    agent: 'Agent 6: Analytics Agent',
    status: 'Completed',
    summary: {
      totalComments,
      positiveCount,
      negativeCount,
      neutralCount,
      uncertainCount,
      positivePercentage,
      negativePercentage,
      neutralPercentage,
      uncertainPercentage,
      avgConfidence,
      netSentimentScore,
      csatScore,
    },
    languageBreakdown: Object.entries(languageCounts).map(([language, count]) => ({ language, count })),
    frequentWords,
    commonComplaints,
    dailyTrends: Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date)),
    platformComparison: Object.values(platformMap),
    durationMs: Math.max(1, Math.round(performance.now() - startTime)),
  };
}
