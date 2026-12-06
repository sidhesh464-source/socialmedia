import test from 'node:test';
import assert from 'node:assert/strict';
import { runSupervisorPipeline } from '../src/agents/supervisorAgent.js';
import { evaluateSentimentModel } from '../src/agents/evaluationEngine.js';
import { detectCommentLanguage } from '../src/agents/languageAgent.js';

function buildTestBatch(count) {
  return Array.from({ length: count }, (_, i) => {
    const mod = i % 4;
    let content = `Uploaded report #${i} today.`;
    if (mod === 0) content = `Amazing experience and semma fast #${i}! 😍`;
    else if (mod === 1) content = `Worst update, broken and waste #${i} 😡`;
    else if (mod === 2) content = `Great design but terrible battery #${i}`;
    return {
      rowId: `r_${i + 1}`,
      platform: i % 2 === 0 ? 'X' : 'Instagram',
      username: `user_${i + 1}`,
      content,
    };
  });
}

for (const size of [10, 50, 100, 500]) {
  test(`Supervisor pipeline verifies exact counts and percentages for ${size} comments`, async () => {
    const records = buildTestBatch(size);
    const session = await runSupervisorPipeline({ records });
    const s = session.analytics.summary;

    assert.equal(session.extraction.uploadedRowCount, size);
    assert.equal(session.cleaning.validCount, size);
    assert.equal(session.predictions.length, size);
    assert.equal(s.totalComments, size);
    assert.equal(s.positiveCount + s.negativeCount + s.neutralCount + s.uncertainCount, size);
    assert.equal(session.validation.oneToOneVerified, true);

    const pctSum =
      s.positivePercentage + s.negativePercentage + s.neutralPercentage + s.uncertainPercentage;
    assert.ok(Math.abs(pctSum - 100) < 0.05);
  });
}

test('Language Detection Agent detects English, Tamil, Tanglish, and Mixed', () => {
  assert.equal(detectCommentLanguage('This dashboard works great').language, 'English');
  assert.equal(detectCommentLanguage('மிகவும் அருமை சூப்பர்').language, 'Tamil');
  assert.equal(detectCommentLanguage('Bro semma mass video romba nalla iruku').language, 'Tanglish');
  assert.equal(detectCommentLanguage('Super app மிகவும் அருமை').language, 'Mixed');
});

test('Evaluation Engine computes Precision, Recall, F1-score, and Confusion Matrix', () => {
  const evalRes = evaluateSentimentModel();
  console.log('EVALUATION:', {
    accuracy: evalRes.accuracy,
    macroF1: evalRes.macroF1,
    perClass: evalRes.perClassMetrics,
  });
  assert.equal(evalRes.totalSamples, 20);
  assert.ok(evalRes.accuracy >= 85, `Expected accuracy >= 85%, got ${evalRes.accuracy}%`);
  assert.ok(evalRes.macroF1 >= 0.85, `Expected macroF1 >= 0.85, got ${evalRes.macroF1}`);
  assert.ok(evalRes.confusionMatrix.Positive.Positive >= 5);
});
