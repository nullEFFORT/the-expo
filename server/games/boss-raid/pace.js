// Rolling pace calculator for Boss Raid.
// Compares current 15-min sales rate (projected hourly) to historical expected pace.
// Used to modulate dungeon difficulty and trigger ambient narration.

import { getDb } from '../../db.js';
import { toastFetch } from '../../toast-auth.js';
import logger from '../../logger.js';

// Rolling 15-minute sales window: [{ timestamp: ms, amount: number }, ...]
let salesWindow = [];

export function recordSale(amount) {
  const now = Date.now();
  salesWindow.push({ timestamp: now, amount });
  // Trim to last 15 minutes
  const cutoff = now - 15 * 60 * 1000;
  salesWindow = salesWindow.filter(s => s.timestamp >= cutoff);
}

export function currentPace() {
  const now = Date.now();
  const cutoff = now - 15 * 60 * 1000;
  const recent = salesWindow.filter(s => s.timestamp >= cutoff);
  const total = recent.reduce((sum, s) => sum + s.amount, 0);
  // Scale 15-min window to hourly estimate
  return total * 4;
}

export function expectedPace(date = new Date()) {
  try {
    const db = getDb();
    const dayOfWeek = date.getDay();   // 0=Sun … 6=Sat
    const hour = date.getHours();
    const row = db.prepare(
      'SELECT expected_dollars FROM expected_pace WHERE day_of_week = ? AND hour = ?'
    ).get(dayOfWeek, hour);
    return row ? row.expected_dollars : 0;
  } catch {
    return 0;
  }
}

export function paceRatio(date = new Date()) {
  const expected = expectedPace(date);
  if (expected <= 0) return 1; // neutral — no history to compare to
  return currentPace() / expected;
}

// Pull last 4 occurrences of each weekday from Toast order history,
// aggregate into hourly buckets, and upsert into expected_pace table.
export async function seedHistory() {
  logger.info('[pace] Seeding historical pace from Toast...');

  try {
    // We need orders from the last ~4 weeks to get 4 samples per weekday.
    // Toast orders endpoint: /orders/v2/ordersBulk with businessDate range.
    const now = new Date();
    const fourWeeksAgo = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000);

    const startDate = fourWeeksAgo.toISOString().split('T')[0].replace(/-/g, '');
    const endDate = now.toISOString().split('T')[0].replace(/-/g, '');

    const data = await toastFetch(
      `/orders/v2/ordersBulk?startDate=${startDate}&endDate=${endDate}&pageSize=500`,
    );

    if (!data || !Array.isArray(data)) {
      logger.warn('[pace] Toast returned no order history or unexpected format');
      return false;
    }

    // Aggregate: { 'DOW-HOUR': [amount, ...] }
    const buckets = {};

    for (const order of data) {
      const closedDate = order.closedDate || order.paidDate;
      if (!closedDate) continue;

      const d = new Date(closedDate);
      const dow = d.getDay();
      const hour = d.getHours();
      const key = `${dow}-${hour}`;

      // Sum all check totals for this order
      let total = 0;
      for (const check of (order.checks || [])) {
        total += check.totalAmount || 0;
      }

      if (!buckets[key]) buckets[key] = [];
      buckets[key].push(total);
    }

    const db = getDb();
    const upsert = db.prepare(`
      INSERT INTO expected_pace (day_of_week, hour, expected_dollars, sample_count, updated_at)
      VALUES (?, ?, ?, ?, datetime('now'))
      ON CONFLICT(day_of_week, hour) DO UPDATE SET
        expected_dollars = excluded.expected_dollars,
        sample_count = excluded.sample_count,
        updated_at = datetime('now')
    `);

    const upsertAll = db.transaction(() => {
      for (const [key, amounts] of Object.entries(buckets)) {
        const [dow, hour] = key.split('-').map(Number);
        const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
        upsert.run(dow, hour, avg, amounts.length);
      }
    });
    upsertAll();

    logger.info(`[pace] Seeded ${Object.keys(buckets).length} DOW/hour buckets from ${data.length} orders`);
    return true;
  } catch (err) {
    logger.error('[pace] Failed to seed history:', err.message);
    return false;
  }
}

export function resetWindow() {
  salesWindow = [];
}
