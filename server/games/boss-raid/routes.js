// Boss Raid — API routes
// Mounted at /api in server/index.js

import { Router } from 'express';
import {
  startRun, endRun, getRunState, isActive,
  addHero, getRunHistory, getRunHeroes,
} from './engine.js';
import { listQuests } from './quests.js';
import { seedHistory } from './pace.js';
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

// ── Public endpoints ──────────────────────────────────────────────────────

// Current run state (TV display + mobile companions)
router.get('/boss-raid/state', (req, res) => {
  res.json(getRunState());
});

// Available quests list
router.get('/boss-raid/quests', (req, res) => {
  res.json({ quests: listQuests() });
});

// Past run history (for leaderboard/end-of-night)
router.get('/boss-raid/history', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 20, 100);
  res.json({ runs: getRunHistory(limit) });
});

// Heroes for a specific run (for history detail)
router.get('/boss-raid/run/:id/heroes', (req, res) => {
  const heroes = getRunHeroes(parseInt(req.params.id, 10));
  res.json({ heroes });
});

// ── Admin endpoints (PIN-protected) ──────────────────────────────────────

// Start a new run
router.post('/admin/boss-raid/start', requirePin, (req, res) => {
  try {
    if (isActive()) {
      return res.status(409).json({ error: 'A run is already active. End it first or force-end via /admin/boss-raid/end' });
    }

    const { questId, dailySpecials, config: runConfig } = req.body;
    const result = startRun(questId || null, { dailySpecials: dailySpecials || [], ...runConfig });

    res.json({ ok: true, ...result });
  } catch (err) {
    logger.error('[boss-raid] start error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Force-end the current run
router.post('/admin/boss-raid/end', requirePin, (req, res) => {
  if (!isActive()) {
    return res.status(404).json({ error: 'No active run' });
  }

  const { outcome } = req.body;
  endRun(outcome || 'ended');
  res.json({ ok: true });
});

// Seed historical pace data from Toast
router.post('/admin/boss-raid/seed-history', requirePin, async (req, res) => {
  try {
    const ok = await seedHistory();
    res.json({ ok });
  } catch (err) {
    logger.error('[boss-raid] seed-history error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Manually add a hero to the current run (for pre-staging)
router.post('/admin/boss-raid/add-hero', requirePin, (req, res) => {
  if (!isActive()) {
    return res.status(404).json({ error: 'No active run' });
  }

  const { playerId, bohRole } = req.body;
  if (!playerId) {
    return res.status(400).json({ error: 'playerId required' });
  }

  const hero = addHero(Number(playerId), bohRole || 'none');
  res.json({ ok: true, hero });
});

export default router;
