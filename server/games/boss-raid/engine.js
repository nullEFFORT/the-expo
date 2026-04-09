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

// ── Party banter + enemy taunts ───────────────────────────────────────────

const BANTER_LINES = [
  // Restaurant shade
  "This dungeon smells like Table 14 on a Friday.",
  "I swear to god if we see another goblin asking for oat milk...",
  "Last time I was this stressed I voided a $300 check. Don't bring it up.",
  "The walls are closing in. Or that's just my anxiety. One of the two.",
  "Anyone else get a two-top that sat for 4 hours or just me?",
  "This feels exactly like a table that splits 8 ways and leaves $4.",
  "I will literally die in here before I comp another entrée.",
  "The birthday song is playing in my head and I don't know why.",
  "That goblin reminded me of the guy who always wants extra ranch.",
  "I once took a $500 check and got a $6 tip. This dungeon has nothing on that.",
  "Every time we advance I think about the void that got me written up.",
  "That trap felt like when a table orders everything and then wants separate checks.",
  "I need a modifier ticket for my emotional state right now.",
  "Anyone else feel like management is watching us from beyond this door?",
  "I've served campers for 4 hours. These monsters don't scare me.",
  "Low-key these goblins tip better than some of our regulars.",
  "I once had a table 'just want water' for 45 minutes. I know suffering.",
  "This is what happens when you don't double-check your sidework.",
  "Why is every corridor 86'd on atmosphere?",
  "The special tonight is: survive. Just survive.",
  // Kitchen meanness
  "Line just fired the wrong table's food again. I can feel it.",
  "Expo's going to 86 the healing potions right when we need them.",
  "Every time we take damage it feels like the dishwasher went home early.",
  "If the kitchen had a KDS, half these monsters would be dead already.",
  "This is fine. Everything's fine. The kitchen's fine.",
  "We need to communicate better. I've been saying this for months.",
  // D&D-isms
  "I rolled a nat 1 on my last guest interaction. Twice.",
  "If this was Dark Souls we'd have rage-quit 20 minutes ago.",
  "My character sheet says I have 'Allergy to Nonsense' as a flaw.",
  "Ten gold says the boss has a gluten allergy.",
  "I didn't roll high enough Charisma for this hallway.",
  "This dungeon has a no-substitutions policy and I respect it.",
  "My passive perception is through the roof and I still didn't see that coming.",
  "Pretty sure I have a curse on me from a bad Yelp response.",
  // Crude / frustrated
  "I am 100% tip-pooling whatever loot we find.",
  "If I die in here I'm calling out tomorrow.",
  "Why are we even here tonight? We were already at capacity.",
  "I need a manager. Can we get a manager? This boss needs a manager.",
  "My feet hurt. I've been in this dungeon for three hours.",
  "I'm probably fired. I might already be fired. It's fine.",
  "Do you think we can 86 the whole dungeon? Like, just 86 it?",
  "I've seen worse Saturday nights and I'll see worse ones again.",
  "At least we don't have to do running side work after this.",
  "Is now a good time to mention I never got my pre-shift drink?",
  "I once served a table that clapped when the food came out. This is not that.",
  "I've been at 5% health before. Different context but same energy.",
  // Party dynamics
  "Did you try suggesting the bottle? Always suggest the bottle.",
  "Next time they ask for a recommendation, just say 'the special.' Always the special.",
  "If we survive this I'm putting it on my resume.",
  "I'm calling it — whoever dies first buys drinks after close.",
  "Getting hit that hard reminds me of peak-hour on a holiday weekend.",
  "HP's looking thin. Maybe we should have eaten family meal.",
  "That was a power move. I would have panicked.",
  "Someone needs to upsell harder. I'm not pointing fingers but I'm pointing fingers.",
  "We need a team huddle. Not now obviously. But soon.",
];

const ENEMY_TAUNTS = [
  "I've been waiting 10 years for someone to come clean me.",
  "Your tips won't save you here.",
  "I've seen better parties at a Tuesday two-for-one.",
  "You call that an attack? I've had stronger complaints on Yelp.",
  "Table for the afterlife. Party of you.",
  "I'm not done with you. Much like a camper in the booth by the window.",
  "Your damage output is worse than a void on a $200 check.",
  "Come back when you have a reservation.",
  "My special today is your defeat.",
  "I've been standing here since the lunch rush. You're next.",
  "You can't comp your way out of this one.",
  "I eat adventurers like you for the prix fixe.",
  "Split the check? There's nothing left to split.",
  "No substitutions. No modifications. No mercy.",
  "The kitchen said they can't rush your resurrection.",
  "I don't care about your allergy. I never did.",
  "I have no empathy and I do not feel pain. How's your shift going?",
  "You should have called in sick today.",
  "I've outlasted three full server rotations. You're nothing.",
  "This is my section. My dungeon. My rules.",
  "Your manager can't help you now.",
  "I've been 86'd before. I came back stronger.",
  "Not enough upsell. Not enough damage. Pathetic.",
  "I see you brought dessert. You'll need it.",
  "Last party that came through is still waiting on their drinks.",
  "You're in the weeds and the weeds are me.",
  "Two-top. Both want the check split six ways. That's you.",
  "I'm going to need to see some ID before I let you die here.",
  "Is this your first dungeon? It shows.",
  "I've absorbed more damage from a birthday song than from your party.",
];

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

  const totalAreas = quest.areas.length;
  const progressPercent = totalAreas > 1
    ? Math.round((areaIndex / (totalAreas - 1)) * 100)
    : 0;

  broadcast('boss_raid_area_change', {
    areaId: area.id,
    areaName: area.name,
    flavor: area.flavor || area.cinematic || '',
    progressPercent,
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
    nextMobAttackAt: Date.now() + 5000,
    lastBanterAt: 0,
    lastEnemyTauntAt: 0,
    slowPaceSince: null,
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

  const playerRow = db().prepare('SELECT alias, real_name, display_name FROM players WHERE id = ?').get(playerId);

  currentRun.heroes[playerId] = {
    playerId,
    displayName: playerRow?.alias || playerRow?.real_name || playerRow?.display_name || `Hero ${playerId}`,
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
    // Apply Cursed debuff (20s) — stacks are replaced, not added
    hero.debuffs = hero.debuffs.filter(d => d.id !== 'cursed');
    hero.debuffs.push({ id: 'cursed', name: 'Cursed', emoji: '💀', expiresAt: Date.now() + 20000 });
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

  // ── Dessert healing, buffs, and revival ──────────────────────────────
  if (hasDessert) {
    const healAmount = hero.bonusMap?.dessertHeal ? 15 * hero.bonusMap.dessertHeal : 15;
    healParty(healAmount);

    // Dessert Rush buff on the selling hero (30s) — refresh if already active
    hero.buffs = hero.buffs.filter(b => b.id !== 'dessert_rush');
    hero.buffs.push({ id: 'dessert_rush', name: 'Dessert Rush', emoji: '🍰', expiresAt: Date.now() + 30000 });
    broadcast('boss_raid_hero_update', buildHeroPayload(player.id, hero));

    // Revive a random downed hero
    const downedEntries = Object.entries(currentRun.heroes).filter(([, h]) => h.hp === 0);
    if (downedEntries.length > 0) {
      const [revivedId, revivedHero] = downedEntries[Math.floor(Math.random() * downedEntries.length)];
      revivedHero.hp = Math.floor(revivedHero.maxHp * 0.25);
      const reviveMsg = narrator.onRevive(revivedHero);
      narrations.push({ type: 'revive', message: reviveMsg });
      broadcast('boss_raid_hero_revive', { playerId: Number(revivedId), hp: revivedHero.hp, maxHp: revivedHero.maxHp });
      broadcast('boss_raid_hero_update', buildHeroPayload(Number(revivedId), revivedHero));
    }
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

  // ── Expire buffs/debuffs ─────────────────────────────────────────────
  const nowTick = Date.now();
  for (const hero of Object.values(currentRun.heroes)) {
    const prevBuffs = hero.buffs.length;
    const prevDebuffs = hero.debuffs.length;
    hero.buffs = hero.buffs.filter(b => !b.expiresAt || b.expiresAt > nowTick);
    hero.debuffs = hero.debuffs.filter(d => !d.expiresAt || d.expiresAt > nowTick);
    if (hero.buffs.length !== prevBuffs || hero.debuffs.length !== prevDebuffs) {
      broadcast('boss_raid_hero_update', buildHeroPayload(hero.playerId, hero));
    }
  }

  // ── Party banter ─────────────────────────────────────────────────────
  const inCombat = !!(currentRun.currentEncounter && currentRun.currentEncounter.hp > 0);
  const banterCooldown = inCombat ? 8000 : 15000;
  if (nowTick - currentRun.lastBanterAt >= banterCooldown && Math.random() < 0.4) {
    const aliveHeroes = Object.values(currentRun.heroes).filter(h => h.hp > 0);
    if (aliveHeroes.length > 0) {
      const speaker = aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)];
      const line = narrator.onPartyBanter();
      const entry = { eventType: 'partyBanter', speakerId: speaker.playerId, message: line, timestamp: new Date().toISOString() };
      currentRun.narrationQueue.push(entry);
      if (currentRun.narrationQueue.length > 50) currentRun.narrationQueue.shift();
      logNarration(currentRun.id, 'partyBanter', line);
      broadcast('boss_raid_narration', entry);
      currentRun.lastBanterAt = nowTick;
    }
  }

  // ── Enemy taunts (during combat only) ────────────────────────────────
  if (inCombat && nowTick - currentRun.lastEnemyTauntAt >= 12000 && Math.random() < 0.3) {
    const entry = { eventType: 'mobTaunt', message: narrator.onEnemyTaunt(), timestamp: new Date().toISOString() };
    currentRun.narrationQueue.push(entry);
    if (currentRun.narrationQueue.length > 50) currentRun.narrationQueue.shift();
    logNarration(currentRun.id, 'mobTaunt', entry.message);
    broadcast('boss_raid_narration', entry);
    currentRun.lastEnemyTauntAt = nowTick;
  }

  // ── Slow pace: chip damage + hole drop ──────────────────────────────
  const ratio = paceRatio();
  if (ratio < 0.4) {
    if (!currentRun.slowPaceSince) currentRun.slowPaceSince = nowTick;

    // Chip damage: 1-3 HP per tick to a random alive hero
    const chipTargets = Object.entries(currentRun.heroes).filter(([, h]) => h.hp > 0);
    if (chipTargets.length > 0) {
      const [chipId, chipHero] = chipTargets[Math.floor(Math.random() * chipTargets.length)];
      const chipDmg = 1 + Math.floor(Math.random() * 3);
      damageHero(Number(chipId), chipDmg);
      if (chipHero.hp > 0) {
        broadcast('boss_raid_hero_update', buildHeroPayload(Number(chipId), chipHero));
      }
    }

    // Hole drop after 5 sustained minutes of pace < 0.4
    if (nowTick - currentRun.slowPaceSince > 5 * 60 * 1000) {
      const fallTargets = Object.entries(currentRun.heroes).filter(([, h]) => h.hp > 0);
      if (fallTargets.length > 0) {
        const [fallId, fallHero] = fallTargets[Math.floor(Math.random() * fallTargets.length)];
        fallHero.hp = 0;
        fallHero.downs = (fallHero.downs || 0) + 1;
        const fallMsg = narrator.onHeroFell(fallHero);
        narrate('hero_fell', fallMsg);
        broadcast('boss_raid_hero_fell', { playerId: Number(fallId), heroName: fallHero.displayName, cause: 'slow_pace_hole' });
        broadcast('boss_raid_hero_update', buildHeroPayload(Number(fallId), fallHero));
        currentRun.slowPaceSince = nowTick; // Reset — won't fire again for 5 min
        if (allHeroesDown()) {
          setTimeout(() => endRun('defeat'), 2000);
        }
      }
    }
  } else if (ratio >= 0.8) {
    // Recovery — reset the slow pace timer
    currentRun.slowPaceSince = null;
  }

  // ── Enemy attacks party ───────────────────────────────────────────────
  if (currentRun.currentEncounter && currentRun.currentEncounter.hp > 0) {
    const now = Date.now();
    if (now >= (currentRun.nextMobAttackAt || 0)) {
      // Schedule next attack: 3-5s from now (bosses attack faster: 2-3s)
      const minDelay = currentRun.currentEncounter.isBoss ? 2000 : 3000;
      const maxDelay = currentRun.currentEncounter.isBoss ? 3000 : 5000;
      currentRun.nextMobAttackAt = now + minDelay + Math.random() * (maxDelay - minDelay);

      const aliveEntries = Object.entries(currentRun.heroes).filter(([, h]) => h.hp > 0);
      if (aliveEntries.length > 0) {
        const [targetId, targetHero] = aliveEntries[Math.floor(Math.random() * aliveEntries.length)];
        const enc = currentRun.currentEncounter;
        // Attack power: ~5% of mob max HP (bosses deal 2×)
        const power = Math.max(5, Math.floor(enc.maxHp / 20));
        const damage = enc.isBoss ? power * 2 : power;

        damageHero(Number(targetId), damage);
        broadcast('boss_raid_mob_attack', {
          targetPlayerId: Number(targetId),
          damage,
          mobId: enc.id,
          isBoss: enc.isBoss || false,
        });

        if (allHeroesDown()) {
          setTimeout(() => endRun('defeat'), 2000);
        }
      }
    }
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
    progressPercent: currentRun.quest.areas.length > 1
      ? Math.round((currentRun.currentAreaIndex / (currentRun.quest.areas.length - 1)) * 100)
      : 0,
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
