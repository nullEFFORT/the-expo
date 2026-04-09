import { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  getActiveRace, createRace, finishRace, getRaceEntries,
  getRaceHistory, getAllPlayers, addCoins,
  createPrize, getActivePrizes, getAllPrizes, updatePrize, deletePrize,
  getAllRedemptions, fulfillRedemption,
  upsertToastEmployee, getAllEmployeesWithClaimStatus, clearAllVotes,
  getVoteCounts,
} from '../db.js';
import { toastFetch, getToastToken } from '../toast-auth.js';
import { broadcast, getClientStats } from '../sse.js';
import config from '../config.js';
import logger from '../logger.js';
import {
  startRun as bossRaidStart,
  isActive as bossRaidIsActive,
  getRunState,
  getRunHistory,
} from '../games/boss-raid/engine.js';
import {
  startRun as brStart,
  isActive as brIsActive,
  getRunState as brGetRunState,
  getRunHistory as brGetRunHistory,
} from '../games/battle-royale/engine.js';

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
  const bossRaidActive = bossRaidIsActive();
  const bossRaidState = bossRaidActive ? getRunState() : null;
  const battleRoyaleActive = brIsActive();
  const battleRoyaleState = battleRoyaleActive ? brGetRunState() : null;
  const votes = getVoteCounts();

  res.json({
    hasActiveRace: !!race,
    race: race ? {
      id: race.id,
      name: race.name,
      raceType: race.race_type,
      startedAt: race.started_at,
      playerCount: entries.length,
    } : null,
    bossRaidActive,
    bossRaid: bossRaidState ? {
      questName: bossRaidState.questName,
      currentArea: bossRaidState.currentArea,
      areaName: bossRaidState.areaName,
      progressPercent: bossRaidState.progressPercent,
      heroCount: Object.keys(bossRaidState.heroes || {}).length,
      outcome: bossRaidState.outcome || null,
    } : null,
    battleRoyaleActive,
    battleRoyale: battleRoyaleState ? {
      fightersRemaining: battleRoyaleState.fightersRemaining,
      totalFighters: battleRoyaleState.totalFighters,
      startedAt: battleRoyaleState.startedAt,
    } : null,
    clients,
    playerCount: getAllPlayers().length,
    votes,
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

  clearAllVotes();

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

  // Award placement coins
  const PLACEMENT_COINS = { 1: 100, 2: 50, 3: 25 };
  const DEFAULT_PARTICIPATION_COINS = 10;
  for (const entry of entries) {
    const coins = PLACEMENT_COINS[entry.position] ?? DEFAULT_PARTICIPATION_COINS;
    const reason = entry.position <= 3
      ? `P${entry.position} finish in race "${race.name}"`
      : `Participation in race "${race.name}"`;
    try {
      addCoins(entry.player_id, coins, reason, race.id);
    } catch (err) {
      logger.error(`Failed to award coins to player ${entry.player_id}: ${err.message}`);
    }
  }

  broadcast('race_finished', {
    race: finished,
    results: entries.map(e => ({
      position: e.position,
      playerName: e.display_name,
      score: e.score,
      coinsAwarded: PLACEMENT_COINS[e.position] ?? DEFAULT_PARTICIPATION_COINS,
    })),
  });

  logger.info(`[Admin] Race finished: id=${race.id}`);
  res.json({ race: finished, results: entries });
});

// ── Prize Management ─────────────────────────────────────────────────

// Get all prizes (admin — includes inactive)
router.get('/admin/prizes', requirePin, (req, res) => {
  res.json({ prizes: getAllPrizes() });
});

// Create a prize
router.post('/admin/prizes', requirePin, (req, res) => {
  const { name, description, costCoins, imageUrl, quantityAvailable } = req.body;
  if (!name || costCoins === undefined) {
    return res.status(400).json({ error: 'name and costCoins are required' });
  }
  const prize = createPrize({ name, description, costCoins, imageUrl, quantityAvailable });
  logger.info(`[Admin] Prize created: "${name}" (${costCoins} coins)`);
  res.status(201).json({ prize });
});

// Update a prize
router.patch('/admin/prizes/:id', requirePin, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const updates = {};
  const allowed = ['name', 'description', 'cost_coins', 'image_url', 'quantity_available', 'active'];
  // Accept camelCase too
  if (req.body.costCoins !== undefined) updates.cost_coins = req.body.costCoins;
  if (req.body.imageUrl !== undefined) updates.image_url = req.body.imageUrl;
  if (req.body.quantityAvailable !== undefined) updates.quantity_available = req.body.quantityAvailable;
  for (const key of ['name', 'description', 'active']) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  const prize = updatePrize(id, updates);
  res.json({ prize });
});

// Soft-delete (deactivate) a prize
router.delete('/admin/prizes/:id', requirePin, (req, res) => {
  deletePrize(parseInt(req.params.id, 10));
  res.json({ ok: true });
});

// Get all pending redemptions
router.get('/admin/redemptions', requirePin, (req, res) => {
  res.json({ redemptions: getAllRedemptions() });
});

// Fulfill a redemption
router.post('/admin/redemptions/:id/fulfill', requirePin, (req, res) => {
  const redemption = fulfillRedemption(parseInt(req.params.id, 10));
  res.json({ redemption });
});

// Get race history
router.get('/admin/races/history', requirePin, (req, res) => {
  const races = getRaceHistory(50);
  res.json({ races });
});

// ── Employee Sync ─────────────────────────────────────────────────────

const BOH_KEYWORDS = ['cook', 'dishwasher', 'sous', 'prep', 'saucier', 'expo'];

function isBohTitle(title) {
  if (!title) return false;
  const lower = title.toLowerCase();
  return BOH_KEYWORDS.some(k => lower.includes(k));
}

// POST /api/admin/employees/sync — pull employees from Toast API
router.post('/admin/employees/sync', requirePin, async (req, res) => {
  try {
    const [employeesData, jobsData] = await Promise.all([
      toastFetch('/labor/v1/employees'),
      toastFetch('/labor/v1/jobs'),
    ]);

    if (!employeesData) {
      return res.status(502).json({ error: 'Failed to fetch employees from Toast API' });
    }

    // Build job GUID → title map
    const jobMap = {};
    if (Array.isArray(jobsData)) {
      for (const job of jobsData) {
        if (job.guid) jobMap[job.guid] = job.title || job.name || '';
      }
    }

    const employees = Array.isArray(employeesData) ? employeesData : [];
    let count = 0;

    let skipped = 0;
    for (const emp of employees) {
      const guid = emp.guid;
      if (!guid) continue;

      // Skip deleted/inactive employees
      if (emp.deleted) { skipped++; continue; }

      // Resolve job titles from jobReferences
      const jobRefs = emp.jobReferences || [];
      const titles = jobRefs
        .map(ref => jobMap[ref.guid] || '')
        .filter(Boolean);
      const jobTitles = titles.join(', ') || null;
      const bohCheck = titles.some(isBohTitle) || isBohTitle(emp.jobTitle || '');

      upsertToastEmployee({
        guid,
        firstName: emp.firstName || '',
        lastName: emp.lastName || '',
        email: emp.email || null,
        deleted: false,
        jobTitles,
        isBoh: bohCheck,
      });
      count++;
    }

    logger.info(`[Admin] Employee sync: ${count} active employees synced, ${skipped} deleted skipped`);
    res.json({ count, skipped, lastSynced: new Date().toISOString() });
  } catch (err) {
    logger.error(`[Admin] Employee sync error: ${err.message}`);
    res.status(500).json({ error: 'Sync failed' });
  }
});

// GET /api/admin/employees — list all employees with claim status
router.get('/admin/employees', requirePin, (req, res) => {
  const employees = getAllEmployeesWithClaimStatus();
  res.json({ employees });
});

// ── Unified history ───────────────────────────────────────────────────────

router.get('/admin/history', requirePin, (req, res) => {
  const races = getRaceHistory(50).map(r => ({
    type: 'race',
    id: r.id,
    name: r.name,
    subtype: r.race_type,
    outcome: r.status,
    startedAt: r.started_at,
    endedAt: r.finished_at,
    playerCount: r.player_count,
    durationMin: r.finished_at && r.started_at
      ? Math.round((new Date(r.finished_at) - new Date(r.started_at)) / 60000)
      : null,
  }));

  const raids = getRunHistory(50).map(r => ({
    type: 'boss_raid',
    id: r.id,
    name: r.quest_id,
    subtype: r.quest_id,
    outcome: r.outcome,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    playerCount: r.hero_count,
    finalArea: r.final_area,
    totalDamage: r.total_damage,
    durationMin: r.ended_at && r.started_at
      ? Math.round((new Date(r.ended_at) - new Date(r.started_at)) / 60000)
      : null,
  }));

  const battleRoyales = brGetRunHistory(50).map(r => ({
    type: 'battle_royale',
    id: r.id,
    name: r.winner_name ? `Winner: ${r.winner_alias || r.winner_name}` : 'Battle Royale',
    subtype: 'battle_royale',
    outcome: r.outcome,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    playerCount: r.player_count,
    durationMin: r.ended_at && r.started_at
      ? Math.round((new Date(r.ended_at) - new Date(r.started_at)) / 60000)
      : null,
  }));

  const merged = [...races, ...raids, ...battleRoyales].sort(
    (a, b) => new Date(b.startedAt) - new Date(a.startedAt)
  ).slice(0, 50);

  res.json({ history: merged });
});

// ── Launch winner ─────────────────────────────────────────────────────────

router.post('/admin/launch-winner', requirePin, (req, res) => {
  const { name, raceType, questId, lapThreshold, layoutMode, gameOverride } = req.body || {};

  // Admin override takes precedence; fall back to top vote; no default assumed
  let gameType = gameOverride || null;
  if (!gameType) {
    const votes = getVoteCounts().sort((a, b) => b.count - a.count);
    gameType = votes[0]?.gameId || null;
  }
  if (!gameType) {
    return res.status(400).json({ error: 'No game selected and no votes cast' });
  }

  if (gameType === 'boss_raid') {
    if (bossRaidIsActive()) {
      return res.status(409).json({ error: 'Boss Raid already active' });
    }
    if (getActiveRace()) {
      return res.status(409).json({ error: 'A race is already active' });
    }
    try {
      const run = bossRaidStart(questId || null, {});
      clearAllVotes();
      logger.info(`[Admin] Boss Raid launched via launch-winner (quest: ${questId || 'random'})`);
      res.json({ ok: true, gameType: 'boss_raid', runId: run?.id });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else if (gameType === 'battle_royale') {
    if (brIsActive()) {
      return res.status(409).json({ error: 'Battle Royale already active' });
    }
    if (getActiveRace()) {
      return res.status(409).json({ error: 'A race is already active' });
    }
    try {
      const run = brStart({});
      clearAllVotes();
      logger.info('[Admin] Battle Royale launched via launch-winner');
      res.json({ ok: true, gameType: 'battle_royale', runId: run?.id });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else {
    // Default: Shake N Bake
    if (getActiveRace()) {
      return res.status(409).json({ error: 'A race is already active' });
    }
    const cfg = loadAdminConfig();
    const raceName = name || `${new Date().toLocaleDateString('en-US', { weekday: 'short' })} Shift`;
    const joinToken = crypto.randomUUID();
    const raceConfig = {
      lapThreshold: lapThreshold || cfg.defaultLapThreshold || 200,
      layoutMode: layoutMode || 'hero_grid',
    };
    const race = createRace({
      name: raceName,
      raceType: raceType || 'total_revenue',
      joinToken,
      config: raceConfig,
    });
    clearAllVotes();
    broadcast('race_started', { race: { ...race, config: raceConfig }, joinToken });
    logger.info(`[Admin] Shake N Bake launched via launch-winner: "${raceName}"`);
    res.json({ ok: true, gameType: 'shake_n_bake', race, joinToken });
  }
});

// ── Player leaderboard ────────────────────────────────────────────────────

router.get('/admin/players/leaderboard', requirePin, (req, res) => {
  const players = getAllPlayers()
    .map(p => ({
      id: p.id,
      displayName: p.display_name,
      alias: p.alias,
      coins: p.coins || 0,
      profileComplete: !!p.profile_complete,
    }))
    .sort((a, b) => b.coins - a.coins);
  res.json({ players });
});

// ── Toast API health check ────────────────────────────────────────────────

router.get('/admin/toast/health', requirePin, async (req, res) => {
  try {
    const token = await getToastToken();
    if (token) {
      res.json({ ok: true, message: 'Toast API connected', tokenPreview: token.slice(0, 8) + '...' });
    } else {
      res.json({ ok: false, message: 'No token returned — check Client ID and Secret' });
    }
  } catch (err) {
    res.json({ ok: false, message: err.message });
  }
});

export default router;
