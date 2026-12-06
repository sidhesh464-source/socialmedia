import { v4 as uuidv4 } from 'uuid';
import { runExtractionAgent } from './extractionAgent.js';
import { runCleaningAgent } from './cleaningAgent.js';
import { runLanguageAgent } from './languageAgent.js';
import { runSentimentAgent } from './sentimentAgent.js';
import { runValidationAgent } from './validationAgent.js';
import { runAnalyticsAgent } from './analyticsAgent.js';

const activeSessions = new Set();

async function runWithRetry(fn, retries = 1) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

/**
 * AGENT 7: Supervisor Agent
 * Coordinates Agents 1..6, tracks status/logs, prevents duplicate runs,
 * supports resuming from a failed stage, and verifies final output invariants.
 */
export async function runSupervisorPipeline({
  sessionId = `sess_${uuidv4().slice(0, 8)}`,
  buffer,
  fileName,
  records,
  columnMap = {},
  useOpenRouter = false,
  resumeState = null,
}) {
  if (activeSessions.has(sessionId)) {
    throw new Error(`Duplicate processing prevented: session ${sessionId} is already running.`);
  }
  activeSessions.add(sessionId);

  const startedAt = new Date().toISOString();
  const agentLogs = resumeState?.agentLogs ? [...resumeState.agentLogs] : [];
  const state = resumeState ? { ...resumeState } : {};

  try {
    // Stage 1: Extraction
    if (!state.extraction) {
      state.extraction = await runWithRetry(() =>
        runExtractionAgent({ buffer, fileName, records, columnMap })
      );
      agentLogs.push({
        stage: 1,
        agent: state.extraction.agent,
        status: 'Completed',
        durationMs: state.extraction.durationMs,
        details: `Extracted ${state.extraction.extractedCount} rows (format: ${state.extraction.detectedFormat}).`,
        timestamp: new Date().toISOString(),
      });
    }

    // Stage 2: Cleaning
    if (!state.cleaning) {
      state.cleaning = await runWithRetry(() => runCleaningAgent(state.extraction.records));
      agentLogs.push({
        stage: 2,
        agent: state.cleaning.agent,
        status: 'Completed',
        durationMs: state.cleaning.durationMs,
        details: `Valid: ${state.cleaning.validCount}, Empty removed: ${state.cleaning.emptyRemovedCount}, Duplicates removed: ${state.cleaning.duplicateRemovedCount}.`,
        timestamp: new Date().toISOString(),
      });
    }

    // Stage 3: Language Detection
    if (!state.language) {
      state.language = await runWithRetry(() => runLanguageAgent(state.cleaning.records));
      agentLogs.push({
        stage: 3,
        agent: state.language.agent,
        status: 'Completed',
        durationMs: state.language.durationMs,
        details: `Languages: ${JSON.stringify(state.language.languageCounts)}`,
        timestamp: new Date().toISOString(),
      });
    }

    // Stage 4: Sentiment Analysis
    if (!state.sentiment) {
      state.sentiment = await runWithRetry(() =>
        runSentimentAgent(state.language.records, { useOpenRouter })
      );
      agentLogs.push({
        stage: 4,
        agent: state.sentiment.agent,
        status: 'Completed',
        durationMs: state.sentiment.durationMs,
        details: `Classified ${state.sentiment.predictionCount} comments (OpenRouter: ${state.sentiment.openRouterUsed}).`,
        timestamp: new Date().toISOString(),
      });
    }

    // Stage 5: Validation
    if (!state.validation) {
      state.validation = await runWithRetry(() =>
        runValidationAgent(state.cleaning.records, state.sentiment.predictions)
      );
      agentLogs.push({
        stage: 5,
        agent: state.validation.agent,
        status: 'Completed',
        durationMs: state.validation.durationMs,
        details: `Verified 1:1 (${state.validation.verifiedPredictionCount}/${state.validation.inputValidCount}), Flagged ambiguous: ${state.validation.ambiguousFlaggedCount}.`,
        timestamp: new Date().toISOString(),
      });
    }

    // Stage 6: Analytics
    if (!state.analytics) {
      state.analytics = await runWithRetry(() =>
        runAnalyticsAgent(state.validation.predictions)
      );
      agentLogs.push({
        stage: 6,
        agent: state.analytics.agent,
        status: 'Completed',
        durationMs: state.analytics.durationMs,
        details: `Computed analytics: +${state.analytics.summary.positiveCount}, -${state.analytics.summary.negativeCount}, Neu ${state.analytics.summary.neutralCount}, Unc ${state.analytics.summary.uncertainCount}.`,
        timestamp: new Date().toISOString(),
      });
    }

    // Final Supervisor Invariant Check before publishing
    const s = state.analytics.summary;
    const categorySum = s.positiveCount + s.negativeCount + s.neutralCount + s.uncertainCount;
    if (categorySum !== state.cleaning.validCount || s.totalComments !== state.cleaning.validCount) {
      throw new Error(
        `Supervisor integrity check failed: validCount=${state.cleaning.validCount}, categorySum=${categorySum}`
      );
    }

    agentLogs.push({
      stage: 7,
      agent: 'Agent 7: Supervisor Agent',
      status: 'Completed',
      durationMs: 1,
      details: `Published verified session ${sessionId} (${s.totalComments} predictions).`,
      timestamp: new Date().toISOString(),
    });

    return {
      sessionId,
      status: 'Completed',
      startedAt,
      completedAt: new Date().toISOString(),
      agentLogs,
      extraction: {
        uploadedRowCount: state.extraction.uploadedRowCount,
        selectedCommentColumn: state.extraction.selectedCommentColumn,
        detectedFormat: state.extraction.detectedFormat,
      },
      cleaning: {
        inputCount: state.cleaning.inputCount,
        validCount: state.cleaning.validCount,
        emptyRemovedCount: state.cleaning.emptyRemovedCount,
        duplicateRemovedCount: state.cleaning.duplicateRemovedCount,
        removedAuditLog: state.cleaning.removedAuditLog,
      },
      language: state.language.languageCounts,
      validation: {
        oneToOneVerified: state.validation.oneToOneVerified,
        ambiguousFlaggedCount: state.validation.ambiguousFlaggedCount,
        secondaryReviewsCount: state.validation.secondaryReviewsCount,
        validationAuditLog: state.validation.validationAuditLog,
      },
      analytics: state.analytics,
      predictions: state.validation.predictions,
    };
  } catch (err) {
    agentLogs.push({
      stage: 7,
      agent: 'Agent 7: Supervisor Agent',
      status: 'Failed',
      durationMs: 0,
      details: err.message,
      timestamp: new Date().toISOString(),
    });
    const error = new Error(err.message);
    error.resumeState = { ...state, agentLogs };
    throw error;
  } finally {
    activeSessions.delete(sessionId);
  }
}
