import { Router } from 'express';
import {
  createPlayer, getPlayer, getAllPlayers, getActiveRace,
  joinRace, getRaceEntry, getPlayerByToastGuid,
  updatePlayerBOHPartner, updatePlayerCharacter,
} from '../db.js';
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

  // Create or update player
  // Use a generated GUID if no toast GUID provided
  const guid = toastEmployeeGuid || `manual-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const player = createPlayer({
    toastEmployeeGuid: guid,
    displayName: displayName.slice(0, 30),
    vehicleType: vehicle,
    colorScheme: color,
  });

  // Store optional BOH and character data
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
