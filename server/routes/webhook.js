import { Router } from 'express';
import { processOrder } from '../game-engine.js';
import { processOrder as bossRaidProcessOrder, isActive as bossRaidIsActive } from '../games/boss-raid/engine.js';
import { processOrder as brProcessOrder, isActive as brIsActive } from '../games/battle-royale/engine.js';
import config from '../config.js';
import logger from '../logger.js';

const router = Router();

// Toast webhook receiver
// Toast sends the full order object when a check is closed
router.post('/webhook/orders', (req, res) => {
  // Optional: validate webhook secret
  if (config.webhookSecret) {
    const secret = req.query.secret || req.headers['x-webhook-secret'];
    if (secret !== config.webhookSecret) {
      logger.warn('Webhook rejected: invalid secret');
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  try {
    const order = req.body;
    const parsed = parseToastOrder(order);

    if (!parsed) {
      logger.warn('Webhook: could not parse order');
      return res.status(400).json({ error: 'Invalid order data' });
    }

    // Route to active game engines
    if (bossRaidIsActive()) {
      bossRaidProcessOrder(parsed);
    }
    if (brIsActive()) {
      brProcessOrder(parsed);
    }

    const result = processOrder(parsed);

    res.json({ ok: true, processed: !!result });
  } catch (err) {
    logger.error('Webhook error:', err.message);
    res.status(500).json({ error: 'Processing failed' });
  }
});

// Manual test endpoint — simulate an order
router.post('/webhook/test', (req, res) => {
  try {
    const { employeeGuid, checkTotal, items, hasVoid, hasComp } = req.body;

    const orderData = {
      toastOrderGuid: `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      toastEmployeeGuid: employeeGuid,
      checkTotal: checkTotal || 0,
      itemCount: items ? items.length : 0,
      items: (items || []).map(i => ({ name: i.name || 'Test Item', qty: i.qty || 1, price: i.price || 0 })),
      hasDessert: (items || []).some(i => /cake|pie|pudding|cheesecake|brownie|dessert/i.test(i.name)),
      hasVoid: hasVoid || false,
      hasComp: hasComp || false,
      revenueCenter: 'Test',
    };

    // Route to active game engines
    if (bossRaidIsActive()) {
      bossRaidProcessOrder(orderData);
    }
    if (brIsActive()) {
      brProcessOrder(orderData);
    }

    const result = processOrder(orderData);
    res.json({ ok: true, result: result ? { player: result.player.display_name, announcer: result.announcer } : null });
  } catch (err) {
    logger.error('Test webhook error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

function parseToastOrder(order) {
  if (!order) return null;

  // Toast order structure: { guid, server: { guid }, checks: [{ selections: [], totalAmount, ... }] }
  const serverGuid = order.server?.guid;
  if (!serverGuid) {
    logger.debug('Order has no server GUID, skipping');
    return null;
  }

  // Aggregate across all checks in this order
  let checkTotal = 0;
  let itemCount = 0;
  let tipTotal = 0;
  const items = [];
  let hasVoid = false;
  let hasComp = false;
  let hasDessert = false;

  const dessertKeywords = ['cake', 'pie', 'pudding', 'cheesecake', 'brownie', 'dessert', 'cobbler', 'mousse', 'tiramisu', 'sorbet', 'gelato', 'cookie', 'ice cream', 'sundae', 'creme brulee'];

  for (const check of (order.checks || [])) {
    checkTotal += check.totalAmount || 0;

    // Sum tip amounts from payments
    for (const payment of (check.payments || [])) {
      tipTotal += payment.tipAmount || 0;
    }

    // Check for applied discounts (comps)
    if (check.appliedDiscounts && check.appliedDiscounts.length > 0) {
      hasComp = true;
    }

    for (const sel of (check.selections || [])) {
      if (sel.voided) {
        hasVoid = true;
        continue;
      }

      const name = sel.displayName || sel.name || 'Unknown';
      const qty = sel.quantity || 1;
      const price = sel.price || 0;

      items.push({ name, qty, price });
      itemCount += qty;

      if (dessertKeywords.some(kw => name.toLowerCase().includes(kw))) {
        hasDessert = true;
      }
    }
  }

  // Determine revenue center
  const revenueCenter = order.revenueCenter?.name || 'Unknown';

  return {
    toastOrderGuid: order.guid,
    toastEmployeeGuid: serverGuid,
    checkTotal,
    itemCount,
    items,
    hasDessert,
    hasVoid,
    hasComp,
    revenueCenter,
    tipAmount: tipTotal,
    tipPct: checkTotal > 0 ? tipTotal / checkTotal : 0,
    numberOfGuests: order.numberOfGuests || 1,
  };
}

export default router;
