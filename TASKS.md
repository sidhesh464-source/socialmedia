# Social Media AI Multi-Agent Sentiment Analysis

## Objective
Maintain the React + Node.js + Firebase application with a single authoritative OpenRouter-powered AI sentiment pipeline. Do not use Python, Flask, Django, or browser-side keyword sentiment classification.

## Active AI workflow
1. Data Quality Agent validates each input and preserves original text.
2. Language & Sentiment Agent classifies English, Tamil, Tanglish and mixed comments through OpenRouter.
3. Independent Review Agent rechecks uncertain and low-confidence predictions.
4. Validation Agent verifies IDs, labels, confidence ranges and one-result-per-valid-record.
5. Analytics Agent calculates all counts, percentages, platform breakdowns and text-topic frequencies.
6. Supervisor Agent records the workflow trace and confirms completion.

## Key files
- `backend/src/engine/openRouterClient.js` — server-side OpenRouter structured-output client.
- `backend/src/engine/multiAgentEngine.js` — agent orchestration, review, validation and aggregation.
- `backend/src/routes/api.js` — authenticated AI analysis endpoints and Firebase persistence.
- `backend/src/middleware/auth.js` — Firebase Admin ID-token verification.
- `frontend/src/services/api.js` — routes AI endpoints exclusively to the Node backend.
- `frontend/src/pages/MapReducePage.jsx` — multi-agent execution trace and results.
- `frontend/src/pages/SentimentEnginePage.jsx` — single-comment AI tester.

## Environment configuration
- Render: `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `CORS_ORIGIN`, `APP_URL`.
- Firebase Hosting build: `VITE_API_BASE_URL` must point to the Render `/api` base URL.
- Never expose OpenRouter keys in Vite/frontend environment variables.

## Verification
- `npm --prefix backend test`
- `npm --prefix frontend run build`
- Test 50 and 100 comment datasets using a real configured OpenRouter key.
- Confirm `processedRecords === validRecords` and category totals equal processed records.
- Compare model predictions with a manually labelled evaluation dataset before reporting accuracy.

## Operational limits
- Current AI endpoint accepts up to 500 comments per processing job.
- AI model confidence is self-reported and is not equivalent to measured accuracy.
- If OpenRouter is unavailable or returns invalid output, the request fails; there is no keyword-classifier fallback.
