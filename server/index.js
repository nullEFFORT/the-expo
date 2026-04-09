import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDb } from './db.js';
import { getClientStats } from './sse.js';
import config from './config.js';
import logger from './logger.js';

import webhookRouter from './routes/webhook.js';
import racesRouter from './routes/races.js';
import playersRouter from './routes/players.js';
import trashtalkRouter from './routes/trashtalk.js';
import adminRouter from './routes/admin.js';
import coinsRouter from './routes/coins.js';
import gamesRouter from './routes/games.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Trust first proxy (SWAG/nginx)
app.set('trust proxy', 1);
app.disable('x-powered-by');

// CORS — permissive for now, tighten when behind SWAG
const corsOptions = { origin: true, optionsSuccessStatus: 200 };

app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// API Routes
app.use('/api', webhookRouter);
app.use('/api', racesRouter);
app.use('/api', playersRouter);
app.use('/api', trashtalkRouter);
app.use('/api', adminRouter);
app.use('/api', coinsRouter);
app.use('/api', gamesRouter);

// Health check
app.get('/health', (req, res) => {
  const clients = getClientStats();
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    clients,
  });
});

// Serve static files from React build
app.use(express.static(path.join(__dirname, 'dist')));

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Global error handler
app.use((err, req, res, next) => {
  logger.error(`Unhandled express error: ${err?.message || err}`);
  res.status(500).json({ error: 'Internal server error' });
});

process.on('unhandledRejection', (err) => {
  logger.error(`Unhandled rejection: ${err?.message || err}`);
});

// Initialize and start
initDb();

app.listen(config.port, '0.0.0.0', () => {
  logger.info(`The Expo running on http://0.0.0.0:${config.port}`);
  logger.info(`Environment: ${config.nodeEnv}`);
});
