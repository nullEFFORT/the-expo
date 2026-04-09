// Battle Royale — API routes
// Mounted at /api in server/index.js

import { Router } from 'express';
import { startRun, endRun, getRunState, isActive, getRunHistory, triggerPaceCheck } from './engine.js';
import { getBattleRoyaleFighters } from '../../db.js';
import logger from '../../logger.js';
import fs from 'fs';
import path from 'path';

const router = Router();

const CONFIG_PATH = path.join(process.env.DATA_DIR || './data', 'admin-config.json');

function loadAdminConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch {
    return { adminPin: '1234' };
  }
}

function requirePin(req, res, next) {
  const pin = req.headers['x-admin-pin'] || req.query.pin;
  const cfg = loadAdminConfig();
  if (!pin || pin !== cfg.adminPin) {
    return res.status(403).json({ error: 'Invalid PIN' });
  }
  next();
}

// ── Public endpoints ──────────────────────────────────────────────────────────

router.get('/battle-royale/state', (req, res) => {
  res.json(getRunState());
});

router.get('/battle-royale/history', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 20, 100);
  res.json({ runs: getRunHistory(limit) });
});

router.get('/battle-royale/run/:id/fighters', (req, res) => {
  const fighters = getBattleRoyaleFighters(parseInt(req.params.id, 10));
  res.json({ fighters });
});

// ── Admin endpoints ───────────────────────────────────────────────────────────

router.post('/admin/battle-royale/start', requirePin, (req, res) => {
  try {
    if (isActive()) {
      return res.status(409).json({ error: 'A Battle Royale is already active' });
    }
    const { config: runConfig } = req.body || {};
    const result = startRun(runConfig || {});
    res.json({ ok: true, ...result });
  } catch (err) {
    logger.error('[battle-royale] start error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.post('/admin/battle-royale/pace-check', requirePin, (req, res) => {
  const result = triggerPaceCheck();
  if (result.error) return res.status(404).json(result);
  res.json(result);
});

router.post('/admin/battle-royale/end', requirePin, (req, res) => {
  if (!isActive()) {
    return res.status(404).json({ error: 'No active Battle Royale' });
  }
  const { outcome } = req.body || {};
  endRun(outcome || 'ended');
  res.json({ ok: true });
});

export default router;
