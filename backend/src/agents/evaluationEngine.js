import { classifySingleWithMultilingualNlp } from './sentimentAgent.js';

const LABELS = ['Positive', 'Negative', 'Neutral', 'Uncertain'];

export const LABELLED_EVALUATION_DATASET = [
  // Positive (English, Tanglish, Tamil, Emojis, Litotes)
  { id: 'ev_1', text: 'This app is amazing and super fast! 😍🔥', expected: 'Positive' },
  { id: 'ev_2', text: 'Bro semma mass video, romba nalla iruku!', expected: 'Positive' },
  { id: 'ev_3', text: 'Vera level performance, really satisfied 👍', expected: 'Positive' },
  { id: 'ev_4', text: 'Not bad at all, actually works great!', expected: 'Positive' },
  { id: 'ev_5', text: 'No issues found, smooth and reliable experience.', expected: 'Positive' },
  { id: 'ev_6', text: 'மிகவும் அருமை, சூப்பர் அனுபவம்!', expected: 'Positive' },
  // Negative (English, Tanglish, Tamil, Negation, Sarcasm, Emojis)
  { id: 'ev_7', text: "I don't like this good-looking app at all.", expected: 'Negative' },
  { id: 'ev_8', text: 'Worst update ever, keeps crashing 😡👎', expected: 'Negative' },
  { id: 'ev_9', text: 'Full mokkai da, romba kevalam and waste.', expected: 'Negative' },
  { id: 'ev_10', text: 'Intha service nalla illa, pidikala.', expected: 'Negative' },
  { id: 'ev_11', text: 'Oh great, it crashed again right before saving!', expected: 'Negative' },
  { id: 'ev_12', text: 'Yeah right, best customer support ever 🙄', expected: 'Negative' },
  { id: 'ev_13', text: 'ரொம்ப மோசம், பிடிக்கல.', expected: 'Negative' },
  // Neutral (Factual / Informational)
  { id: 'ev_14', text: 'The package was delivered on Tuesday at 3 PM.', expected: 'Neutral' },
  { id: 'ev_15', text: 'Version 2.4 was released on December 1st.', expected: 'Neutral' },
  { id: 'ev_16', text: 'I downloaded the CSV file from the dashboard.', expected: 'Neutral' },
  { id: 'ev_17', text: 'The meeting starts at 10 AM tomorrow morning.', expected: 'Neutral' },
  // Uncertain (Mixed / Contradictory)
  { id: 'ev_18', text: 'Great design but terrible battery life.', expected: 'Uncertain' },
  { id: 'ev_19', text: 'Good camera quality however the software is awful.', expected: 'Uncertain' },
  { id: 'ev_20', text: 'Nice UI though slow and frustrating export.', expected: 'Uncertain' },
];

/**
 * Evaluates the sentiment classifier against a manually labelled dataset
 * and computes Precision, Recall, F1-score, Accuracy, and Confusion Matrix.
 */
export function evaluateSentimentModel(dataset = LABELLED_EVALUATION_DATASET) {
  const confusionMatrix = {};
  for (const actual of LABELS) {
    confusionMatrix[actual] = { Positive: 0, Negative: 0, Neutral: 0, Uncertain: 0 };
  }

  let correct = 0;
  const details = dataset.map((item) => {
    const res = classifySingleWithMultilingualNlp({
      rowId: item.id,
      originalComment: item.text,
    });
    const predicted = res.sentiment;
    if (predicted === item.expected) correct += 1;
    confusionMatrix[item.expected][predicted] += 1;
    return {
      id: item.id,
      text: item.text,
      expected: item.expected,
      predicted,
      confidence: res.confidence,
      correct: predicted === item.expected,
    };
  });

  const perClassMetrics = {};
  let f1Sum = 0;

  for (const label of LABELS) {
    const tp = confusionMatrix[label][label];
    let fp = 0;
    let fn = 0;
    for (const other of LABELS) {
      if (other !== label) {
        fp += confusionMatrix[other][label];
        fn += confusionMatrix[label][other];
      }
    }
    const precision = tp + fp > 0 ? Number((tp / (tp + fp)).toFixed(3)) : 0;
    const recall = tp + fn > 0 ? Number((tp / (tp + fn)).toFixed(3)) : 0;
    const f1 = precision + recall > 0 ? Number(((2 * precision * recall) / (precision + recall)).toFixed(3)) : 0;
    f1Sum += f1;
    perClassMetrics[label] = { precision, recall, f1, support: tp + fn };
  }

  return {
    totalSamples: dataset.length,
    correctCount: correct,
    accuracy: dataset.length > 0 ? Number(((correct / dataset.length) * 100).toFixed(2)) : 0,
    macroF1: Number((f1Sum / LABELS.length).toFixed(3)),
    perClassMetrics,
    confusionMatrix,
    details,
  };
}
