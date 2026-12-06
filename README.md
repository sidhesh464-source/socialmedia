# Hadoop-Based Social Media Sentiment Analysis

A full-stack, cloud-ready big data analytics web application demonstrating how large-scale social media data is collected, cleaned, partitioned into simulated HDFS blocks, processed using JavaScript MapReduce (Mapper, Shuffle & Sort, Reducer), classified by sentiment, and visualized in real time.

> **Important Transparency Note:**
> - **HDFS & MapReduce** are implemented as a JavaScript workflow simulation in Node.js; no physical Hadoop cluster is provisioned.
> - **Data Collection** uses manual input, CSV/Excel/JSON/PDF file import, and sample datasets (no unauthorized live social media scraping).
> - **Sentiment Classification** is performed by OpenRouter-hosted LLMs through the Node.js backend. Model-reported confidence is not a measured accuracy score. The system validates output structure and record counts, and sends low-confidence/uncertain predictions to an independent review pass.

---

## Architecture Pipeline

```text
Social Media Data
  → Data Collection (Manual / CSV Import / Sample Datasets + Validation & Deduplication)
  → HDFS Storage Simulation (Block Splitting, Checksums, 3x DataNode Replication)
  → Data Quality Agent
  → Language & Sentiment Agent (OpenRouter)
  → Independent Review Agent (uncertain / low-confidence comments)
  → Validation Agent (one valid result per input record)
  → MapReduce Processing (JavaScript Mapper → Shuffle & Sort → Reducer)
  → Analytics Agent + Supervisor Agent
  → Results Dashboard (Recharts Visualizations + CSV/PDF Export)
  → User / Analyst & Admin Panel
```

---

## Technology Stack

- **Frontend:** React.js (Vite), Tailwind CSS, Recharts, Framer Motion, Lucide React, jsPDF, PapaParse
- **Backend:** Node.js, Express.js, REST API, `csv-parse`, `multer`
- **Database & Auth:** Firebase Authentication, Cloud Firestore, Firestore Security Rules (`firestore.rules`)
- **Hosting:** Firebase Hosting (Frontend) & Render / Railway (Node.js Backend)

---

## Project Structure

```text
├── backend/
│   ├── src/
│   │   ├── config/firebase.js          # Firebase Admin SDK + local fallback
│   │   ├── data/store.js               # Firestore & in-memory data layer
│   │   ├── engine/
│   │   │   ├── hdfsSimulator.js        # HDFS block & 3x replication simulator
│   │   │   ├── multiAgentEngine.js     # OpenRouter multi-agent classification & validation
│   │   │   ├── openRouterClient.js     # Server-side OpenRouter structured-output client
│   │   │   └── textCleaner.js          # Normalization, validation, deduplication
│   │   ├── middleware/auth.js          # Firebase ID Token & Admin verification
│   │   ├── routes/api.js               # Express REST API endpoints
│   │   └── server.js                   # Express app entry point
│   ├── tests/engine.test.js            # Node.js unit tests for engine
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/                 # Layout, ProtectedRoute, StatCard
│   │   ├── config/firebase.js          # Firebase Web SDK initialization
│   │   ├── context/AuthContext.jsx     # Auth, RBAC, and Demo fallback
│   │   ├── data/sampleDatasets.js      # Labeled sample datasets
│   │   ├── pages/                      # All 15 application pages
│   │   └── services/api.js             # Authenticated API client
│   ├── .env.example
│   └── package.json
├── firebase.json                       # Firebase Hosting & Firestore config
├── firestore.rules                     # Production-grade Firestore Security Rules
├── firestore.indexes.json              # Composite Firestore indexes
└── package.json                        # Root workspace scripts
```

---

## Local Installation & Setup

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
- Copy `backend/.env.example` to `backend/.env` and configure `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, and Firebase Admin credentials. The backend verifies Firebase ID tokens using Firebase Admin; it does not accept unverified JWT payloads.
- Copy `frontend/.env.example` to `frontend/.env`, set `VITE_API_BASE_URL` to the Node.js backend URL, and add your Firebase Web SDK config values.
- Never put the OpenRouter API key in frontend environment variables or browser code.

### 3. Run Development Servers
In two terminals:
```bash
# Terminal 1: Start Express API (http://localhost:5000)
npm run dev:backend

# Terminal 2: Start React Frontend (http://localhost:5173)
npm run dev:frontend
```

### 4. Run Backend Engine Tests
```bash
npm run test:backend
```

---

## REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health & Firebase mode |
| `POST` | `/api/posts` | Validate, clean, and store a manual post |
| `GET` | `/api/posts` | Paginated & filterable social media posts |
| `POST` | `/api/datasets/import` | Import CSV/JSON dataset & simulate HDFS blocks |
| `GET` | `/api/datasets` | List all stored datasets |
| `GET` | `/api/datasets/:id` | Get dataset details, records & storage logs |
| `POST` | `/api/ai/analyze-text` | Analyze one comment with the OpenRouter multi-agent pipeline |
| `POST` | `/api/mapreduce/run` | Execute AI multi-agent sentiment analysis and MapReduce aggregation |
| `GET` | `/api/results` | Retrieve processing jobs & sentiment results |
| `GET` | `/api/analytics` | Compute live analytics with date/platform filters |
| `GET` | `/api/reports` | Generate report payload for CSV/PDF export |
| `GET` | `/api/admin/users` | (Admin) List registered users |
| `PATCH` | `/api/admin/users/:uid/role` | (Admin) Update user role |
| `GET` | `/api/admin/logs` | (Admin) View application & storage logs |

---

## Deployment Instructions

### Frontend (Firebase Hosting)
1. Update `.firebaserc` with your Firebase Project ID.
2. Build the frontend:
   ```bash
   npm run build:frontend
   ```
3. Deploy Hosting & Firestore Rules:
   ```bash
   firebase deploy --only hosting,firestore
   ```

### Backend (Render)
1. Create a new **Web Service** on Render from this repository, with Root Directory `backend`.
2. Set Build Command: `npm install`.
3. Set Start Command: `npm start`.
4. Add `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `CORS_ORIGIN`, `APP_URL`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` in the Render Environment settings. Paste the Firebase private key with escaped newlines (`\n`) if required.
5. Confirm `https://YOUR-RENDER-SERVICE.onrender.com/api/health` reports `aiConfigured: true` and `firebaseMode: cloud-firestore`.
6. Set `VITE_API_BASE_URL=https://YOUR-RENDER-SERVICE.onrender.com/api` in `frontend/.env`, build the frontend, and deploy Firebase Hosting.
7. Ensure `CORS_ORIGIN` exactly matches the Firebase Hosting origin (comma-separate any additional trusted origins).
