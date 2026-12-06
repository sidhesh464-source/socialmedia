import { cleanPostText } from './textCleaner.js';

// English + Tamil-English (Tanglish) weighted lexicons
export const POSITIVE_LEXICON = {
  // Core English positive
  happy: 1.4, happily: 1.3, happiness: 1.4, excellent: 1.8, amazing: 1.7, amazed: 1.5,
  good: 1.2, love: 1.7, loved: 1.6, loves: 1.6, loving: 1.5, great: 1.6, wonderful: 1.7,
  satisfied: 1.5, satisfying: 1.4, awesome: 1.7, fantastic: 1.8, best: 1.6, helpful: 1.4,
  brilliant: 1.7, recommend: 1.5, recommended: 1.5, impressed: 1.5, impressive: 1.5,
  enjoy: 1.4, enjoyed: 1.4, enjoying: 1.4, fast: 1.1, faster: 1.2, fastest: 1.3,
  smooth: 1.3, smoothly: 1.3, clean: 1.1, reliable: 1.3, nice: 1.2, cool: 1.2,
  perfect: 1.7, perfectly: 1.6, super: 1.5, superb: 1.7, outstanding: 1.8,
  pleased: 1.4, delighted: 1.6, glad: 1.3, thank: 1.1, thanks: 1.2, thankful: 1.3,
  appreciate: 1.4, appreciated: 1.4, favorite: 1.4, favourite: 1.4, fun: 1.3,
  exciting: 1.4, excited: 1.4, solid: 1.2, easy: 1.1, convenient: 1.2, worth: 1.2,
  positive: 1.3, success: 1.4, successful: 1.4, better: 1.1, strong: 1.1, smart: 1.2,
  innovative: 1.4, effective: 1.3, efficient: 1.3, friendly: 1.3, polite: 1.2,
  professional: 1.2, wow: 1.3, bravo: 1.5, like: 1.0, liked: 1.2, likes: 1.1,
  win: 1.3, winning: 1.3, useful: 1.3, comfortable: 1.2, joy: 1.5, cheerful: 1.4,
  incredible: 1.7, phenomenal: 1.8,
  // Tamil-English (Tanglish) positive
  semma: 1.7, sema: 1.7, mass: 1.5, massu: 1.5, veralevel: 1.8, adipoli: 1.7,
  tharam: 1.6, tharama: 1.6, arumai: 1.6, kalakkal: 1.6, nalla: 1.3, nallaruku: 1.5,
  nallairuku: 1.5, pidichiruku: 1.5, pidikum: 1.3, superr: 1.6, pakka: 1.4,
  santhosham: 1.6, magizhchi: 1.6, azhagu: 1.4, azhaga: 1.4, gethu: 1.5,
};

export const NEGATIVE_LEXICON = {
  // Core English negative
  bad: 1.4, worst: 1.9, terrible: 1.8, terribly: 1.7, hate: 1.8, hated: 1.7,
  hates: 1.7, hating: 1.7, poor: 1.5, poorly: 1.5, disappointed: 1.6, disappointing: 1.6,
  disappointment: 1.7, angry: 1.6, useless: 1.8, awful: 1.8, horrible: 1.8, horribly: 1.7,
  broken: 1.6, slow: 1.2, slower: 1.3, slowest: 1.5, frustrating: 1.6, frustrated: 1.6,
  annoying: 1.5, annoyed: 1.5, waste: 1.6, wasted: 1.6, scam: 1.9, fail: 1.5,
  failed: 1.5, failing: 1.5, failure: 1.6, buggy: 1.6, bug: 1.2, bugs: 1.3,
  crash: 1.5, crashed: 1.6, crashing: 1.6, trash: 1.8, garbage: 1.8, pathetic: 1.8,
  disgusting: 1.8, boring: 1.3, mediocre: 1.1, unhappy: 1.5, upset: 1.5, sad: 1.3,
  sadly: 1.2, regret: 1.5, regretted: 1.5, unusable: 1.8, unreliable: 1.5, rude: 1.6,
  unhelpful: 1.5, expensive: 1.1, overpriced: 1.4, lag: 1.3, laggy: 1.5, lagging: 1.5,
  stuck: 1.2, freeze: 1.3, freezing: 1.4, froze: 1.4, error: 1.2, errors: 1.2,
  missing: 1.1, delay: 1.2, delayed: 1.2, confusing: 1.2, confused: 1.1, weak: 1.2,
  inferior: 1.5, defective: 1.7, damaged: 1.6, problem: 1.1, issues: 1.1, issue: 1.1,
  dislike: 1.5, disliked: 1.5, sucks: 1.7, suck: 1.7,
  // Tamil-English (Tanglish) negative
  mokka: 1.6, mokkai: 1.6, kevalam: 1.8, kevalama: 1.8, kaduppu: 1.6, sothappal: 1.7,
  bore: 1.3, pidikala: 1.6, pidikavilla: 1.6, kashtam: 1.4, thappu: 1.4,
  mosam: 1.7, mosama: 1.7, wasteu: 1.7, kuppai: 1.8, kuppa: 1.8,
};

// Multi-word Tanglish & English phrases (checked before token loop)
const PHRASE_PATTERNS = [
  { regex: /\b(vera\s+level|romba\s+nalla|nalla\s+iruku|nalla\s+irukku|super\s+iruku|semma\s+mass)\b/gi, polarity: 'pos', weight: 1.8, label: 'tanglish_positive_phrase' },
  { regex: /\b(nalla\s+illa|nallave\s+illa|seri\s+illa|super\s+illa|pidikala|pidika\s+villa|romba\s+mosam|waste\s+of\s+time|waste\s+of\s+money)\b/gi, polarity: 'neg', weight: 1.8, label: 'negated_or_tanglish_negative' },
  { regex: /\b(not\s+bad|no\s+problem|no\s+issue|no\s+issues|zero\s+issues|never\s+disappointed)\b/gi, polarity: 'pos', weight: 1.4, label: 'positive_litotes' },
  { regex: /\b(don'?t\s+like|do\s+not\s+like|didn'?t\s+like|not\s+good|not\s+great|not\s+happy|not\s+satisfied|not\s+worth|not\s+working|never\s+again)\b/gi, polarity: 'neg', weight: 1.7, label: 'negated_positive' },
];

// Sarcasm indicators
const SARCASM_PATTERNS = [
  /\b(yeah\s+right|as\s+if|thanks\s+for\s+nothing|just\s+what\s+i\s+needed)\b/i,
  /\b(oh\s+great|wow\s+amazing|love\s+how\s+it)\b.*\b(crash|crashed|bug|broken|slow|error|fail|delayed|wait|waited)\b/i,
  /\/s\b/i,
];

const POSITIVE_EMOJIS = ['😀', '😃', '😄', '😁', '😊', '😍', '🥰', '❤️', '💖', '👍', '🔥', '🎉', '⭐', '🌟', '💯', '🙌', '👏', '🤩', '🥳'];
const NEGATIVE_EMOJIS = ['😡', '😠', '🤬', '👎', '💔', '😢', '😭', '😞', '😔', '😤', '💩', '🤮', '🤢', '😫', '😩', '😒'];
const SARCASM_EMOJIS = ['🙄', '🙃', '😏'];

const NEGATION_WORDS = new Set([
  'not', 'no', 'never', 'dont', "don't", 'didnt', "didn't", 'doesnt', "doesn't",
  'cant', "can't", 'wont', "won't", 'isnt', "isn't", 'wasnt', "wasn't",
  'arent', "aren't", 'hardly', 'barely', 'neither', 'nor', 'illa', 'illai',
]);

const INTENSIFIERS = new Set(['very', 'really', 'so', 'extremely', 'super', 'totally', 'romba', 'migavum']);
const CONTRAST_WORDS = new Set(['but', 'however', 'though', 'although', 'yet', 'aana']);

/**
 * Context-aware multilingual NLP sentiment classifier (English + Tamil-English,
 * negation scope, discourse contrast, emojis, sarcasm, and 4-class output:
 * Positive | Negative | Neutral | Uncertain).
 */
export function classifySentiment(rawText, customConfig = {}) {
  const raw = String(rawText || '');
  const cleanedText = cleanPostText(raw);
  const lower = cleanedText.toLowerCase();

  let positiveScore = 0;
  let negativeScore = 0;
  const matchedPositive = [];
  const matchedNegative = [];
  const negatedMatches = [];
  let sarcasmDetected = false;

  // 1. Check emojis
  for (const e of POSITIVE_EMOJIS) {
    if (raw.includes(e)) {
      positiveScore += 1.2;
      matchedPositive.push(e);
    }
  }
  for (const e of NEGATIVE_EMOJIS) {
    if (raw.includes(e)) {
      negativeScore += 1.3;
      matchedNegative.push(e);
    }
  }
  for (const e of SARCASM_EMOJIS) {
    if (raw.includes(e)) {
      sarcasmDetected = true;
    }
  }

  // 2. Check sarcasm patterns
  for (const pat of SARCASM_PATTERNS) {
    if (pat.test(raw)) {
      sarcasmDetected = true;
      break;
    }
  }

  // 3. Check multi-word phrases (English + Tanglish)
  let maskedLower = lower;
  for (const p of PHRASE_PATTERNS) {
    const matches = maskedLower.match(p.regex);
    if (matches) {
      for (const m of matches) {
        if (p.polarity === 'pos') {
          positiveScore += p.weight;
          matchedPositive.push(m.trim());
        } else {
          negativeScore += p.weight;
          matchedNegative.push(m.trim());
          negatedMatches.push({ phrase: m.trim(), flippedTo: 'Negative' });
        }
      }
      maskedLower = maskedLower.replace(p.regex, ' ');
    }
  }

  // 4. Token-level scoring with negation window (up to 3 words) & post-contrast weighting
  const tokens = maskedLower
    .replace(/[^\w\s']/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const customPos = new Set((customConfig.positiveKeywords || []).map((w) => w.toLowerCase().trim()));
  const customNeg = new Set((customConfig.negativeKeywords || []).map((w) => w.toLowerCase().trim()));

  let postContrast = false;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (CONTRAST_WORDS.has(token)) {
      postContrast = true;
      continue;
    }

    const prev1 = tokens[i - 1] || '';
    const prev2 = tokens[i - 2] || '';
    const prev3 = tokens[i - 3] || '';
    const isNegated =
      NEGATION_WORDS.has(prev1) || NEGATION_WORDS.has(prev2) || NEGATION_WORDS.has(prev3);
    const hasIntensifier = INTENSIFIERS.has(prev1) || INTENSIFIERS.has(prev2);
    const multiplier = (hasIntensifier ? 1.3 : 1.0) * (postContrast ? 1.25 : 1.0);

    const posWeight = POSITIVE_LEXICON[token] || (customPos.has(token) ? 1.3 : 0);
    const negWeight = NEGATIVE_LEXICON[token] || (customNeg.has(token) ? 1.3 : 0);

    if (posWeight > 0) {
      if (isNegated) {
        negativeScore += posWeight * multiplier;
        matchedNegative.push(`not ${token}`);
        negatedMatches.push({ phrase: `${prev1 || prev2} ${token}`, flippedTo: 'Negative' });
      } else {
        positiveScore += posWeight * multiplier;
        matchedPositive.push(token);
      }
    } else if (negWeight > 0) {
      if (isNegated) {
        positiveScore += negWeight * multiplier;
        matchedPositive.push(`not ${token}`);
        negatedMatches.push({ phrase: `${prev1 || prev2} ${token}`, flippedTo: 'Positive' });
      } else {
        negativeScore += negWeight * multiplier;
        matchedNegative.push(token);
      }
    }
  }

  // Handle sarcasm: positive wording in a sarcastic context is negative sentiment
  if (sarcasmDetected) {
    negativeScore += positiveScore + 0.5;
    positiveScore = 0;
    matchedNegative.push('sarcasm_detected');
  }

  const netScore = Number((positiveScore - negativeScore).toFixed(2));
  const totalSignal = positiveScore + negativeScore;
  const isMixed = positiveScore > 0 && negativeScore > 0;

  let sentiment = 'Neutral';
  let confidence = 0.72;

  if (totalSignal === 0) {
    // No sentiment keywords/emojis: Neutral factual text (or Uncertain if extremely cryptic/short symbol)
    const alphaCount = (cleanedText.match(/[a-zA-Z]/g) || []).length;
    if (alphaCount < 3 && cleanedText.length > 0) {
      sentiment = 'Uncertain';
      confidence = 0.42;
    } else {
      sentiment = 'Neutral';
      confidence = 0.78;
    }
  } else {
    const hasContrast = /\b(but|however|though|although|yet|aana)\b/i.test(lower);
    const dominance = Math.abs(netScore) / totalSignal;
    if (isMixed && dominance < 0.35 && (hasContrast || negatedMatches.length === 0)) {
      sentiment = 'Uncertain';
      confidence = Number((0.45 + dominance * 0.25).toFixed(2));
    } else if (netScore > 0.2 || (negatedMatches.some((n) => n.flippedTo === 'Positive') && !hasContrast && positiveScore >= negativeScore)) {
      sentiment = 'Positive';
      confidence = Math.min(0.98, Number((0.62 + dominance * 0.34).toFixed(2)));
    } else if (netScore < -0.2 || (negatedMatches.some((n) => n.flippedTo === 'Negative') && !hasContrast && negativeScore >= positiveScore)) {
      sentiment = 'Negative';
      confidence = Math.min(0.98, Number((0.62 + dominance * 0.34).toFixed(2)));
    } else {
      sentiment = 'Uncertain';
      confidence = 0.48;
    }
  }

  return {
    cleanedText,
    sentiment,
    score: netScore,
    positiveScore: Number(positiveScore.toFixed(2)),
    negativeScore: Number(negativeScore.toFixed(2)),
    confidence,
    isMixed,
    sarcasmDetected,
    matchedPositive,
    matchedNegative,
    negatedMatches,
    method: 'Multilingual NLP Engine (EN + Tanglish, Negation, Contrast, Emoji & Sarcasm)',
  };
}
