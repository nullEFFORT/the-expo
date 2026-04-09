import { Router } from 'express';
import crypto from 'crypto';
import QRCode from 'qrcode';
import {
  createRace, getActiveRace, finishRace, getRaceEntries,
  getRaceHistory, getRaceResults,
} from '../db.js';
import { addClient, broadcast } from '../sse.js';
import config from '../config.js';
import logger from '../logger.js';

const router = Router();

// SSE endpoint
router.get('/events', (req, res) => {
  const clientType = req.query.type === 'tv' ? 'tv' : 'mobile';
  const playerId = req.query.playerId ? parseInt(req.query.playerId, 10) : null;

  const clientId = addClient(res, clientType, playerId);
  if (!clientId) return; // rejected by SSE manager
});

// Get current active race with entries
router.get('/races/current', (req, res) => {
  const race = getActiveRace();
  if (!race) {
    return res.json({ race: null, entries: [] });
  }

  const entries = getRaceEntries(race.id);
  const raceConfig = JSON.parse(race.config || '{}');

  res.json({
    race: {
      ...race,
      config: raceConfig,
    },
    entries: entries.map(e => ({
      playerId: e.player_id,
      displayName: e.display_name,
      vehicleType: e.vehicle_type,
      colorScheme: e.color_scheme,
      score: e.score,
      position: e.position,
      laps: e.laps,
      powerUps: e.power_ups,
      spinouts: e.spinouts,
    })),
    lapThreshold: raceConfig.lapThreshold || config.defaultLapThreshold,
  });
});

// Start a new race
router.post('/races', (req, res) => {
  const { name, raceType, lapThreshold, prizes } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Race name is required' });
  }

  const joinToken = crypto.randomUUID();
  const raceConfig = {
    lapThreshold: lapThreshold || config.defaultLapThreshold,
    prizes: prizes || [],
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

  logger.info(`Race started: "${name}" (${raceType || 'total_revenue'}) token=${joinToken}`);

  res.json({ race: { ...race, config: raceConfig }, joinToken });
});

// End a race
router.post('/races/:id/finish', (req, res) => {
  const raceId = parseInt(req.params.id, 10);
  const race = finishRace(raceId);

  if (!race) {
    return res.status(404).json({ error: 'Race not found' });
  }

  const results = getRaceResults(raceId);

  broadcast('race_finished', {
    race,
    results: results.map(r => ({
      position: r.final_position,
      playerName: r.display_name,
      score: r.final_score,
      prize: r.prize,
    })),
  });

  logger.info(`Race finished: id=${raceId}`);

  res.json({ race, results });
});

// Get QR code for current race
router.get('/races/qr', async (req, res) => {
  const race = getActiveRace();
  if (!race) {
    return res.status(404).json({ error: 'No active race' });
  }

  // Use request host header so QR works on LAN IP during testing
  const protocol = req.secure || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const host = req.headers.host || `${config.domain}:${config.port}`;
  const url = `${protocol}://${host}/join/${race.join_token}`;

  try {
    const qrDataUrl = await QRCode.toDataURL(url, {
      width: 400,
      margin: 2,
      color: { dark: '#e94560', light: '#1a1a2e' },
    });

    res.json({ url, qrDataUrl, joinToken: race.join_token });
  } catch (err) {
    logger.error('QR generation error:', err.message);
    res.status(500).json({ error: 'QR generation failed' });
  }
});

// Lobby QR — points to base URL for standby/voting (no race required)
router.get('/lobby/qr', async (req, res) => {
  const protocol = req.secure || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const host = req.headers.host || `${config.domain}:${config.port}`;
  const url = `${protocol}://${host}/`;

  try {
    const qrDataUrl = await QRCode.toDataURL(url, {
      width: 400,
      margin: 2,
      color: { dark: '#e94560', light: '#1a1a2e' },
    });
    res.json({ url, qrDataUrl });
  } catch (err) {
    logger.error('Lobby QR generation error:', err.message);
    res.status(500).json({ error: 'QR generation failed' });
  }
});

// Race history
router.get('/races/history', (req, res) => {
  const limit = parseInt(req.query.limit || '20', 10);
  const races = getRaceHistory(limit);
  res.json({ races });
});

// Race results
router.get('/races/:id/results', (req, res) => {
  const raceId = parseInt(req.params.id, 10);
  const results = getRaceResults(raceId);
  res.json({ results });
});

export default router;
