import { Router } from 'express';
import { insertTrashTalk, getRecentTrashTalk, getPlayer, getActiveRace } from '../db.js';
import { broadcast, sendToPlayer } from '../sse.js';
import { TRASH_TALK_MESSAGES } from '../game-engine.js';
import logger from '../logger.js';

const router = Router();

// Get available trash talk messages
router.get('/trashtalk/messages', (req, res) => {
  res.json({ messages: TRASH_TALK_MESSAGES });
});

// Send trash talk
router.post('/trashtalk', (req, res) => {
  const { fromPlayerId, toPlayerId, message } = req.body;

  if (!fromPlayerId || !message) {
    return res.status(400).json({ error: 'fromPlayerId and message are required' });
  }

  // Validate message is from the approved list
  if (!TRASH_TALK_MESSAGES.includes(message)) {
    return res.status(400).json({ error: 'Nice try. Pick from the list.' });
  }

  const fromPlayer = getPlayer(fromPlayerId);
  if (!fromPlayer) {
    return res.status(404).json({ error: 'Player not found' });
  }

  const toPlayer = toPlayerId ? getPlayer(toPlayerId) : null;

  const race = getActiveRace();
  if (!race) {
    return res.status(400).json({ error: 'No active race' });
  }

  // Store it
  insertTrashTalk({
    fromPlayerId,
    toPlayerId: toPlayerId || null,
    message,
    raceId: race.id,
  });

  const payload = {
    fromPlayerId,
    fromName: fromPlayer.display_name,
    toPlayerId: toPlayerId || null,
    toName: toPlayer ? toPlayer.display_name : 'everyone',
    message,
  };

  // Broadcast to TV (always)
  broadcast('trash_talk', payload);

  // Also send targeted to the recipient's phone
  if (toPlayerId) {
    sendToPlayer(toPlayerId, 'trash_talk_received', payload);
  }

  logger.info(`Trash talk: ${fromPlayer.display_name} → ${toPlayer ? toPlayer.display_name : 'ALL'}: "${message}"`);

  res.json({ ok: true });
});

// Get recent trash talk for current race
router.get('/trashtalk/recent', (req, res) => {
  const race = getActiveRace();
  if (!race) {
    return res.json({ messages: [] });
  }

  const messages = getRecentTrashTalk(race.id);
  res.json({ messages });
});

export default router;
