import {
  getActiveRace, getRaceEntry, joinRace, updateRaceEntry,
  recalculatePositions, insertOrder, getPlayerByToastGuid,
  createPlayer, touchPlayer, addCoins, getPlayerDessertOrderCount,
} from './db.js';
import { broadcast, broadcastToTVs, sendToPlayer } from './sse.js';
import config from './config.js';
import logger from './logger.js';

// ── Trash Talk Messages ──────────────────────────────────────────────

export const TRASH_TALK_MESSAGES = [
  // Taking the lead
  "Heard, chef. Heard I'm in first.",
  "86 your dignity.",
  "That's a lot of water and split checks back there.",
  "My section is PRINTING money right now.",
  "Y'all need to pick up the pace. This is embarrassing.",

  // Falling behind
  "Table 12 looks needy, better go check.",
  "Is your section even open?",
  "I've seen better hustle from the dish pit.",
  "You selling food or just vibes tonight?",
  "Even the hostess is outselling you.",

  // Direct attacks
  "My 2-top just outspent your 8-top.",
  "You're camping harder than your tables.",
  "Someone tell this person it's not a spectator sport.",
  "That void really hurt, huh?",
  "Nice comp. Real smooth.",

  // Ricky Bobby specials
  "If you ain't first, you're last.",
  "I'm going full Ricky Bobby on this shift.",
  "Shake and bake, baby!",
  "Slingshot: engaged.",
  "I didn't hear no bell!",
  "I wanna go fast!",

  // General chaos
  "Hope you like eating my dust.",
  "Dessert boost activated. Later, loser.",
  "My car runs on tips and pure talent.",
  "You just got LAPPED.",
  "Check please! Oh wait, that's MY check.",
  "I'm not even trying yet.",
  "This isn't even my final form.",
  "Someone get them a map, they look lost.",
  "Your tables are crying for attention.",
  "I smell a comeback... oh wait, that's just the fryer.",
];

// ── Dessert / Drink detection ────────────────────────────────────────

const DESSERT_KEYWORDS = [
  'cake', 'pie', 'pudding', 'cheesecake', 'brownie', 'ice cream',
  'sundae', 'cobbler', 'mousse', 'tiramisu', 'creme brulee',
  'sorbet', 'gelato', 'cookie', 'dessert',
];

const COKE_KEYWORDS = [
  'coke', 'coca-cola', 'diet coke', 'sprite', 'dr pepper',
  'fanta', 'lemonade', 'sweet tea', 'unsweet tea', 'root beer',
  'ginger ale', 'pepsi', 'mountain dew',
];

function matchesKeywords(itemName, keywords) {
  const lower = itemName.toLowerCase();
  return keywords.some(kw => lower.includes(kw));
}

// ── Score calculation by race type ───────────────────────────────────

function calculateScoreIncrement(raceType, orderData) {
  switch (raceType) {
    case 'total_revenue':
      return orderData.checkTotal;
    case 'check_count':
      return 1;
    case 'dessert_count':
      return orderData.items.filter(i => matchesKeywords(i.name, DESSERT_KEYWORDS))
        .reduce((sum, i) => sum + i.qty, 0);
    case 'coke_count':
      return orderData.items.filter(i => matchesKeywords(i.name, COKE_KEYWORDS))
        .reduce((sum, i) => sum + i.qty, 0);
    case 'item_count':
      return orderData.itemCount;
    default:
      return orderData.checkTotal;
  }
}

// ── Power-up detection ───────────────────────────────────────────────

function detectPowerUps(orderData) {
  const powerUps = [];

  if (orderData.hasDessert) {
    powerUps.push({ type: 'dessert_boost', label: 'Dessert Boost!', emoji: '🍰' });
  }

  if (orderData.checkTotal >= 100) {
    powerUps.push({ type: 'big_check_nitro', label: 'Big Check Nitro!', emoji: '💰' });
  }

  if (orderData.itemCount >= 5) {
    powerUps.push({ type: 'combo_bonus', label: 'Combo Bonus!', emoji: '⚡' });
  }

  // Bottle of wine or premium item
  const hasWine = orderData.items.some(i => {
    const lower = i.name.toLowerCase();
    return (lower.includes('bottle') || lower.includes('btl')) && i.price >= 25;
  });
  if (hasWine) {
    powerUps.push({ type: 'wine_nitro', label: 'Bottle Rocket!', emoji: '🍷' });
  }

  return powerUps;
}

function detectSpinouts(orderData) {
  const spinouts = [];

  if (orderData.hasVoid) {
    spinouts.push({ type: 'void_spinout', label: 'VOID! Spinout!', emoji: '💨' });
  }

  if (orderData.hasComp) {
    spinouts.push({ type: 'comp_skid', label: 'Comp Skid!', emoji: '🛞' });
  }

  return spinouts;
}

// ── Announcer text generation ────────────────────────────────────────

function generateAnnouncer(playerName, orderData, powerUps, spinouts, positionChange) {
  const lines = [];

  if (orderData.checkTotal >= 200) {
    lines.push(`🔥 ${playerName} just dropped a $${orderData.checkTotal.toFixed(0)} CHECK!`);
  } else if (orderData.checkTotal >= 100) {
    lines.push(`💪 ${playerName} rings up $${orderData.checkTotal.toFixed(0)}!`);
  }

  for (const pu of powerUps) {
    lines.push(`${pu.emoji} ${playerName}: ${pu.label}`);
  }

  for (const so of spinouts) {
    lines.push(`${so.emoji} ${playerName}: ${so.label}`);
  }

  if (positionChange && positionChange.from > positionChange.to) {
    if (positionChange.to === 1) {
      lines.push(`🏆 ${playerName} TAKES THE LEAD!`);
    } else {
      lines.push(`📈 ${playerName} moves up to P${positionChange.to}!`);
    }
  }

  if (positionChange && positionChange.overtaken) {
    lines.push(`😤 ${positionChange.overtaken} just got passed!`);
  }

  return lines;
}

// ── Main order processor ─────────────────────────────────────────────

export function processOrder(orderData) {
  const race = getActiveRace();
  if (!race) {
    logger.debug('No active race, skipping order processing');
    return null;
  }

  const raceConfig = JSON.parse(race.config || '{}');
  const lapThreshold = raceConfig.lapThreshold || config.defaultLapThreshold;

  // Get or auto-create player
  let player = getPlayerByToastGuid(orderData.toastEmployeeGuid);
  if (!player) {
    // Auto-create placeholder
    const count = Math.floor(Math.random() * 999);
    player = createPlayer({
      toastEmployeeGuid: orderData.toastEmployeeGuid,
      displayName: `Racer #${count}`,
      vehicleType: 'shopping_cart',
      colorScheme: `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0')}`,
    });
    logger.info(`Auto-created player for Toast GUID ${orderData.toastEmployeeGuid}: ${player.display_name}`);
  } else {
    touchPlayer(player.id);
  }

  // Ensure player is in this race
  joinRace(race.id, player.id);

  // Get current entry state
  const entryBefore = getRaceEntry(race.id, player.id);
  const oldPosition = entryBefore.position;
  const oldScore = entryBefore.score;

  // Calculate score increment
  const increment = calculateScoreIncrement(race.race_type, orderData);
  const newScore = oldScore + increment;
  const newLaps = Math.floor(newScore / lapThreshold);

  // Detect power-ups and spinouts
  const powerUps = detectPowerUps(orderData);
  const spinouts = detectSpinouts(orderData);

  // Update entry
  updateRaceEntry(race.id, player.id, {
    score: newScore,
    position: entryBefore.position, // will be recalculated
    laps: newLaps,
    powerUps: entryBefore.power_ups + powerUps.length,
    spinouts: entryBefore.spinouts + spinouts.length,
  });

  // Recalculate all positions
  const entries = recalculatePositions(race.id);

  // Find this player's new position
  const entryAfter = entries.find(e => e.player_id === player.id);
  const newPosition = entryAfter ? entryAfter.position : oldPosition;

  // Who got overtaken?
  let overtaken = null;
  if (newPosition < oldPosition) {
    const passed = entries.find(e => e.position === oldPosition);
    if (passed) overtaken = passed.display_name;
  }

  const positionChange = {
    from: oldPosition,
    to: newPosition,
    overtaken,
  };

  // Award achievement coins (before inserting order so dessert count is accurate)
  const achievementCoins = [];
  if (orderData.checkTotal >= 200) {
    addCoins(player.id, 10, 'Big check ($200+)', race.id);
    achievementCoins.push({ amount: 10, reason: 'Big check!' });
  }
  if (orderData.hasDessert) {
    const priorDesserts = getPlayerDessertOrderCount(player.id, race.id);
    if (priorDesserts === 0) {
      addCoins(player.id, 5, 'First dessert of race', race.id);
      achievementCoins.push({ amount: 5, reason: 'First dessert!' });
    }
  }

  // Store the order
  insertOrder({
    toastOrderGuid: orderData.toastOrderGuid,
    toastEmployeeGuid: orderData.toastEmployeeGuid,
    playerId: player.id,
    raceId: race.id,
    checkTotal: orderData.checkTotal,
    itemCount: orderData.itemCount,
    items: orderData.items,
    hasDessert: orderData.hasDessert,
    hasVoid: orderData.hasVoid,
    hasComp: orderData.hasComp,
    revenueCenter: orderData.revenueCenter,
  });

  // Generate announcer lines
  const announcer = generateAnnouncer(
    player.display_name, orderData, powerUps, spinouts, positionChange
  );

  // ── Broadcast everything ───────────────────────────────────────

  // Race update to everyone
  broadcast('race_update', {
    raceId: race.id,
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
    lapThreshold,
  });

  // Power-ups
  for (const pu of powerUps) {
    broadcast('power_up', {
      playerId: player.id,
      playerName: player.display_name,
      ...pu,
    });
  }

  // Spinouts
  for (const so of spinouts) {
    broadcast('spinout', {
      playerId: player.id,
      playerName: player.display_name,
      ...so,
    });
  }

  // Announcer (TV only)
  if (announcer.length > 0) {
    broadcastToTVs('announcer', { lines: announcer });
  }

  logger.info(`Order processed: ${player.display_name} +${increment.toFixed(2)} (${race.race_type}) → P${newPosition}`);

  return {
    player,
    race,
    entries,
    powerUps,
    spinouts,
    announcer,
    positionChange,
    achievementCoins,
  };
}
