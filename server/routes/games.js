import { Router } from 'express';
import { castVote, getVoteCounts, getMyVote, getLobbyPlayers } from '../db.js';
import { requireSession } from '../middleware/auth.js';
import { broadcast } from '../sse.js';
import logger from '../logger.js';

const router = Router();

const GAME_MODES = [
  { id: 'shake_n_bake', name: 'Shake N Bake', description: 'Split-screen racing. Sales = speed.', icon: '🏎️', available: true },
  { id: 'boss_raid', name: 'Boss Raid', description: 'D&D dungeon crawl. The whole shift is your dungeon.', icon: '🐲', available: true },
  { id: 'fighter', name: 'Fighter', description: '1v1 tournament bracket. Coming soon.', icon: '🥊', available: false },
];

const GAME_IDS = new Set(GAME_MODES.map(g => g.id));

function withVoteCounts(modes) {
  const counts = getVoteCounts();
  const countMap = {};
  for (const { gameId, count } of counts) countMap[gameId] = count;
  return modes.map(m => ({ ...m, votes: countMap[m.id] || 0 }));
}

// GET /api/games — list game modes with current vote counts
router.get('/games', (req, res) => {
  res.json({ games: withVoteCounts(GAME_MODES) });
});

// POST /api/games/vote — cast or change vote (session required)
router.post('/games/vote', requireSession, (req, res) => {
  const { gameId } = req.body;
  if (!gameId || !GAME_IDS.has(gameId)) {
    return res.status(400).json({ error: 'Invalid gameId' });
  }

  castVote(req.playerId, gameId);

  const games = withVoteCounts(GAME_MODES);
  broadcast('vote_update', { games });

  logger.info(`[Games] Vote: player ${req.playerId} → ${gameId}`);
  res.json({ ok: true, gameId, games });
});

// GET /api/games/my-vote — get current player's vote
router.get('/games/my-vote', requireSession, (req, res) => {
  const gameId = getMyVote(req.playerId);
  res.json({ gameId });
});

// GET /api/lobby/players — players in the current voting lobby (for TV display)
router.get('/lobby/players', (req, res) => {
  const players = getLobbyPlayers().map(p => ({
    id: p.id,
    alias: p.alias,
    realName: p.real_name,
    colorScheme: p.color_scheme,
    characterConfig: p.character_config ? JSON.parse(p.character_config) : null,
    votedFor: p.game_id,
  }));
  res.json({ players, games: withVoteCounts(GAME_MODES) });
});

export default router;
