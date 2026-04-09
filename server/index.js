import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDb, getDb } from './db.js';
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
import bossRaidRouter from './games/boss-raid/routes.js';
import { startRun as bossRaidStart, isActive as bossRaidIsActive } from './games/boss-raid/engine.js';
import battleRoyaleRouter from './games/battle-royale/routes.js';
import { isActive as brIsActive, getRunState as brGetRunState } from './games/battle-royale/engine.js';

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
app.use('/api', bossRaidRouter);
app.use('/api', battleRoyaleRouter);

// Debug endpoint: TV client sends crash reports here so we can see them in
// docker logs without needing a browser devtools connection.
app.post('/api/debug/tv-error', (req, res) => {
  const { message, stack, componentStack, ua, time } = req.body || {};
  logger.error(`[TV CRASH] ${time || new Date().toISOString()} ${message || 'unknown'}`);
  if (stack) logger.error(`[TV CRASH] stack:\n${stack}`);
  if (componentStack) logger.error(`[TV CRASH] component stack:${componentStack}`);
  if (ua) logger.error(`[TV CRASH] ua: ${ua}`);
  res.json({ ok: true });
});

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

// ── Boss Raid auto-launch ─────────────────────────────────────────────────
// At 5:00 PM local (America/Chicago), auto-start Boss Raid if ≥3 players
// have been seen today and no run is currently active.
function checkBossRaidAutoLaunch() {
  try {
    const localTime = new Intl.DateTimeFormat('en-US', {
      timeZone: process.env.TZ || 'America/Chicago',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).format(new Date());

    const [hour, minute] = localTime.split(':').map(Number);

    // Only fires during the 17:00 minute window
    if (hour !== 17 || minute !== 0) return;
    if (bossRaidIsActive()) return;

    // Count players seen today
    const db = getDb();
    const row = db.prepare(`
      SELECT COUNT(*) as cnt FROM players
      WHERE last_seen_at >= datetime('now', 'start of day')
    `).get();

    if (row && row.cnt >= 3) {
      logger.info(`[boss-raid] Auto-launching at 5 PM — ${row.cnt} players active today`);
      bossRaidStart(null, { autoLaunched: true });
    } else {
      logger.debug(`[boss-raid] Auto-launch skipped — only ${row?.cnt ?? 0} players active`);
    }
  } catch (err) {
    logger.error('[boss-raid] Auto-launch check failed:', err.message);
  }
}

// Check every 60 seconds
setInterval(checkBossRaidAutoLaunch, 60_000);

app.listen(config.port, '0.0.0.0', () => {
  logger.info(`The Expo running on http://0.0.0.0:${config.port}`);
  logger.info(`Environment: ${config.nodeEnv}`);
});
