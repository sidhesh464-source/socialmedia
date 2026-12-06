import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import apiRoutes from './routes/api.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
const DEFAULT_ORIGINS = [
  'https://social-media-comments-analyse.web.app',
  'https://social-media-comments-analyse.firebaseapp.com',
  'http://localhost:5173',
];
const envOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const allowedOrigins = [...new Set([...DEFAULT_ORIGINS, ...envOrigins])];

app.use(cors({
  origin(origin, callback) {
    const cleanOrigin = origin ? origin.replace(/\/+$/, '') : '';
    if (!cleanOrigin || allowedOrigins.includes('*') || allowedOrigins.includes(cleanOrigin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin is not allowed by CORS.'));
  },
  credentials: false,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

app.get('/', (req, res) => {
  res.json({
    name: 'Hadoop-Based Social Media Sentiment Analysis Backend',
    version: '2.0.0',
    aiProvider: 'OpenRouter',
    endpoints: '/api/health',
  });
});

app.use('/api', apiRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error('[Express Error]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
  });
});

app.listen(PORT, () => {
  console.log(`Hadoop Sentiment Backend API running on http://localhost:${PORT}`);
});
