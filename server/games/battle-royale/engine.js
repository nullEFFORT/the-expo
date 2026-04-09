// Battle Royale — game engine
// All FOH servers compete; last fighter standing wins.
// HP changes are driven by real Toast order data.

import {
  getPlayerByToastGuid, createPlayer, touchPlayer, getToastEmployee, addCoins,
  createBattleRoyaleRun, finalizeBattleRoyaleRun, saveFighterResult, getBattleRoyaleHistory,
} from '../../db.js';
import { broadcast } from '../../sse.js';
import logger from '../../logger.js';

// ── Constants ─────────────────────────────────────────────────────────────────

const PACE_CHECK_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
const IDLE_THRESHOLD_MS      = 20 * 60 * 1000; // 20 min without order → start idle damage
const IDLE_DAMAGE_INTERVAL_MS = 5 * 60 * 1000; // damage tick while idle
const IDLE_DAMAGE_HP         = 5;

const MAX_HP = 100;

const DAMAGE = {
  void: 15,
  comp: 8,
};

const HEAL = {
  bigCheck:   10,   // checkTotal >= 10000 (cents, i.e. $100)
  dessert:     5,
  goodTip:     5,   // tipPct > 0.20
  combo:       3,   // itemCount >= 3
  firstBlood: 10,   // first check of the run
};

// ── In-Memory State ───────────────────────────────────────────────────────────

let currentRun = null;
let tickTimer   = null;

// ── Helpers ───────────────────────────────────────────────────────────────────

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function activeFighters() {
  if (!currentRun) return [];
  return Object.values(currentRun.fighters).filter(f => !f.eliminated);
}

function applyHpChange(fighter, delta, reason) {
  const before = fighter.hp;
  fighter.hp = Math.max(0, Math.min(MAX_HP, fighter.hp + delta));
  const actual = fighter.hp - before;
  if (actual !== 0) {
    fighter.events.unshift({
      type: delta > 0 ? 'heal' : 'damage',
      delta: actual,
      reason,
      ts: Date.now(),
    });
    if (fighter.events.length > 20) fighter.events.length = 20;
  }
  return actual;
}

// ── Tick ──────────────────────────────────────────────────────────────────────

function tick() {
  if (!currentRun) return;

  const now = Date.now();

  // ── Pace check ──────────────────────────────────────────────────────
  if (now >= currentRun.nextPaceCheckAt) {
    runPaceCheck();
    currentRun.nextPaceCheckAt = now + PACE_CHECK_INTERVAL_MS;
  }

  // ── Idle damage ─────────────────────────────────────────────────────
  for (const fighter of activeFighters()) {
    if (!fighter.lastOrderAt) continue;
    const idle = now - fighter.lastOrderAt;
    if (idle >= IDLE_THRESHOLD_MS) {
      // Every IDLE_DAMAGE_INTERVAL_MS of idle time apply damage
      if (!fighter.nextIdleDamageAt) {
        fighter.nextIdleDamageAt = fighter.lastOrderAt + IDLE_THRESHOLD_MS + IDLE_DAMAGE_INTERVAL_MS;
      }
      if (now >= fighter.nextIdleDamageAt) {
        applyHpChange(fighter, -IDLE_DAMAGE_HP, 'Off the floor');
        fighter.nextIdleDamageAt = now + IDLE_DAMAGE_INTERVAL_MS;
        broadcast('battle_royale_hp_change', {
          playerId: fighter.playerId,
          playerName: fighter.displayName,
          newHp: fighter.hp,
          maxHp: MAX_HP,
          delta: -IDLE_DAMAGE_HP,
          reason: 'Off the floor',
          isCritical: false,
        });
        checkElimination(fighter);
      }
    } else {
      fighter.nextIdleDamageAt = null;
    }
  }

  // ── Auto-end if one fighter remains ─────────────────────────────────
  const alive = activeFighters();
  if (currentRun && alive.length === 1 && Object.keys(currentRun.fighters).length > 1) {
    const winner = alive[0];
    broadcast('battle_royale_winner', {
      playerId: winner.playerId,
      playerName: winner.displayName,
      finalHp: winner.hp,
      survivalTime: Math.round((now - new Date(currentRun.startedAt).getTime()) / 60000),
      totalRevenue: winner.totalRevenue,
    });
    endRun('last_standing');
  }
}

function runPaceCheck() {
  const alive = activeFighters();
  if (alive.length === 0) return;

  const revenues = alive.map(f => f.revenue);
  const med = median(revenues);
  const results = [];

  for (const fighter of alive) {
    let damage = 0;
    if (med > 0 && fighter.revenue < med) {
      damage = Math.round(((med - fighter.revenue) / med) * 25);
      damage = Math.min(25, Math.max(0, damage));
    }

    if (damage > 0) {
      applyHpChange(fighter, -damage, 'Pace check');
      results.push({
        playerId: fighter.playerId,
        playerName: fighter.displayName,
        damage,
        newHp: fighter.hp,
        revenue: fighter.revenue,
      });
    } else {
      results.push({
        playerId: fighter.playerId,
        playerName: fighter.displayName,
        damage: 0,
        newHp: fighter.hp,
        revenue: fighter.revenue,
      });
    }

    // Reset window revenue
    fighter.revenue = 0;
  }

  broadcast('battle_royale_damage_tick', {
    results,
    medianRevenue: med,
  });

  // Check eliminations after pace tick
  for (const fighter of alive) {
    checkElimination(fighter);
  }
}

function checkElimination(fighter) {
  if (!currentRun || fighter.eliminated || fighter.hp > 0) return;

  fighter.eliminated = true;
  fighter.eliminatedAt = new Date().toISOString();
  currentRun.eliminationOrder.push(fighter.playerId);

  const alive = activeFighters();
  const position = Object.keys(currentRun.fighters).length - currentRun.eliminationOrder.length + 1;

  logger.info(`[battle-royale] ${fighter.displayName} eliminated (P${position})`);

  broadcast('battle_royale_elimination', {
    playerId: fighter.playerId,
    playerName: fighter.displayName,
    position,
    finalRevenue: fighter.totalRevenue,
    cause: fighter.events[0]?.reason || 'unknown',
  });

  broadcast('battle_royale_state', getRunState());
}

// ── Public API ────────────────────────────────────────────────────────────────

export function isActive() {
  return !!currentRun;
}

export function startRun(config = {}) {
  if (currentRun) {
    logger.warn('[battle-royale] Force-ending existing run before start');
    endRun('abandoned');
  }

  const id = createBattleRoyaleRun({ config });
  const now = Date.now();

  currentRun = {
    id,
    startedAt: new Date().toISOString(),
    fighters: {},
    eliminationOrder: [],
    firstBloodClaimed: false,
    nextPaceCheckAt: now + PACE_CHECK_INTERVAL_MS,
    config,
  };

  tickTimer = setInterval(tick, 1000);

  broadcast('battle_royale_state', getRunState());
  logger.info(`[battle-royale] Run ${id} started`);

  return { id, startedAt: currentRun.startedAt };
}

export function endRun(outcome = 'ended') {
  if (!currentRun) return;

  clearInterval(tickTimer);
  tickTimer = null;

  const alive = activeFighters();
  let winnerId = null;
  if (alive.length === 1) {
    winnerId = alive[0].playerId;
  } else if (alive.length > 1) {
    // Highest HP wins
    alive.sort((a, b) => b.hp - a.hp);
    winnerId = alive[0].playerId;
  }

  // Award coins
  if (winnerId) {
    try { addCoins(winnerId, 150, 'Battle Royale winner'); } catch {}
  }
  for (const f of activeFighters()) {
    if (f.playerId !== winnerId) {
      try { addCoins(f.playerId, 25, 'Battle Royale survivor'); } catch {}
    }
  }

  // Save to DB
  try {
    finalizeBattleRoyaleRun(currentRun.id, {
      outcome,
      winnerId,
      playerCount: Object.keys(currentRun.fighters).length,
    });

    let pos = 1;
    // Winner first
    if (winnerId) {
      const w = currentRun.fighters[winnerId];
      if (w) saveFighterResult(currentRun.id, w, pos++);
    }
    // Then eliminated in reverse order (last eliminated = 2nd place)
    for (const pid of [...currentRun.eliminationOrder].reverse()) {
      if (pid === winnerId) continue;
      const f = currentRun.fighters[pid];
      if (f) saveFighterResult(currentRun.id, f, pos++);
    }
  } catch (err) {
    logger.error('[battle-royale] DB finalize error:', err.message);
  }

  logger.info(`[battle-royale] Run ${currentRun.id} ended: ${outcome}, winner: ${winnerId}`);
  currentRun = null;
}

export function processOrder(orderData) {
  if (!currentRun) return;

  const { toastEmployeeGuid, checkTotal, itemCount, hasDessert, hasVoid, hasComp, tipPct } = orderData;
  if (!toastEmployeeGuid) return;

  // Skip BOH employees
  const emp = getToastEmployee(toastEmployeeGuid);
  if (emp && emp.is_boh) return;

  // Look up or create player
  let player = getPlayerByToastGuid(toastEmployeeGuid);
  if (!player) {
    const name = emp ? `${emp.first_name} ${emp.last_name}` : toastEmployeeGuid.slice(0, 8);
    player = createPlayer({
      toastEmployeeGuid,
      displayName: name,
      vehicleType: 'shopping_cart',
      colorScheme: '#e94560',
    });
  }
  touchPlayer(player.id);

  // Auto-add fighter
  if (!currentRun.fighters[player.id]) {
    currentRun.fighters[player.id] = {
      playerId: player.id,
      displayName: player.display_name || player.alias || player.real_name,
      hp: MAX_HP,
      maxHp: MAX_HP,
      revenue: 0,
      totalRevenue: 0,
      eliminated: false,
      eliminatedAt: null,
      lastOrderAt: Date.now(),
      nextIdleDamageAt: null,
      voids: 0,
      comps: 0,
      bigChecks: 0,
      desserts: 0,
      events: [],
    };
    broadcast('battle_royale_state', getRunState());
  }

  const fighter = currentRun.fighters[player.id];
  if (fighter.eliminated) return;

  fighter.lastOrderAt = Date.now();
  fighter.nextIdleDamageAt = null;

  const hpChanges = [];

  // ── Damage ────────────────────────────────────────────────────────
  if (hasVoid) {
    fighter.voids++;
    applyHpChange(fighter, -DAMAGE.void, 'Void backfire!');
    hpChanges.push({ delta: -DAMAGE.void, reason: 'Void backfire!' });
  }

  if (hasComp) {
    fighter.comps++;
    applyHpChange(fighter, -DAMAGE.comp, 'Comp penalty');
    hpChanges.push({ delta: -DAMAGE.comp, reason: 'Comp penalty' });
  }

  // ── Healing ───────────────────────────────────────────────────────
  // First blood
  if (!currentRun.firstBloodClaimed) {
    currentRun.firstBloodClaimed = true;
    applyHpChange(fighter, HEAL.firstBlood, 'First blood!');
    hpChanges.push({ delta: HEAL.firstBlood, reason: 'First blood!' });
  }

  // Big check ($100+) — Toast returns dollar amounts
  if (checkTotal >= 100) {
    fighter.bigChecks++;
    applyHpChange(fighter, HEAL.bigCheck, 'Big ticket!');
    hpChanges.push({ delta: HEAL.bigCheck, reason: 'Big ticket!' });
  }

  // Dessert upsell
  if (hasDessert) {
    fighter.desserts++;
    applyHpChange(fighter, HEAL.dessert, 'Dessert upsell!');
    hpChanges.push({ delta: HEAL.dessert, reason: 'Dessert upsell!' });
  }

  // Good tip (>20%)
  if (tipPct && tipPct > 0.20) {
    applyHpChange(fighter, HEAL.goodTip, 'Great service!');
    hpChanges.push({ delta: HEAL.goodTip, reason: 'Great service!' });
  }

  // Combo (3+ items)
  if (itemCount >= 3) {
    applyHpChange(fighter, HEAL.combo, 'Combo!');
    hpChanges.push({ delta: HEAL.combo, reason: 'Combo!' });
  }

  // Update revenue
  fighter.revenue += checkTotal;
  fighter.totalRevenue += checkTotal;

  // Net delta for the broadcast
  const netDelta = hpChanges.reduce((sum, c) => sum + c.delta, 0);
  const isCritical = hpChanges.some(c => c.delta < -10);

  broadcast('battle_royale_hp_change', {
    playerId: fighter.playerId,
    playerName: fighter.displayName,
    newHp: fighter.hp,
    maxHp: MAX_HP,
    delta: netDelta,
    reason: hpChanges.map(c => c.reason).join(' / '),
    isCritical,
  });

  broadcast('battle_royale_state', getRunState());

  checkElimination(fighter);
}

export function getRunState() {
  if (!currentRun) {
    return { active: false };
  }

  const alive = activeFighters();
  const allFighters = Object.values(currentRun.fighters);

  // Compute group median for pace indicator
  const revenues = alive.map(f => f.revenue);
  const med = median(revenues);

  return {
    active: true,
    runId: currentRun.id,
    startedAt: currentRun.startedAt,
    fightersRemaining: alive.length,
    totalFighters: allFighters.length,
    nextPaceCheckAt: currentRun.nextPaceCheckAt,
    medianRevenue: med,
    fighters: Object.fromEntries(
      allFighters.map(f => [f.playerId, {
        playerId: f.playerId,
        displayName: f.displayName,
        hp: f.hp,
        maxHp: f.maxHp,
        eliminated: f.eliminated,
        eliminatedAt: f.eliminatedAt,
        totalRevenue: f.totalRevenue,
        revenue: f.revenue,
        voids: f.voids,
        comps: f.comps,
        bigChecks: f.bigChecks,
        desserts: f.desserts,
        abovePace: f.revenue >= med,
        events: f.events.slice(0, 5),
      }])
    ),
    eliminationOrder: currentRun.eliminationOrder,
  };
}

export function triggerPaceCheck() {
  if (!currentRun) return { error: 'No active run' };
  runPaceCheck();
  // Reset the next scheduled pace check
  currentRun.nextPaceCheckAt = Date.now() + PACE_CHECK_INTERVAL_MS;
  return { ok: true };
}

export function getRunHistory(limit = 20) {
  return getBattleRoyaleHistory(limit);
}
