# Deploy the AI backend to Render

## 1. Create the Render service

Create a **Web Service** from the project repository and set:

- Root Directory: `backend`
- Runtime: Node
- Build Command: `npm install`
- Start Command: `npm start`
- Node version: 20 or newer

## 2. Add Render environment variables

Add these in Render → your service → Environment. Do not commit real values to Git.

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `CORS_ORIGIN` | `https://social-media-comments-analyse.web.app` |
| `APP_URL` | `https://social-media-comments-analyse.web.app` |
| `OPENROUTER_API_KEY` | Your OpenRouter API key |
| `OPENROUTER_MODEL` | `openai/gpt-4o-mini` (or another model that supports structured JSON output) |
| `OPENROUTER_TIMEOUT_MS` | `90000` |
| `AI_BATCH_SIZE` | `8` |
| `AI_REVIEW_THRESHOLD` | `0.55` |
| `FIREBASE_PROJECT_ID` | Your Firebase project ID |
| `FIREBASE_CLIENT_EMAIL` | `client_email` from a Firebase service-account JSON file |
| `FIREBASE_PRIVATE_KEY` | `private_key` from the same service-account JSON file |

Render supplies `PORT` automatically. For `FIREBASE_PRIVATE_KEY`, preserve the key including its BEGIN/END lines. If entering it as a single line, keep line breaks represented as `\n`.

## 3. Verify the backend

Open:

`https://YOUR-RENDER-SERVICE.onrender.com/api/health`

Expected important fields:

- `status`: `ok`
- `firebaseMode`: `cloud-firestore`
- `aiProvider`: `OpenRouter`
- `aiConfigured`: `true`

If `aiConfigured` is false, check `OPENROUTER_API_KEY`. If `firebaseMode` is `not-configured`, check the Firebase Admin variables. Authenticated AI requests will not run without Firebase Admin verification.

## 4. Connect the React frontend

In `frontend/.env`, set:

```env
VITE_API_BASE_URL=https://YOUR-RENDER-SERVICE.onrender.com/api
```

Keep the existing Firebase Web SDK values in this file. Do not put `OPENROUTER_API_KEY` here.

Then from the project root:

```bash
npm run install:all
npm run build:frontend
firebase deploy --only hosting
```

## 5. Test the AI workflow

1. Sign in using the existing Firebase Google authentication.
2. Import a dataset with a clearly identified comment column.
3. Open **Module 2: MapReduce Processing** and select that dataset.
4. Run **Execute MapReduce Job**.
5. Confirm that processed records equal valid imported comments and that the four sentiment counts add up to the processed count.
6. Inspect the AI Agent Execution Trace and individual explanations.

The current endpoint limit is 500 comments per job. Split larger datasets into batches. Model confidence is self-reported; evaluate real accuracy with a manually labelled test set.
