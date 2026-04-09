import { Router } from 'express';
import {
  getPlayerCoins, getCoinTransactions, getActivePrizes,
  redeemPrize, getRedemptions,
} from '../db.js';
import logger from '../logger.js';

const router = Router();

// Get player coin balance + recent transaction history
router.get('/coins/balance/:playerId', (req, res) => {
  const playerId = parseInt(req.params.playerId, 10);
  const balance = getPlayerCoins(playerId);
  const transactions = getCoinTransactions(playerId, 20);
  res.json({ balance, transactions });
});

// Redeem a prize
router.post('/coins/redeem', (req, res) => {
  const { playerId, prizeId } = req.body;
  if (!playerId || !prizeId) {
    return res.status(400).json({ error: 'playerId and prizeId are required' });
  }
  try {
    const redemption = redeemPrize(parseInt(playerId, 10), parseInt(prizeId, 10));
    logger.info(`Player ${playerId} redeemed prize ${prizeId}`);
    res.status(201).json({ redemption });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get player's redemption history
router.get('/coins/redemptions/:playerId', (req, res) => {
  const playerId = parseInt(req.params.playerId, 10);
  res.json({ redemptions: getRedemptions(playerId) });
});

// Public list of active prizes
router.get('/prizes', (req, res) => {
  res.json({ prizes: getActivePrizes() });
});

export default router;
