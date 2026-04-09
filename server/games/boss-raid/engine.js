// Boss Raid — main game engine.
// Manages the in-memory run state, processes Toast orders as combat actions,
// drives the state machine, and broadcasts SSE events.

import { broadcast, broadcastToTVs } from '../../sse.js';
import { getPlayerByToastGuid, createPlayer, touchPlayer, addCoins, getDb } from '../../db.js';
import { getClass } from './classes.js';
import { MOBS, WEAKNESS_MULTIPLIER, STRENGTH_REDUCTION } from './encounters.js';
import { QUESTS, getRandomQuest } from './quests.js';
import * as narrator from './narrator.js';
import { recordSale, paceRatio, resetWindow } from './pace.js';
import logger from '../../logger.js';

// ── In-memory run state ──────────────────────────────────────────────────

let currentRun = null;
let tickTimer = null;

// ── DB helpers ────────────────────────────────────────────────────────────

function db() {
  return getDb();
}

function insertRun(questId, config = {}) {
  const result = db().prepare(`
    INSERT INTO boss_raid_runs (quest_id, config) VALUES (?, ?)
  `).run(questId, JSON.stringify(config));
  return result.lastInsertRowid;
}

function finalizeRun(runId, outcome, finalArea, totalDamage, totalSales) {
  db().prepare(`
    UPDATE boss_raid_runs
    SET ended_at = datetime('now'), outcome = ?, final_area = ?,
        total_damage = ?, total_sales = ?
    WHERE id = ?
  `).run(outcome, finalArea, totalDamage, totalSales, runId);
}

function upsertHero(runId, playerId, cls) {
  db().prepare(`
    INSERT INTO boss_raid_heroes (run_id, player_id, class, current_hp, max_hp)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(run_id, player_id) DO NOTHING
  `).run(runId, playerId, cls.name, cls.maxHp, cls.maxHp);
}

function saveHeroState(runId, playerId, hero) {
  db().prepare(`
    UPDATE boss_raid_heroes
    SET current_hp = ?, damage_dealt = ?, heals_dealt = ?, downs = ?
    WHERE run_id = ? AND player_id = ?
  `).run(hero.hp, hero.damageDealt, hero.healsDealt, hero.downs, runId, playerId);
}

function insertEncounter(runId, mobType, area, mobMaxHp) {
  const result = db().prepare(`
    INSERT INTO boss_raid_encounters (run_id, mob_type, area, mob_max_hp)
    VALUES (?, ?, ?, ?)
  `).run(runId, mobType, area, mobMaxHp);
  return result.lastInsertRowid;
}

function closeEncounter(encounterId, damageTaken) {
  db().prepare(`
    UPDATE boss_raid_encounters
    SET defeated_at = datetime('now'), damage_taken = ?
    WHERE id = ?
  `).run(damageTaken, encounterId);
}

function logNarration(runId, eventType, message) {
  db().prepare(`
    INSERT INTO boss_raid_narration_log (run_id, event_type, message)
    VALUES (?, ?, ?)
  `).run(runId, eventType, message);
}

// ── Query functions (exported for routes) ────────────────────────────────

export function getRunHistory(limit = 20) {
  return db().prepare(`
    SELECT br.*, COUNT(brh.id) as hero_count
    FROM boss_raid_runs br
    LEFT JOIN boss_raid_heroes brh ON brh.run_id = br.id
    WHERE br.ended_at IS NOT NULL
    GROUP BY br.id
    ORDER BY br.started_at DESC
    LIMIT ?
  `).all(limit);
}

export function getRunHeroes(runId) {
  return db().prepare(`
    SELECT brh.*, p.display_name, p.alias, p.character_config
    FROM boss_raid_heroes brh
    JOIN players p ON p.id = brh.player_id
    WHERE brh.run_id = ?
  `).all(runId);
}

// ── Item classification ───────────────────────────────────────────────────

const KEYWORDS = {
  dessert:      ['cake', 'pie', 'pudding', 'cheesecake', 'brownie', 'ice cream', 'sundae', 'cobbler', 'mousse', 'tiramisu', 'creme brulee', 'sorbet', 'gelato', 'cookie', 'dessert'],
  wine:         ['bottle', 'btl', 'wine', 'cabernet', 'chardonnay', 'merlot', 'pinot', 'rosé', 'prosecco', 'champagne', 'sparkling'],
  appetizer:    ['appetizer', 'starter', 'bruschetta', 'calamari', 'flatbread', 'hummus', 'wings', 'nachos', 'dip'],
  entree:       ['entree', 'steak', 'salmon', 'chicken', 'pasta', 'burger', 'sandwich', 'filet', 'ribeye', 'chop', 'shrimp'],
  cold_drinks:  ['coke', 'diet coke', 'sprite', 'dr pepper', 'lemonade', 'sweet tea', 'unsweet tea', 'root beer', 'water', 'iced tea', 'smoothie'],
  fried_items:  ['fries', 'fried', 'crispy', 'tempura', 'fritter', 'hush puppy', 'onion ring'],
  fresh_produce: ['salad', 'vegetable', 'veggie', 'garden', 'arugula', 'spinach', 'kale', 'beet', 'avocado'],
};

function classifyItem(itemName) {
  const lower = itemName.toLowerCase();
  const categories = [];
  for (const [cat, kws] of Object.entries(KEYWORDS)) {
    if (kws.some(kw => lower.includes(kw))) categories.push(cat);
  }
  return categories;
}

function isWineBottle(item) {
  const lower = item.name.toLowerCase();
  return (lower.includes('bottle') || lower.includes('btl') || lower.includes('wine')) && item.price >= 25;
}

// ── Damage formula ────────────────────────────────────────────────────────

function calculateDamage(orderData, hero, mobWeaknesses, mobStrengths) {
  const { checkTotal, items } = orderData;
  let base = checkTotal;

  // Big check multiplier ($150+)
  if (checkTotal >= 150) base *= 2;

  // Multiple item categories on same check → 1.5× multiplier
  const categories = new Set(items.flatMap(i => classifyItem(i.name)));
  const specialCategories = ['wine', 'dessert', 'entree'].filter(c => categories.has(c));
  if (specialCategories.length >= 2) base *= 1.5;

  // Class bonuses
  if (hero.bonusMap?.entree && categories.has('entree')) base *= hero.bonusMap.entree;
  if (hero.bonusMap?.appetizer && categories.has('appetizer')) base *= hero.bonusMap.appetizer;

  // Wine bottle bonus
  let wineBonus = 0;
  const wineBottles = items.filter(isWineBottle);
  if (wineBottles.length > 0) {
    const wineMultiplier = hero.bonusMap?.wine || 1.0;
    wineBonus = wineBottles.reduce((sum, b) => sum + b.price, 0) * wineMultiplier;
  }

  // Combo: +10 per item over 5
  const totalItems = items.reduce((sum, i) => sum + (i.qty || 1), 0);
  const rawComboBonus = totalItems > 5 ? (totalItems - 5) * 10 : 0;
  const comboBonus = hero.bonusMap?.comboMultiplier
    ? rawComboBonus * hero.bonusMap.comboMultiplier
    : rawComboBonus;

  // Active buff modifier
  const buffCount = (hero.buffs || []).length;
  const total = (base + wineBonus + comboBonus) * (1 + 0.1 * buffCount);

  // Mob weakness / strength modifiers
  const itemCats = [...categories];
  const hasWeakness = mobWeaknesses.some(w => itemCats.includes(w));
  const hasStrength = mobStrengths.some(s => itemCats.includes(s));

  let finalDamage = total;
  if (hasWeakness) finalDamage *= WEAKNESS_MULTIPLIER;
  if (hasStrength) finalDamage *= STRENGTH_REDUCTION;

  return {
    damage: Math.max(0, finalDamage),
    wineBottleCount: wineBottles.length,
    itemCategories: itemCats,
    hasWeakness,
    hasStrength,
  };
}

// ── Hero / party helpers ──────────────────────────────────────────────────

function buildHeroPayload(playerId, hero) {
  return {
    playerId,
    displayName: hero.displayName,
    hp: hero.hp,
    maxHp: hero.maxHp,
    class: hero.class,
    icon: hero.classIcon,
    buffs: hero.buffs,
    debuffs: hero.debuffs,
    damageDealt: hero.damageDealt,
    healsDealt: hero.healsDealt,
    downs: hero.downs,
  };
}

function healParty(amount) {
  if (!currentRun) return;
  let totalHealed = 0;
  for (const hero of Object.values(currentRun.heroes)) {
    const before = hero.hp;
    hero.hp = Math.min(hero.maxHp, hero.hp + amount);
    totalHealed += hero.hp - before;
    hero.healsDealt += hero.hp - before;
  }
  const msg = narrator.onDessertsHealing(amount);
  narrate('heal', msg);
  return totalHealed;
}

function damageHero(playerId, amount) {
  if (!currentRun) return;
  const hero = currentRun.heroes[playerId];
  if (!hero) return;

  hero.hp = Math.max(0, hero.hp - amount);
  if (hero.hp === 0) {
    hero.downs += 1;
    const msg = narrator.onHeroDown(hero);
    narrate('hero_down', msg);
    broadcast('boss_raid_hero_update', buildHeroPayload(playerId, hero));

    // Auto-revive at 25% HP after 60s
    setTimeout(() => {
      if (currentRun && currentRun.heroes[playerId]) {
        const h = currentRun.heroes[playerId];
        h.hp = Math.floor(h.maxHp * 0.25);
        const reviveMsg = narrator.onRevive(h);
        narrate('revive', reviveMsg);
        broadcast('boss_raid_hero_update', buildHeroPayload(playerId, h));
      }
    }, 60_000);
  }
}

function allHeroesDown() {
  if (!currentRun || Object.keys(currentRun.heroes).length === 0) return false;
  return Object.values(currentRun.heroes).every(h => h.hp <= 0);
}

// ── SSE helpers ───────────────────────────────────────────────────────────

function broadcastState() {
  if (!currentRun) return;
  broadcast('boss_raid_state', getRunState());
}

function narrate(eventType, message) {
  if (!currentRun) return;
  const entry = { eventType, message, timestamp: new Date().toISOString() };
  currentRun.narrationQueue.push(entry);
  // Keep only last 50
  if (currentRun.narrationQueue.length > 50) currentRun.narrationQueue.shift();
  logNarration(currentRun.id, eventType, message);
  broadcast('boss_raid_narration', entry);
}

// ── Encounter management ──────────────────────────────────────────────────

function spawnMob(mobId) {
  if (!currentRun) return;
  const mobDef = MOBS[mobId];
  if (!mobDef) return;

  // Scale HP by hero count
  const heroCount = Object.keys(currentRun.heroes).length;
  const scaledHp = Math.floor(mobDef.hp * (1 + 0.3 * Math.max(0, heroCount - 1)));
  const encounterId = insertEncounter(currentRun.id, mobId, currentRun.currentArea, scaledHp);

  currentRun.currentEncounter = {
    encounterId,
    id: mobId,
    name: mobDef.name,
    hp: scaledHp,
    maxHp: scaledHp,
    weaknesses: mobDef.weaknesses,
    strengths: mobDef.strengths,
    damageTaken: 0,
    isBoss: false,
  };

  const msg = narrator.onEncounterStart(mobDef);
  narrate('encounter_start', msg);
  broadcast('boss_raid_encounter', {
    mob: { id: mobId, name: mobDef.name, hp: scaledHp, maxHp: scaledHp, weaknesses: mobDef.weaknesses },
    area: currentRun.currentArea,
  });
}

function spawnBoss(bossData) {
  if (!currentRun) return;
  const heroCount = Object.keys(currentRun.heroes).length;
  const scaledHp = Math.floor(bossData.hp * (1 + 0.2 * Math.max(0, heroCount - 1)));
  const encounterId = insertEncounter(currentRun.id, bossData.id, currentRun.currentArea, scaledHp);

  currentRun.currentEncounter = {
    encounterId,
    id: bossData.id,
    name: bossData.name,
    hp: scaledHp,
    maxHp: scaledHp,
    weaknesses: bossData.weaknesses,
    strengths: bossData.strengths || [],
    damageTaken: 0,
    isBoss: true,
    phases: bossData.phases || [],
    phasesSeen: [],
    defeatText: bossData.defeat,
  };

  const msg = narrator.onBossIntro(bossData);
  narrate('boss_intro', msg);
  broadcastToTVs('boss_raid_encounter', {
    mob: {
      id: bossData.id,
      name: bossData.name,
      hp: scaledHp,
      maxHp: scaledHp,
      weaknesses: bossData.weaknesses,
      isBoss: true,
    },
    area: currentRun.currentArea,
  });
}

// ── Area state machine ────────────────────────────────────────────────────

function advanceToArea(areaIndex) {
  if (!currentRun) return;
  const quest = currentRun.quest;
  const areas = quest.areas;
  if (areaIndex >= areas.length) return;

  const area = areas[areaIndex];
  const oldAreaId = currentRun.currentArea;

  currentRun.currentAreaIndex = areaIndex;
  currentRun.currentArea = area.id;
  currentRun.currentEncounter = null;
  currentRun.areaEnteredAt = Date.now();
  currentRun.state = area.id;

  const msg = narrator.onAreaChange({ id: oldAreaId }, area);
  narrate('area_change', msg);

  broadcast('boss_raid_area_change', {
    areaId: area.id,
    areaName: area.name,
    flavor: area.flavor || area.cinematic || '',
  });

  if (area.cinematic) {
    broadcastToTVs('boss_raid_cinematic', { text: area.cinematic, areaId: area.id });
  }

  if (area.isBossRoom && area.bossId) {
    const miniboss = quest.miniBosses?.find(b => b.id === area.bossId);
    const finalBoss = quest.finalBoss?.id === area.bossId ? quest.finalBoss : null;
    const bossData = miniboss || finalBoss;
    if (bossData) {
      setTimeout(() => {
        if (currentRun && currentRun.state === area.id) {
          spawnBoss(bossData);
          broadcastState();
        }
      }, 3000);
    }
  } else if (area.mobPool?.length > 0) {
    setTimeout(() => {
      if (currentRun && currentRun.state === area.id && !currentRun.currentEncounter) {
        const mobId = area.mobPool[Math.floor(Math.random() * area.mobPool.length)];
        spawnMob(mobId);
        broadcastState();
      }
    }, 2000);
  }

  broadcastState();
}

function checkAreaAdvancement() {
  if (!currentRun) return;
  // Don't advance past final boss room
  if (currentRun.state === 'ended') return;

  const areas = currentRun.quest.areas;
  const nextIndex = currentRun.currentAreaIndex + 1;
  if (nextIndex >= areas.length) return;

  const nextArea = areas[nextIndex];
  if (currentRun.partyDamage >= nextArea.minSalesThreshold) {
    if (currentRun.currentEncounter && currentRun.currentEncounter.hp > 0) return;
    advanceToArea(nextIndex);
  }
}

// ── Run lifecycle ─────────────────────────────────────────────────────────

export function startRun(questId = null, config = {}) {
  if (currentRun) {
    logger.warn('[boss-raid] startRun called while run active — forcing end');
    endRun('abandoned');
  }

  const quest = (questId && QUESTS[questId]) ? QUESTS[questId] : getRandomQuest();
  const runId = insertRun(quest.id, config);
  resetWindow();

  currentRun = {
    id: runId,
    questId: quest.id,
    quest,
    startedAt: new Date().toISOString(),
    state: 'tavern',
    currentArea: 'tavern',
    currentAreaIndex: 0,
    currentEncounter: null,
    heroes: {},
    partyDamage: 0,
    partySales: 0,
    narrationQueue: [],
    lastTickAt: Date.now(),
    areaEnteredAt: Date.now(),
    config,
  };

  tickTimer = setInterval(tick, 1000);

  logger.info(`[boss-raid] Run started: ${quest.name} (id=${runId})`);
  narrate('intro', quest.intro);

  // Move to overland after 10s (tavern is staging only)
  setTimeout(() => {
    if (currentRun && currentRun.state === 'tavern') {
      advanceToArea(1);
    }
  }, 10_000);

  broadcast('boss_raid_state', getRunState());
  return { runId, questId: quest.id, questName: quest.name };
}

export function endRun(outcome = 'ended') {
  if (!currentRun) return;

  clearInterval(tickTimer);
  tickTimer = null;

  finalizeRun(
    currentRun.id,
    outcome,
    currentRun.currentArea,
    currentRun.partyDamage,
    currentRun.partySales,
  );

  for (const [playerId, hero] of Object.entries(currentRun.heroes)) {
    saveHeroState(currentRun.id, Number(playerId), hero);
  }

  // Award coins
  const coinAmount = outcome === 'victory' ? 100 : 25;
  const coinReason = outcome === 'victory' ? 'Boss Raid Victory!' : 'Boss Raid — survived the attempt';
  for (const playerId of Object.keys(currentRun.heroes)) {
    addCoins(Number(playerId), coinAmount, coinReason);
  }

  const quest = currentRun.quest;
  const message = outcome === 'victory'
    ? narrator.onVictory(quest)
    : narrator.onDefeat(quest);

  const eventType = outcome === 'victory' ? 'boss_raid_victory' : 'boss_raid_defeat';
  broadcast(eventType, { outcome, message, runId: currentRun.id });
  logNarration(currentRun.id, outcome, message);

  logger.info(`[boss-raid] Run ended: outcome=${outcome} area=${currentRun.currentArea} damage=${currentRun.partyDamage.toFixed(0)}`);

  currentRun = null;
  resetWindow();
}

export function addHero(playerId, bohRole = 'none') {
  if (!currentRun) return null;
  if (currentRun.heroes[playerId]) return currentRun.heroes[playerId];

  const cls = getClass(bohRole);
  upsertHero(currentRun.id, playerId, cls);

  currentRun.heroes[playerId] = {
    playerId,
    displayName: null, // filled on first order
    class: cls.name,
    classIcon: cls.icon,
    hp: cls.maxHp,
    maxHp: cls.maxHp,
    buffs: [],
    debuffs: [],
    damageDealt: 0,
    healsDealt: 0,
    downs: 0,
    bonusMap: cls.bonuses,
  };

  broadcast('boss_raid_hero_update', buildHeroPayload(playerId, currentRun.heroes[playerId]));
  return currentRun.heroes[playerId];
}

// ── Order processing ──────────────────────────────────────────────────────

export function processOrder(orderData) {
  if (!currentRun) return null;

  const { toastEmployeeGuid, checkTotal, items, hasVoid, hasComp, hasDessert } = orderData;

  // Get or auto-create player
  let player = getPlayerByToastGuid(toastEmployeeGuid);
  if (!player) {
    const count = Math.floor(Math.random() * 999);
    player = createPlayer({
      toastEmployeeGuid,
      displayName: `Hero #${count}`,
      vehicleType: 'shopping_cart',
      colorScheme: `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0')}`,
    });
  } else {
    touchPlayer(player.id);
  }

  // Ensure hero exists in this run
  if (!currentRun.heroes[player.id]) {
    const charConfig = player.character_config ? JSON.parse(player.character_config) : {};
    const bohRole = player.boh_partner_role || charConfig.bohRole || 'none';
    addHero(player.id, bohRole);
  }

  const hero = currentRun.heroes[player.id];
  if (!hero.displayName) {
    hero.displayName = player.alias || player.display_name;
  }

  // Track pace
  recordSale(checkTotal);
  currentRun.partySales += checkTotal;

  const narrations = [];

  // ── Void backfire (unless voidImmune) ────────────────────────────────
  if (hasVoid && !hero.bonusMap?.voidImmune) {
    damageHero(player.id, 10);
    narrations.push({ type: 'void_backfire', message: narrator.onVoidBackfire(hero) });
    broadcast('boss_raid_hero_update', buildHeroPayload(player.id, hero));
  }

  // ── No active encounter → count toward area threshold only ───────────
  if (!currentRun.currentEncounter || currentRun.currentEncounter.hp <= 0) {
    currentRun.partyDamage += checkTotal;
    checkAreaAdvancement();
    for (const n of narrations) narrate(n.type, n.message);
    broadcastState();
    return { player, narrations };
  }

  const enc = currentRun.currentEncounter;

  // ── Comp heals enemy ──────────────────────────────────────────────────
  if (hasComp) {
    const enemyHeal = 20;
    enc.hp = Math.min(enc.maxHp, enc.hp + enemyHeal);
    narrations.push({ type: 'comp_heal', message: narrator.onCompEnemyHeal(enc, enemyHeal) });
    for (const n of narrations) narrate(n.type, n.message);
    broadcast('boss_raid_damage', { enemyId: enc.id, enemyHp: enc.hp, enemyMaxHp: enc.maxHp });
    broadcastState();
    return { player, narrations };
  }

  // ── Calculate and apply damage ────────────────────────────────────────
  const { damage, wineBottleCount, itemCategories, hasWeakness, hasStrength } = calculateDamage(
    orderData, hero, enc.weaknesses, enc.strengths
  );

  enc.hp = Math.max(0, enc.hp - damage);
  enc.damageTaken += damage;
  hero.damageDealt += damage;
  currentRun.partyDamage += damage;

  narrations.push({ type: 'damage', message: narrator.onHeroDamage(hero, enc, damage) });

  if (hasWeakness) {
    narrations.push({ type: 'weakness', message: narrator.onWeakness(hero, enc, WEAKNESS_MULTIPLIER) });
  }

  if (wineBottleCount > 0 && hero.bonusMap?.wine) {
    narrations.push({ type: 'wine_hit', message: narrator.onWineHit(hero, damage) });
  }

  broadcast('boss_raid_damage', {
    playerId: player.id,
    playerName: hero.displayName,
    amount: Math.round(damage),
    enemyId: enc.id,
    enemyHp: enc.hp,
    enemyMaxHp: enc.maxHp,
    hasWeakness,
  });

  // ── Dessert healing ───────────────────────────────────────────────────
  if (hasDessert) {
    const healAmount = hero.bonusMap?.dessertHeal ? 15 * hero.bonusMap.dessertHeal : 15;
    healParty(healAmount);
  }

  // ── Boss phase transitions ────────────────────────────────────────────
  if (enc.isBoss && enc.phases?.length > 0) {
    const hpRatio = enc.hp / enc.maxHp;
    for (const phase of enc.phases) {
      if (hpRatio <= phase.hpThreshold && !enc.phasesSeen.includes(phase.hpThreshold)) {
        enc.phasesSeen.push(phase.hpThreshold);
        narrations.push({ type: 'boss_phase', message: narrator.onBossPhase(phase.message) });
        broadcastToTVs('boss_raid_boss_phase', { message: phase.message, hpRatio });
      }
    }
  }

  // ── Encounter defeated ────────────────────────────────────────────────
  if (enc.hp <= 0) {
    closeEncounter(enc.encounterId, enc.damageTaken);

    const isFinalBoss = currentRun.quest.finalBoss?.id === enc.id;
    if (isFinalBoss) {
      for (const n of narrations) narrate(n.type, n.message);
      endRun('victory');
      return { player, narrations };
    }

    const defeatMsg = enc.isBoss
      ? narrator.onBossDefeated(enc)
      : narrator.onMobDefeated(enc);
    narrations.push({ type: 'mob_defeated', message: defeatMsg });

    currentRun.currentEncounter = null;

    // Possibly spawn next mob or advance area
    const areaEl = currentRun.quest.areas[currentRun.currentAreaIndex];
    const remainingMobs = areaEl?.mobPool?.filter(id => id !== enc.id) || [];
    if (remainingMobs.length > 0 && Math.random() > 0.4) {
      setTimeout(() => {
        if (currentRun) {
          spawnMob(remainingMobs[Math.floor(Math.random() * remainingMobs.length)]);
          broadcastState();
        }
      }, 3000);
    } else {
      checkAreaAdvancement();
    }
  }

  // Update hero state in broadcast
  broadcast('boss_raid_hero_update', buildHeroPayload(player.id, hero));

  for (const n of narrations) narrate(n.type, n.message);
  broadcastState();

  if (allHeroesDown()) {
    setTimeout(() => endRun('defeat'), 2000);
  }

  return { player, narrations };
}

// ── Tick (1/sec) ──────────────────────────────────────────────────────────

let idleTickCount = 0;

function tick() {
  if (!currentRun) return;
  currentRun.lastTickAt = Date.now();
  idleTickCount++;

  // Ambient narration ~every 5 minutes of inactivity
  if (idleTickCount >= 300 && !currentRun.currentEncounter) {
    idleTickCount = 0;
    narrate('idle', narrator.onIdle());
  }

  // Pace broadcast every 5 minutes
  if (idleTickCount % 300 === 0) {
    const ratio = paceRatio();
    broadcast('boss_raid_pace', {
      ratio: Math.round(ratio * 100) / 100,
      status: ratio >= 1.1 ? 'ahead' : ratio <= 0.7 ? 'behind' : 'on_track',
    });
  }

  // Auto-spawn in combat areas with no encounter (after 15s grace period)
  const areaEl = currentRun.quest.areas[currentRun.currentAreaIndex];
  const timeSinceEntry = Date.now() - currentRun.areaEnteredAt;
  if (
    areaEl &&
    !areaEl.isBossRoom &&
    areaEl.mobPool?.length > 0 &&
    !currentRun.currentEncounter &&
    timeSinceEntry > 15_000
  ) {
    const mobId = areaEl.mobPool[Math.floor(Math.random() * areaEl.mobPool.length)];
    spawnMob(mobId);
    broadcastState();
    idleTickCount = 0;
  }
}

// ── State snapshot ────────────────────────────────────────────────────────

export function getRunState() {
  if (!currentRun) return { active: false };

  return {
    active: true,
    runId: currentRun.id,
    questId: currentRun.questId,
    questName: currentRun.quest.name,
    state: currentRun.state,
    currentArea: currentRun.currentArea,
    currentAreaIndex: currentRun.currentAreaIndex,
    areaName: currentRun.quest.areas[currentRun.currentAreaIndex]?.name,
    encounter: currentRun.currentEncounter ? {
      id: currentRun.currentEncounter.id,
      name: currentRun.currentEncounter.name,
      hp: currentRun.currentEncounter.hp,
      maxHp: currentRun.currentEncounter.maxHp,
      isBoss: currentRun.currentEncounter.isBoss || false,
    } : null,
    heroes: Object.fromEntries(
      Object.entries(currentRun.heroes).map(([id, h]) => [id, buildHeroPayload(Number(id), h)])
    ),
    partyDamage: Math.round(currentRun.partyDamage),
    partySales: Math.round(currentRun.partySales),
    startedAt: currentRun.startedAt,
    narrationQueue: currentRun.narrationQueue.slice(-10),
  };
}

export function isActive() {
  return !!currentRun;
}
