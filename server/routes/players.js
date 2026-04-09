import { Router } from 'express';
import {
  createPlayer, getPlayer, getAllPlayers, getActiveRace,
  joinRace, getRaceEntry, getPlayerByToastGuid,
  updatePlayerBOHPartner, updatePlayerCharacter,
  getAvailableEmployees, getToastEmployee,
  createPlayerAccount, getPlayerByAlias,
  createSession, deleteSession, getSession,
} from '../db.js';
import { requireSession } from '../middleware/auth.js';
import { generatePinHash, verifyPin } from '../auth-utils.js';
import { broadcast } from '../sse.js';
import logger from '../logger.js';

const router = Router();

const BOH_ROLES = ['line_cook', 'sous_chef', 'dishwasher', 'prep_cook', 'expo'];

const VEHICLE_TYPES = [
  'shopping_cart',
  'crawfish',
  'spatula',
  'deep_fryer',
  'dumpster_fire',
  'wonderbread',
  'ticket_printer',
  'ricky_bobby',
];

const COLOR_SCHEMES = [
  '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff',
  '#ff6600', '#9900ff', '#ff3366', '#33cc33', '#3366ff', '#ffcc00',
];

// Simple in-memory rate limiter: 5 attempts per IP per 5 minutes
const loginAttempts = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const maxAttempts = 5;
  const record = loginAttempts.get(ip);
  if (!record || now > record.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (record.count >= maxAttempts) return false;
  record.count++;
  return true;
}

function resetRateLimit(ip) {
  loginAttempts.delete(ip);
}

// ── Account Creation ──────────────────────────────────────────────────

// GET /api/players/employees/available — list unclaimed Toast employees
router.get('/players/employees/available', (req, res) => {
  const employees = getAvailableEmployees();
  res.json(employees.map(e => ({
    guid: e.guid,
    firstName: e.first_name,
    lastName: e.last_name,
    fullName: `${e.first_name} ${e.last_name}`,
    isBoh: !!e.is_boh,
  })));
});

// POST /api/players/create — create a full player account
router.post('/players/create', (req, res) => {
  const { toastEmployeeGuid, alias, pin, characterConfig } = req.body;

  if (!toastEmployeeGuid || !alias || !pin) {
    return res.status(400).json({ error: 'toastEmployeeGuid, alias, and pin are required' });
  }

  // Alias: 2-30 chars, alphanumeric + spaces
  if (!/^[a-zA-Z0-9 ]{2,30}$/.test(alias)) {
    return res.status(400).json({ error: 'Alias must be 2-30 alphanumeric characters' });
  }

  // PIN: 4 digits
  if (!/^\d{4}$/.test(pin)) {
    return res.status(400).json({ error: 'PIN must be exactly 4 digits' });
  }

  // Employee must exist
  const employee = getToastEmployee(toastEmployeeGuid);
  if (!employee || employee.deleted) {
    return res.status(404).json({ error: 'Employee not found' });
  }

  // Alias must not exist (case-insensitive check done in db)
  const aliasExists = getPlayerByAlias(alias);
  if (aliasExists) {
    return res.status(409).json({ error: 'Alias taken' });
  }

  try {
    const pinHash = generatePinHash(pin);
    const realName = `${employee.first_name} ${employee.last_name}`;
    const player = createPlayerAccount({
      toastEmployeeGuid,
      realName,
      alias,
      pinHash,
      characterConfig: characterConfig || null,
    });

    const sessionToken = createSession(player.id, 24);
    logger.info(`[Players] Account created: ${alias} (id=${player.id})`);
    res.status(201).json({ player, sessionToken });
  } catch (err) {
    if (err.message === 'Employee already claimed') {
      return res.status(409).json({ error: 'Employee already claimed' });
    }
    logger.error(`[Players] Create account error: ${err.message}`);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

// POST /api/players/login — authenticate with alias + PIN
router.post('/players/login', (req, res) => {
  const ip = req.ip;
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many login attempts. Wait 5 minutes.' });
  }

  const { alias, pin } = req.body;
  if (!alias || !pin) {
    return res.status(400).json({ error: 'alias and pin are required' });
  }

  const player = getPlayerByAlias(alias);
  if (!player || !player.pin_hash || !verifyPin(pin, player.pin_hash)) {
    return res.status(401).json({ error: 'Invalid alias or PIN' });
  }

  resetRateLimit(ip);
  const sessionToken = createSession(player.id, 24);
  logger.info(`[Players] Login: ${alias} (id=${player.id})`);
  res.json({ player, sessionToken });
});

// GET /api/players/me — get current player from session
router.get('/players/me', requireSession, (req, res) => {
  const player = getPlayer(req.playerId);
  if (!player) return res.status(404).json({ error: 'Player not found' });
  res.json({ player });
});

// POST /api/players/logout — delete session
router.post('/players/logout', requireSession, (req, res) => {
  deleteSession(req.sessionToken);
  res.json({ ok: true });
});

// ── Race Join ─────────────────────────────────────────────────────────

// Join a race via token
router.post('/players/join', (req, res) => {
  const {
    joinToken, displayName, vehicleType, colorScheme, toastEmployeeGuid,
    bohPartnerName, bohPartnerRole, characterConfig,
  } = req.body;

  if (!joinToken || !displayName) {
    return res.status(400).json({ error: 'joinToken and displayName are required' });
  }

  // Validate join token matches active race
  const race = getActiveRace();
  if (!race || race.join_token !== joinToken) {
    return res.status(403).json({ error: 'Invalid or expired race token. Ask your manager for the current QR code.' });
  }

  // Validate vehicle type
  const vehicle = VEHICLE_TYPES.includes(vehicleType) ? vehicleType : 'shopping_cart';
  const color = COLOR_SCHEMES.includes(colorScheme) ? colorScheme : COLOR_SCHEMES[Math.floor(Math.random() * COLOR_SCHEMES.length)];

  // Validate BOH role if provided
  const bohRole = bohPartnerRole && BOH_ROLES.includes(bohPartnerRole) ? bohPartnerRole : null;

  // If session token provided, use existing player; otherwise create/update
  const incomingToken = req.headers['x-session-token'] || req.query.token;
  let player;

  if (incomingToken) {
    const session = getSession(incomingToken);
    if (session) {
      player = getPlayer(session.playerId);
    }
  }

  if (!player) {
    // Legacy flow: create or upsert by GUID
    const guid = toastEmployeeGuid || `manual-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    player = createPlayer({
      toastEmployeeGuid: guid,
      displayName: displayName.slice(0, 30),
      vehicleType: vehicle,
      colorScheme: color,
    });
  }

  // Update race-specific fields
  if (bohPartnerName || bohRole) {
    updatePlayerBOHPartner(player.id, bohPartnerName || null, bohRole);
  }
  if (characterConfig && typeof characterConfig === 'object') {
    updatePlayerCharacter(player.id, characterConfig);
  }

  // Join the active race
  joinRace(race.id, player.id);
  const entry = getRaceEntry(race.id, player.id);

  broadcast('player_joined', {
    playerId: player.id,
    displayName: player.display_name,
    vehicleType: player.vehicle_type,
    colorScheme: player.color_scheme,
    bohPartnerName: player.boh_partner_name,
    bohPartnerRole: player.boh_partner_role,
  });

  logger.info(`Player joined: ${player.display_name} (id=${player.id}) → race ${race.id}`);

  res.json({
    player,
    entry: {
      score: entry.score,
      position: entry.position,
      laps: entry.laps,
    },
    raceId: race.id,
    raceName: race.name,
  });
});

// Get all players
router.get('/players', (req, res) => {
  const players = getAllPlayers();
  res.json({ players, vehicleTypes: VEHICLE_TYPES, colorSchemes: COLOR_SCHEMES });
});

// Get a specific player with current race stats
router.get('/players/:id', (req, res) => {
  const playerId = parseInt(req.params.id, 10);
  const player = getPlayer(playerId);

  if (!player) {
    return res.status(404).json({ error: 'Player not found' });
  }

  const race = getActiveRace();
  let entry = null;
  if (race) {
    entry = getRaceEntry(race.id, playerId);
  }

  res.json({
    player,
    raceEntry: entry ? {
      raceId: race.id,
      raceName: race.name,
      score: entry.score,
      position: entry.position,
      laps: entry.laps,
      powerUps: entry.power_ups,
      spinouts: entry.spinouts,
    } : null,
  });
});

// Available vehicle types and colors (for registration UI)
router.get('/players/options', (req, res) => {
  res.json({ vehicleTypes: VEHICLE_TYPES, colorSchemes: COLOR_SCHEMES });
});

export default router;
