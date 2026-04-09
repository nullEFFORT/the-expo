import { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  getActiveRace, createRace, finishRace, getRaceEntries,
  getRaceHistory, getAllPlayers,
} from '../db.js';
import { broadcast, getClientStats } from '../sse.js';
import config from '../config.js';
import logger from '../logger.js';

const router = Router();

const CONFIG_PATH = path.join(process.env.DATA_DIR || './data', 'admin-config.json');

function loadAdminConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch {
    return {
      adminPin: '1234',
      toastClientId: config.toastClientId || '',
      toastClientSecret: config.toastClientSecret || '',
      toastRestaurantGuid: config.toastRestaurantGuid || '',
      webhookSecret: config.webhookSecret || '',
      defaultLapThreshold: config.defaultLapThreshold || 200,
      domain: config.domain || 'shakenbake.0effort.io',
    };
  }
}

function saveAdminConfig(cfg) {
  fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
}

// Verify admin PIN
function requirePin(req, res, next) {
  const pin = req.headers['x-admin-pin'] || req.query.pin;
  const cfg = loadAdminConfig();
  if (!pin || pin !== cfg.adminPin) {
    return res.status(403).json({ error: 'Invalid PIN' });
  }
  next();
}

// Get admin status (no PIN required — just shows if race is active)
router.get('/admin/status', (req, res) => {
  const race = getActiveRace();
  const clients = getClientStats();
  const entries = race ? getRaceEntries(race.id) : [];

  res.json({
    hasActiveRace: !!race,
    race: race ? {
      id: race.id,
      name: race.name,
      raceType: race.race_type,
      startedAt: race.started_at,
      playerCount: entries.length,
    } : null,
    clients,
    playerCount: getAllPlayers().length,
  });
});

// Login / verify PIN
router.post('/admin/login', (req, res) => {
  const { pin } = req.body;
  const cfg = loadAdminConfig();
  if (pin === cfg.adminPin) {
    res.json({ ok: true });
  } else {
    res.status(403).json({ error: 'Wrong PIN' });
  }
});

// Get full config (PIN required)
router.get('/admin/config', requirePin, (req, res) => {
  const cfg = loadAdminConfig();
  const protocol = req.secure || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const host = req.headers.host || `${cfg.domain}:3005`;
  res.json({
    toastClientId: cfg.toastClientId ? '••••' + cfg.toastClientId.slice(-4) : '',
    toastClientSecret: cfg.toastClientSecret ? '••••••••' : '',
    toastRestaurantGuid: cfg.toastRestaurantGuid,
    webhookSecret: cfg.webhookSecret,
    defaultLapThreshold: cfg.defaultLapThreshold,
    domain: cfg.domain,
    webhookUrl: `${protocol}://${host}/api/webhook/orders${cfg.webhookSecret ? '?secret=' + cfg.webhookSecret : ''}`,
  });
});

// Update config (PIN required)
router.patch('/admin/config', requirePin, (req, res) => {
  const cfg = loadAdminConfig();
  const allowed = ['toastClientId', 'toastClientSecret', 'toastRestaurantGuid', 'webhookSecret', 'defaultLapThreshold', 'domain', 'adminPin'];

  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      cfg[key] = req.body[key];
    }
  }

  saveAdminConfig(cfg);
  logger.info('Admin config updated');
  res.json({ ok: true });
});

// Start a race (PIN required)
router.post('/admin/races/start', requirePin, (req, res) => {
  const { name, raceType, lapThreshold, layoutMode } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Race name is required' });
  }

  const cfg = loadAdminConfig();
  const joinToken = crypto.randomUUID();
  const raceConfig = {
    lapThreshold: lapThreshold || cfg.defaultLapThreshold || 200,
    layoutMode: layoutMode || 'hero_grid',
  };

  const race = createRace({
    name,
    raceType: raceType || 'total_revenue',
    joinToken,
    config: raceConfig,
  });

  broadcast('race_started', {
    race: { ...race, config: raceConfig },
    joinToken,
  });

  logger.info(`[Admin] Race started: "${name}" (${raceType || 'total_revenue'})`);
  res.json({ race: { ...race, config: raceConfig }, joinToken });
});

// End current race (PIN required)
router.post('/admin/races/finish', requirePin, (req, res) => {
  const race = getActiveRace();
  if (!race) {
    return res.status(404).json({ error: 'No active race' });
  }

  const finished = finishRace(race.id);
  const entries = getRaceEntries(race.id);

  broadcast('race_finished', {
    race: finished,
    results: entries.map(e => ({
      position: e.position,
      playerName: e.display_name,
      score: e.score,
    })),
  });

  logger.info(`[Admin] Race finished: id=${race.id}`);
  res.json({ race: finished, results: entries });
});

// Get race history
router.get('/admin/races/history', requirePin, (req, res) => {
  const races = getRaceHistory(50);
  res.json({ races });
});

export default router;
