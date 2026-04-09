// Boss Raid — Narration Pools (expanded)
// Full flavor text for every game event.
// All pools have 10-20 lines to prevent repetition across a 4-hour shift.
//
// Engine calls the named export functions directly.
// Each function returns a single picked string, ready to broadcast.

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ─── IDLE ──────────────────────────────────────────────────────────────────
// Ambient flavor when nothing is happening. Fires every 45-90 seconds.

export function onIdle() {
  return pick([
    '*The torches flicker. A distant drip echoes through the dungeon.*',
    '*Something moves in the shadows at the edge of the light. Then it stops.*',
    '*Somewhere, a ghost pepper is cracked open. The air burns slightly.*',
    '*The adventurers wait. The dungeon breathes.*',
    "*You notice strange runes on the wall. They appear to be a server's running sidework list.*",
    '*A rat scurries past carrying what appears to be a crouton. No one mentions it.*',
    '*The floorboards creak overhead. Someone upstairs is sitting without ordering.*',
    '*A distant bell rings. No one moved to ring it.*',
    '*The ticket printer stirs. Then goes quiet. A false alarm. Maybe.*',
    '*Dust settles on surfaces that were clean an hour ago. This is the way.*',
    '*The candles on Table 14 gutter in a wind from nowhere.*',
    '*Someone, somewhere, asks for a manager. The manager is occupied with the dungeon.*',
    '*The smell of something cooking drifts through the dungeon. It smells incredible. It also smells alarming.*',
    '*A menu materializes out of the darkness, floats past the party, and disappears.*',
    "*The party's weapons gleam in the torchlight. Tonight, they are enough. Probably.*",
    '*The dungeon exhales. The party inhales. The negotiation continues.*',
    "*A distant voice: 'Are you still working on that?' The party is always working on it.*",
    '*Silence. Then the sound of a table being pushed against another table without permission.*',
    '*The ice machine rumbles in the distance. It is either working or dying. Unclear.*',
    '*A cork pops somewhere deep in the cellar. The dungeon acknowledges this.*',
  ]);
}

// ─── PARTY BANTER ──────────────────────────────────────────────────────────
// Characters muttering between encounters. Restaurant-industry energy.

export function onPartyBanter() {
  return pick([
    '*The Warrior sharpens their server book. The Rogue calculates tip-out percentages in their head.*',
    '*The Mage examines a wine bottle for quality. Nods. Opens it for the dungeon anyway.*',
    "*The Cleric mutters: 'I got triple-sat right before that last encounter. I'm just saying.'*",
    "*The Paladin tightens their apron strings. 'We're going to make it,' they say. They say this every shift.*",
    "*'Who took my side towel?' The Warrior. It was the Warrior.*",
    "*The Rogue whispers: 'If the boss is also a manager, I'm going home.'*",
    "*'My feet hurt,' says everyone, simultaneously, without looking at each other.*",
    "*The Cleric checks the clock. Still two hours until close. They do not share this information.*",
    "*The Mage swirls a glass of dungeon air and declares: 'Young. Aggressive tannins. Notes of despair.'*",
    "*The Paladin compares tip percentages from last Saturday. 'We did better. We always do better on Saturdays.'*",
    "*'Does this count as a double shift?' The Warrior gestures at the dungeon. No one answers.*",
    "*The Rogue produces a pen from somewhere and clicks it twice. Habit.*",
    "*The Cleric reminds everyone about checkout procedures. No one was about to forget. They might have.*",
    "*'Table 6 wants to know if we do brunch.' The party is in a dungeon. The party does not do brunch.*",
    "*The Mage reapplies their game face. It takes a moment. It's worth it.*",
    "*'I've worked with worse mobs than this,' says the Warrior. 'Last Friday was worse.'*",
    "*The Paladin updates their running total. 'We're on pace.' A beat. 'We're almost on pace.'*",
    "*The Rogue practices the upsell pitch under their breath. 'Can I suggest...' They nail it.*",
    "*Someone's phone buzzes. It's a table requesting the check. In the dungeon. This is not how it works.*",
    "*The Cleric whispers a quick prayer over the dessert tray. It can't hurt.*",
    "*'This dungeon smells like Table 14 on a Friday,' mutters someone. No one disagrees.*",
    "*The Rogue eyes the nearest exit. Not to escape — to know where it is. Habit.*",
    "*'I swear to god if we see another goblin asking for oat milk,' the Mage says into the silence.*",
    "*'Last time I was this stressed I voided a \$300 check. Don't bring it up.' The party does not bring it up.*",
    "*'Hey, anyone else see that table allergic to everything but gluten?' Pause. 'Yeah. Me neither.'*",
    "*'If we die here, I'm putting this on a comp,' says the Rogue. Technically possible.*",
    "*'If this was Dark Souls we'd be dead,' says the Mage. 'We ARE basically dead,' says the Cleric.*",
    "*Someone in the party rolled a nat 1 on that last table. They do not say this out loud. Everyone knows.*",
    "*'Why ARE we here?' The Warrior gestures at the dungeon. 'Paycheck,' they say. This is correct.*",
    "*Someone is still thinking about the campers at Table 9. They have been thinking about them for twenty minutes.*",
    "*'Split checks,' says the Cleric quietly, like a curse. 'Every. Single. Time.'*",
    "*The Mage counts the modifier tickets they've handled this shift. They stop counting. It's not healthy.*",
    "*The Warrior is remembering a birthday table. They will not say which one. The haunted look says enough.*",
    "*'I have a 20% tip-out and a 3% bar. This dungeon is STILL more profitable,' says the Rogue.*",
    "*'Upsell the dessert,' whispers the Cleric to no one. 'Always. Upsell. The dessert.'*",
    "*The Paladin argues, quietly but firmly, that the dungeon appetizer sampler is better value than the entrées.*",
    "*'My section has a 10-top that ordered separately,' says the Warrior. 'On accident. Allegedly.'*",
    "*The Mage has an opinion about the new sauce recipe. The opinion is detailed. The opinion is strong. Now is not the time.*",
    "*'The campers in the East Corridor haven't ordered water yet,' says the Rogue. 'They've been sitting since overland.'*",
    "*'Did anyone actually explain the specials to the last table?' A silence. The Cleric slowly raises one hand.*",
    "*The Warrior notes the enemy's weapons look expensive. 'Nice knives. Wrong hands,' they say.*",
    "*'Nat 1 on the comp conversation,' mutters someone. 'I said on the house and they thought I meant the whole tab.'*",
    "*The party's feet are giving detailed and specific feedback about the dungeon floor. It is not positive.*",
    "*The Cleric has a theory about the boss. Involves a bad Yelp review and a personal vendetta. May be correct.*",
    "*'I ran out of bread twice tonight,' says someone. 'The dungeon is low on bread too,' says the Mage. 'Symbolic.'*",
    "*'Why do they always sit in the section furthest from the kitchen,' mutters the Warrior, eyeing the mob's position.*",
    "*The Rogue is mentally composing their Glassdoor review. The dungeon would get two stars. Maybe three for atmosphere.*",
    "*'If this encounter had tipped 18% we'd be through the boss door already,' says the Mage. The math checks out.*",
    "*The party has collectively decided not to think about how much sidework is waiting. This lasts nine seconds.*",
    "*'I've seen a 6-top ask for six separate checks on a shared appetizer,' says the Warrior. 'This dungeon? Nothing.'*",
  ]);
}

// ─── ENEMY TAUNTS ──────────────────────────────────────────────────────────
// Mobs and bosses trash-talking during combat.

export function onEnemyTaunt() {
  return pick([
    '"I\'ve been waiting 10 years for someone to come clean me." — the dungeon',
    '"Your tips won\'t save you here."',
    '"Separate checks? After all this?"',
    '"The 2-top at Table 7 was braver than you."',
    '"You voided your last chance to win."',
    '"I\'ve seen stronger parties break on a Tuesday."',
    '"No modifications. Final answer."',
    '"Your check average is... disappointing."',
    '"I\'ve camped tables longer than this fight has lasted."',
    '"The dungeon doesn\'t do birthdays. Stop asking."',
    '"Is this your first dungeon? It feels like your first dungeon."',
    '"Your upsell rate is why you\'re still in this corridor."',
    '"I don\'t care if you\'re a regular. Pay full price."',
    '"Table 14 put up a better fight than this."',
    '"You can\'t comp your way out of this one."',
    '"Last party through here at least had a Sommelier."',
    '"This is what happens when you 86 the dessert menu."',
    '"The kitchen already knows you\'re losing. They could tell from the ticket timing."',
    '"I\'ve survived worse tip-outs than your damage output."',
    '"You\'re not on pace and you know it."',
    '"Ring in the comp. I dare you."',
    '"Your modifier game is weak. The dungeon sees all modifiers."',
    '"I am literally a fire-breathing void. And you voided a \$40 entrée. We are the same."',
    '"They sent you? For this? The dungeon is almost insulted."',
    '"The 6-top that sat here before you at least pre-bussed."',
    '"I don\'t need a reservation to end your shift early."',
    '"You think THIS is hard? Try explaining a 90-day-old sauce on a new menu."',
    '"One more comp and I get a free entrée. Keep it up."',
    '"Even the campers at Table 9 moved faster than this party."',
    '"You had the weaknesses right there. You ordered fried apps anyway. Incredible."',
  ]);
}

// ─── HERO FELL THROUGH HOLE ────────────────────────────────────────────────
// Dramatic slow-pace punishment: sustained bad pace opens a pit.

export function onHeroFell(hero) {
  const name = (hero && hero.displayName) || 'A hero';
  return pick([
    `A sinkhole of expired invoices opens beneath ${name}!`,
    `${name} trips over a pile of unsigned receipts and plunges into the abyss!`,
    `The floor gives way — ${name} is swallowed by the debt collector's pit!`,
    `${name} forgot to punch in and the dungeon punches back. They fall through the floor.`,
    `The slow pace weakens the dungeon floor. ${name} discovers this personally.`,
    `${name} stumbles into a pit of voided checks and vanishes into the darkness!`,
    `A chasm of unfulfilled upsells opens beneath ${name}. They fall in. Sell something.`,
    `${name} finds a secret passage. Downward. Against their will.`,
    `The dungeon bills ${name} for the inactivity. In HP. All at once. They fall.`,
    `${name} slips on a dropped comp and disappears through the floor.`,
  ]);
}

// ─── ENCOUNTER START ───────────────────────────────────────────────────────
// A mob appears.

export function onEncounterStart(mob) {
  return pick([
    `${mob.name} emerges from the shadows! ${mob.flavor}`,
    `The dungeon reveals its next challenge: ${mob.name}! *${mob.flavor}*`,
    `Without warning — ${mob.name}! ${mob.flavor}`,
    `The party freezes. ${mob.name} has appeared. ${mob.flavor}`,
    `Roll initiative! ${mob.name} advances on the party! *${mob.flavor}*`,
    `Something moves in the darkness. It resolves into ${mob.name}. ${mob.flavor}`,
    `A new encounter begins: ${mob.name} steps forward. ${mob.flavor}`,
    `The dungeon is not done. ${mob.name} materializes. ${mob.flavor}`,
    `ENCOUNTER: ${mob.name}! The party readies their order books.`,
    `${mob.name} blocks the path! ${mob.flavor}`,
    `Initiative! A ${mob.name} appears! HP: ${mob.hp}.`,
    `The ${mob.name} has been waiting. It is not patient.`,
  ]);
}

// ─── HERO ATTACK (normal hit) ──────────────────────────────────────────────

export function onHeroDamage(hero, mob, dmg) {
  const name = hero.displayName || 'The party';
  const rounded = Math.round(dmg);
  return pick([
    `${name} strikes ${mob.name} for **${rounded} damage**!`,
    `${name} rings in **${rounded} damage** against the ${mob.name}!`,
    `**${rounded} damage!** ${name} doesn't mess around.`,
    `The ${mob.name} takes **${rounded} hits**! ${name} presses the attack!`,
    `${name}: **${rounded} damage.** The ${mob.name} is not having a good time.`,
    `${name} lands a clean hit on ${mob.name}! **${rounded} damage!**`,
    `${name} presses the attack! ${mob.name} takes **${rounded}**!`,
    `Solid sell from ${name} — **${rounded} damage** to ${mob.name}!`,
    `${name} connects! ${mob.name} staggers! **${rounded}!**`,
    `The register rings — ${name} deals **${rounded}** to ${mob.name}.`,
  ]);
}

// ─── BIG HIT (critical) ────────────────────────────────────────────────────
// Large check, combo bonus, or weakness multiplier triggered.

export function onBigHit(hero, mob, dmg) {
  const name = hero.displayName || 'The party';
  const rounded = Math.round(dmg);
  return pick([
    `⚡ CRITICAL HIT! ${name} DEVASTATES ${mob.name} for **${rounded}**!`,
    `💥 ${name} lands a MASSIVE BLOW on ${mob.name}! **${rounded}!** The dungeon shakes!`,
    `🔥 BIG MONEY, BIG DAMAGE! ${name} tears into ${mob.name}! **${rounded}!**`,
    `⭐ ${name} hits the WEAKNESS! ${mob.name} reels! **${rounded}!**`,
    `🎯 CLEAN UPSELL! ${name} exploits the opening and HAMMERS ${mob.name}! **${rounded}!**`,
    `💰 THE REGISTER ROARS! ${name} delivers a LEGENDARY **${rounded}** to ${mob.name}!`,
    `🌟 COMBO STRIKE! ${name} chains the hits! ${mob.name} takes **${rounded}**!`,
    `⚡ YES! ${name} READS THE TABLE AND DESTROYS ${mob.name}! **${rounded}!**`,
    `WEAKNESS EXPLOIT! ${name} found ${mob.name}'s weak spot! **${rounded}×!**`,
    `${mob.name} is WEAK to that! ${name} capitalizes! **${rounded}!**`,
    `Critical hit spot! ${name} hits ${mob.name} where it hurts! **${rounded}!**`,
    `${mob.name} shudders — that's its weakness! ${name} hammers it home! **${rounded}!**`,
  ]);
}

// ─── HERO DOWN ─────────────────────────────────────────────────────────────

export function onHeroDown(hero) {
  const name = hero.displayName || 'A hero';
  return pick([
    `💀 ${name} is DOWN! The party fights on without them!`,
    `${name} collapses at the pass! The party rallies — sell to revive them!`,
    `⚠️ ${name} has fallen! A dessert sale will bring them back!`,
    `${name} hits the floor. "I'm fine," they wheeze. They are not fine. Sell.`,
    `The dungeon claims ${name} temporarily. Party HP is not looking good.`,
    `${name} is out of the fight! Any party sale begins their recovery!`,
    `Down goes ${name}! The battle continues! Don't let the whole party fall!`,
    `${name}: down but not dead. Ring a dessert. Bring them back.`,
    `${name} falls to the dungeon floor! Someone call it in!`,
    `${name} is down! The kitchen is short-staffed!`,
    `86 ${name}! They're coming back, but not yet.`,
  ]);
}

// ─── HERO REVIVE ───────────────────────────────────────────────────────────

export function onRevive(hero) {
  const name = hero.displayName || 'A hero';
  return pick([
    `✨ ${name} is BACK! A dessert sale pulls them from the brink!`,
    `${name} rises! The party's sales have restored them!`,
    `🎉 ${name} returns to the fight! "I'm good. Let's go."`,
    `The party rallies ${name} from the floor! They rejoin the battle!`,
    `💚 ${name} is revived! The dungeon was not ready for their return!`,
    `${name} stands. Dusts off. Eyes the next mob. Back in business.`,
    `From the floor to the pass in one dessert sale — ${name} is UP!`,
    `${name} is restored! "Took you long enough," they mutter. They mean thank you.`,
    `A warm glow — ${name} rises again! The comeback arc begins.`,
    `${name} is BACK! Stronger? Probably the same. Definitely alive.`,
    `${name} staggers upright. They have fire in their eyes (or just soap).`,
    `Nobody keeps ${name} down. Nobody.`,
  ]);
}

// ─── AREA CHANGE ───────────────────────────────────────────────────────────

export function onAreaChange(oldArea, newArea) {
  const newName = newArea?.name || 'the next chamber';
  const oldName = oldArea?.name || 'the previous area';
  return pick([
    `*The party presses deeper into ${newName}...*`,
    `*The dungeon shifts. ${newName} lies ahead.*`,
    `*New territory: ${newName}. Steel yourselves.*`,
    `*The doors open. The party enters ${newName}.*`,
    `*${newName}. The dungeon deepens.*`,
    `*Sales clear the path. ${newName} is unlocked.*`,
    `*The party advances into ${newName}. The worst is ahead. Probably.*`,
    `*Progress! ${newName} reveals itself. Keep moving.*`,
    `*They leave ${oldName} behind and enter ${newName}.*`,
    `*New area unlocked: ${newName}. The dungeon deepens.*`,
    `*Forward! Into ${newName}!*`,
  ]);
}

// ─── VOID BACKFIRE ─────────────────────────────────────────────────────────

export function onVoidBackfire(hero) {
  const name = hero.displayName || 'Someone';
  return pick([
    `💔 ${name} voids an order — the spell backfires! Self-damage!`,
    `⚠️ VOID BACKFIRE! ${name} takes damage from their own mistake!`,
    `${name} voids the check. The dungeon notes this. ${name} suffers.`,
    `A void from ${name}'s section! The party winces. HP damage applied!`,
    `${name}: void registered. The dungeon punishes hesitation. −10 HP.`,
    `The void echoes through the dungeon. ${name} feels it in their hit points.`,
    `${name} tried to fix the order. The dungeon disagrees. −10 HP.`,
    `VOID. ${name} grimaces. The party does not comment. The HP bar comments.`,
    `${name} fumbles the incantation! The void spell backfires!`,
    `${name}: "I voided it." Dungeon: "Bold move."`,
    `The dungeon punishes waste. ${name} pays the price.`,
  ]);
}

// ─── COMP ENEMY HEAL ───────────────────────────────────────────────────────

export function onCompEnemyHeal(enemy, amount) {
  return pick([
    `💀 A comp is rung — ${enemy.name} feeds on your generosity! +${amount} HP!`,
    `COMP LOGGED. ${enemy.name} grows stronger. This is why it feeds on weakness.`,
    `${enemy.name} heals from the comp. This was not a strategic decision.`,
    `The comp reaches ${enemy.name}. Its HP ticks upward. +${amount}.`,
    `⚠️ ${enemy.name} HEALS from the comp! Keep the comps off the floor!`,
    `The dungeon converts that comp directly into enemy health. ${enemy.name} thanks you.`,
    `${enemy.name} absorbs the comp. 'Thank you,' it says, and hits harder. +${amount} HP.`,
    `The enemy drinks your mercy. +${amount} HP to the ${enemy.name}!`,
    `That comp just made the ${enemy.name} stronger. Great job. +${amount}.`,
    `The ${enemy.name} accepts your gift and grows stronger. Incredible. +${amount} HP.`,
  ]);
}

// ─── DESSERT HEAL ──────────────────────────────────────────────────────────

export function onDessertsHealing(hero, amount) {
  const name = (hero && hero.displayName) || 'The party';
  return pick([
    `🍰 ${name} sells dessert — the party heals **${amount} HP**!`,
    `✨ Dessert upsell from ${name}! Party-wide heal: **${amount} HP**!`,
    `${name} closes the dessert — **${amount} HP** restored to the party!`,
    `The table orders dessert. ${name} grins. The party heals **${amount}**!`,
    `🎂 DESSERT POWER! ${name}'s upsell heals everyone for **${amount}**!`,
    `The party recovers **${amount} HP** from ${name}'s dessert sell!`,
    `Sugar and victory — ${name} brings dessert home. **${amount} HP** restored!`,
    `🍮 The perfect closing move. ${name} sells dessert. **${amount} HP!**`,
    `The party shares a dessert. +${amount} HP to the group!`,
    `Nothing heals like cheesecake. +${amount} HP!`,
    `Healing round! The desserts flow. +${amount} HP party-wide.`,
  ]);
}

// ─── WINE AoE ──────────────────────────────────────────────────────────────

export function onWineHit(hero, dmg) {
  const name = (hero && hero.displayName) || 'The Mage';
  const rounded = Math.round(dmg);
  return pick([
    `🍷 ${name} sells a bottle! AoE wine attack hits ALL enemies! **${rounded}!**`,
    `${name} unleashes the bottle — wine splashes across the entire encounter! **${rounded}!**`,
    `A bottle sale from ${name}! The whole mob group takes splash damage! **${rounded}!**`,
    `${name}: bottle closed. The dungeon shudders from the AoE strike! **${rounded}!**`,
    `🍾 ${name} uncorks devastation! Every enemy in range takes **${rounded}** damage!`,
    `Wine sold, chaos sown — ${name} hits the whole room at once! **${rounded}!**`,
    `The bottle opens. The dungeon opens its mouth in surprise. ${name} exploits this. **${rounded}!**`,
    `${name} pairs this bottle with violence. Area-of-effect: **${rounded}**. Maximum.`,
    `${name} calls a bottle! **${rounded}** splash damage to all enemies!`,
    `Wine bomb! ${name} drops a bottle on the field. **${rounded}** damage!`,
    `${name}: "Pair this with your defeat." **${rounded}** damage!`,
    `A bottle of destruction from ${name}! AOE **${rounded}** damage!`,
  ]);
}

// ─── WEAKNESS EXPLOIT ──────────────────────────────────────────────────────
// Kept for backward compat — engine may call this separately.

export function onWeakness(hero, mob, multiplier) {
  const name = (hero && hero.displayName) || 'The party';
  return pick([
    `WEAKNESS EXPLOIT! ${name} found ${mob.name}'s weak spot! ${multiplier}× damage!`,
    `${mob.name} is WEAK to that! ${name} capitalizes!`,
    `Critical hit spot! ${name} hits ${mob.name} where it hurts!`,
    `${mob.name} shudders — that's its weakness! ${name} hammers it home!`,
    `⭐ Perfect read! ${name} exploits ${mob.name}'s weakness at ${multiplier}×!`,
  ]);
}

// ─── MOB DEFEATED ──────────────────────────────────────────────────────────

export function onMobDefeated(mob) {
  const custom = mob.narrationDefeat;
  if (custom) return custom;
  return pick([
    `${mob.name} is defeated! It drops nothing useful.`,
    `${mob.name} falls! One less obstacle in the dungeon.`,
    `The ${mob.name} is vanquished! The party presses on.`,
    `${mob.name} has been handled. The dungeon notes this.`,
    `Down goes the ${mob.name}! The party barely pauses.`,
    `${mob.name} is done. Clear the path. Keep moving.`,
    `The dungeon accepts the defeat of ${mob.name}. Reluctantly.`,
    `${mob.name}: handled. The party advances.`,
  ]);
}

// ─── BOSS INTRO ────────────────────────────────────────────────────────────

export function onBossIntro(boss) {
  return boss.intro || `${boss.name} has arrived. This is the final test.`;
}

// ─── BOSS PHASE TRANSITION ─────────────────────────────────────────────────

export function onBossPhase(message) {
  return message;
}

// ─── BOSS DEFEATED ─────────────────────────────────────────────────────────

export function onBossDefeated(boss) {
  return boss.victory || boss.defeat || `${boss.name} is defeated! The party celebrates briefly before checking sidework.`;
}

// ─── VICTORY / DEFEAT ──────────────────────────────────────────────────────

export function onVictory(quest) {
  const bossVictory = quest?.finalBoss?.victory;
  if (bossVictory) return bossVictory;
  return pick([
    '🏆 THE BOSS IS DEFEATED! The dungeon shatters! The shift ends in GLORY!',
    '🏆 VICTORY! The party stands over the defeated final boss! Every check brought them here!',
    '🏆 THE DUNGEON FALLS! THE PARTY WINS! The restaurant is saved! The night is legendary!',
    '🏆 IT\'S OVER! The final boss crumbles! Sales drove this victory!',
    '🏆 BOSS RAID COMPLETE! MVP stats incoming. Tips have been earned.',
  ]);
}

export function onDefeat(quest) {
  const bossLoss = quest?.finalBoss?.loss;
  if (bossLoss) return bossLoss;
  return pick([
    '💀 THE PARTY HAS FALLEN. The dungeon prevails tonight. Tomorrow is another dungeon.',
    '💀 WIPE. The dungeon wins this round. Come back with better sales.',
    '💀 THE BOSS REMAINS UNDEFEATED. There will be other nights.',
    '💀 DEFEAT. Not the end — just tonight\'s end.',
    '💀 THE DUNGEON CLAIMS THE PARTY. Make the next shift the story of what was.',
  ]);
}

// ─── SALES PACE ────────────────────────────────────────────────────────────

export function onPaceSluggish() {
  return pick([
    '*Something stirs in the darkness... The dungeon grows restless.*',
    '*The torches dim. A distant sound — something hungry, waiting.*',
    '*The pace falters. The dungeon feels this. Extra mobs begin to stir.*',
    '*Silence falls. Then: the sound of something large adjusting its position in the dark.*',
    '*The dungeon rewards hesitation with enemies. More are coming.*',
    '*The pace... it wavers. The monsters sense weakness.*',
    '*In the dungeon depths, something ancient opens its eyes.*',
    '*The rhythm breaks. The dungeon punishes a broken rhythm.*',
    '*Warning: pace below threshold. The dungeon is not patient.*',
    '*The path grows harder. The sales must return. Something is listening.*',
  ]);
}

export function onPaceBlessed() {
  return pick([
    '*The dungeon BLAZES with energy! Sales above pace — double speed!*',
    '*BLESSED PACE! The enemies scatter before the onslaught of closed checks!*',
    '*The register ROARS! The dungeon can barely keep up with the party\'s momentum!*',
    '*Incredible pace! The mobs are overwhelmed! The party charges ahead!*',
    '*The sales gods smile upon this floor tonight. BLESSED PACE — double XP!*',
    '*Something powerful stirs in the party\'s favor. The dungeon retreats slightly.*',
    '*The checks close faster than the dungeon can spawn mobs. THIS IS THE WAY.*',
    '*🔥 INCREDIBLE MOMENTUM! The party tears through the dungeon at unstoppable pace!*',
    '*Every table closes fast. Every upsell lands. The dungeon is no match for this.*',
    "*Tonight's party is something special. The dungeon feels it too. It is afraid.*",
  ]);
}

export function onSlowPenaltyDamage() {
  return pick([
    '*The darkness presses in. The party takes chip damage — the dungeon grows impatient.*',
    '*Tick. The dry spell continues. The dungeon extracts its toll. Chip damage applied.*',
    '*Something in the walls stirs. A small bite taken from party HP. Sell something.*',
    '*The dungeon taxes inaction. 1 HP from the party. The meter ticks.*',
    '*The torches flicker lower. A sliver of HP dissolves in the silence.*',
    '*Momentum lost means HP lost. The dungeon takes its cut. Ring a check.*',
    '*The slow burns. The party burns with it. Chip damage: active.*',
    '*Every second without a sale is a second the dungeon reclaims. HP ticking down.*',
  ]);
}

export function onDrySpellRecovery() {
  return pick([
    '*A distant bell rings! Your spirits lift as coin jingles in the tavern...*',
    '*The check closes! The dry spell breaks! The dungeon recoils!*',
    '*SALE! The momentum returns! The dungeon\'s grip on the party loosens!*',
    '*A ring of the register — the darkness retreats. Keep going.*',
    '*The party breathes. A sale. The chip damage stops. The path clears slightly.*',
    '*The tide turns. One check closed, the spell of silence broken.*',
    '*Back in action. The dungeon blinks. The party surges forward.*',
    "*'We're back,' says the Warrior. They are back. Sell harder.*",
  ]);
}

// ─── BOSS DOOR ─────────────────────────────────────────────────────────────

export function onBossDoorStuck() {
  return pick([
    '🚪 THE BOSS DOOR HOLDS. Sales total below threshold. Push harder. The door is listening.',
    '🚪 THE DOOR DOES NOT MOVE. The dungeon demands more before it yields. Sell. Sell hard.',
    '🚪 INSUFFICIENT SALES. The boss gate holds firm. The party is so close. Close doesn\'t count in this dungeon.',
    '🚪 THE THRESHOLD IS NOT MET. Every check that closes brings the door closer. Keep going.',
    '🚪 THE BOSS ROOM IS LOCKED. The final battle begins only when the floor earns it.',
  ]);
}

export function onBossDoorOpens() {
  return pick([
    '🚪 THE BOSS DOOR OPENS! Sales threshold reached! The final chamber awaits! ALL HANDS!',
    '🚪 THE GATE YIELDS! The party\'s sales have forced the door! THE BOSS FIGHT BEGINS!',
    '🚪 THRESHOLD ACHIEVED! The dungeon cannot hold back the party any longer! ENTER!',
    '🚪 THE DOOR SPLINTERS OPEN! The sales total has earned this moment! FINAL BATTLE: NOW!',
    '🚪 THE GATE FALLS! The party earned every step of this. THE BOSS AWAITS. MAKE IT COUNT.',
  ]);
}

// ─── SPECIAL EQUIPPED ──────────────────────────────────────────────────────
// Hero sold a daily special and equips it as a buff weapon.

export function onSpecialEquipped(hero, specialName) {
  const name = (hero && hero.displayName) || 'The party';
  return pick([
    `⭐ ${name} SOLD THE SPECIAL! "${specialName}" equipped as weapon! +25% damage for 2 minutes!`,
    `${name} runs the special! "${specialName}" buff is now active! The party surges!`,
    `🌟 Daily special sold! ${name} equips "${specialName}" — combat damage boosted!`,
    `${name} pushes the special and it LANDS! "${specialName}" weapon active — +25%!`,
    `The kitchen claps (internally). ${name} sold "${specialName}" — special weapon equipped!`,
    `${name} delivers the special. "${specialName}" is now a weapon. Use it well.`,
    `⭐ SPECIAL EQUIPPED: "${specialName}" — ${name} gains 2-minute damage boost!`,
  ]);
}

// ─── DAVID McDANIEL ────────────────────────────────────────────────────────
// US Foods rep NPC. Appears during overland phase, 30% spawn rate.

export function onDavidMcDanielJoin() {
  return pick([
    "David McDaniel appears from behind a dungeon pillar. 'I was in the area.' He buffs the party: **+15% damage for 3 minutes.** 'My products got you this far.' They did not. He believes they did.",
    "David McDaniel slides into the party formation uninvited. 'You're low on dessert velocity,' he says, and he's right. He hands the party a supply crate. The party heals 20 HP and hates that it helps.",
    "'I talked to my manager.' David McDaniel materializes. 'He says hi.' The party doesn't know who that is. David McDaniel buffs the Cleric specifically. 'Dessert game needs work,' he says.",
    "David McDaniel drops a rack of specials on the dungeon floor. 'Promotional pricing. Tonight only.' The party's damage is buffed for the next encounter. No one asked him to do this.",
    "'I heard you were in a dungeon,' says David McDaniel, somehow already inside the dungeon. 'I thought you could use this.' He produces a case of house wine. Wine damage doubles for 2 minutes.",
  ]);
}

export function onDavidMcDanielInsult() {
  return pick([
    "'You know what I like about this place?' David McDaniel surveys the party's progress. 'Nothing.' He shakes his head and leaves. The party plays better out of spite.",
    "David McDaniel points at the party's sales total. 'I've had slower weeks. This week.' He writes something in a notepad. He walks away. The party is motivated entirely by fury.",
    "'Last week's order was embarrassing,' David McDaniel says by way of greeting. 'This dungeon is going better. Marginally.' He holds his fingers very close together to indicate how marginal.",
    "David McDaniel watches the party fight for a full minute. 'You're leaving money on the table,' he says. 'The table the enemy is standing on.' He means this literally and figuratively.",
    "'I saw your wine sales from Tuesday,' David McDaniel says quietly. 'We don't need to discuss it.' He clearly wants to discuss it. He stares meaningfully at the wine wraith.",
    "'My last account was doing 30% more in dessert covers.' David McDaniel offers this unprompted. 'Just something to think about.' He leaves without explaining which account.",
    "David McDaniel arrives mid-combat. 'Is this how you're handling the comp situation?' The party is handling it fine. He seems unconvinced.",
    "'The thing about this dungeon,' David McDaniel says, stepping over a defeated mob, 'is that it's really a reflection of your mise en place.' No one knows what this means.",
    "David McDaniel produces a comparison chart. Your sales vs. 'a comparable account.' The comparable account is doing better. 'It's the apps,' he says. 'It's always the apps.'",
    "David McDaniel shakes his head slowly. 'I've seen worse.' He pauses. 'Not much worse.' He adjusts his collar and moves on.",
  ]);
}

export function onDavidMcDanielTasting() {
  return pick([
    "David McDaniel holds up a hand. 'Before we continue — I need a tasting.' The party must sell **5 appetizers** to appease him. 'Professional assessment only,' he says, readying a notepad. The dungeon pauses. Even the monsters wait.",
    "David McDaniel: 'I have a new product line I need feedback on. Five appetizer covers. Go.' The dungeon holds while the party demonstrates appetizer velocity. The monsters seem curious.",
    "The US Foods rep materializes in the path to the boss. 'Tasting. Five appetizers. Now. The dungeon will keep.' He is correct. The dungeon waits.",
  ]);
}

export function onDavidMcDanielCrate() {
  return pick([
    "David McDaniel drops a supply crate. 'On us this month. Don't make a habit of it.' Party heals **30 HP**. He is already gone.",
    "A supply crate falls from the dungeon ceiling. David McDaniel's business card is taped to the lid. 'For service above and beyond. Or whatever this is.' The party heals **25 HP**.",
    "'Consider this a sample,' David McDaniel says, kicking a crate toward the party. 'The full order is in the next invoice.' The party heals **20 HP**. The invoice arrives next Tuesday.",
  ]);
}

// ─── CHEF GORDON ───────────────────────────────────────────────────────────
// Mentor/tyrant. Rare mid-dungeon appearance. Buff AND curse simultaneously.

export function onChefGordonAppears() {
  return pick([
    "CHEF GORDON MATERIALIZES. He surveys the dungeon. He surveys the party. 'Pathetic,' he says, and somehow this is the most encouraging thing anyone has ever said. **Party damage +50% for 60 seconds. Void damage ×3 for 60 seconds. Both at once.**",
    "Chef Gordon appears from the kitchen corridor, whites immaculate, eyes like a man who has seen every mistake possible and still shows up. 'You're better than this,' he says. 'PROVE IT.' **Buff: active. Void penalty: tripled.**",
    "'I have twenty-two covers, three on-the-fly, and a full walk-in,' Chef Gordon says by way of greeting. 'What's your excuse for this pace?' **Party buff: +50% damage. Void penalty: ×3. He watches for 90 seconds.**",
    "Chef Gordon places one hand on the Warrior's shoulder. They stand straighter immediately. 'Don't embarrass me,' he says. The party's damage surges. So does the risk. **Buff + curse: active.**",
  ]);
}

export function onChefGordonCritique() {
  return pick([
    "'Your upsell timing is wrong,' Chef Gordon says during combat. 'Earlier. Dessert earlier. Not now — EARLIER THAN THIS.'",
    "Chef Gordon watches the party's check average. He says nothing. The silence is worse than anything he could say.",
    "'The wine program is an afterthought,' Chef Gordon observes. 'Tonight it should be a weapon.' He is correct.",
    "'Who trained this server?' Chef Gordon asks the air. The party sells harder to prevent the question being directed at them.",
    "Chef Gordon glances at the sales total. 'You're leaving $200 on the floor,' he says. He means this specifically and literally. The party finds the $200.",
  ]);
}

// ─── THE HEALTH INSPECTOR ──────────────────────────────────────────────────
// Nemesis NPC. Random scheduled appearance. Game pauses for inspection.

export function onHealthInspectorArrives() {
  return pick([
    '🚨 THE HEALTH INSPECTOR HAS ARRIVED! ALL VOIDS MUST STOP IMMEDIATELY! **5 CONSECUTIVE CLEAN CHECKS REQUIRED** to pass! The dungeon pauses for the inspection!',
    '🚨 UNANNOUNCED HEALTH INSPECTION! The party must demonstrate **5 tables in a row** with no voids, no comps. The inspector has a clipboard. The clipboard is full.',
    '🚨 THE HEALTH INSPECTOR APPEARS. The dungeon goes quiet. Every mob freezes. Even the final boss respects the inspection process. Standard: **5 clean checks.** No exceptions.',
    '🚨 HEALTH INSPECTION: INITIATED. The inspector enters with the quiet authority of someone who has shut down restaurants for lesser offenses. **5 clean checks to proceed.**',
  ]);
}

export function onHealthInspectorPass() {
  return pick([
    "✅ HEALTH INSPECTION: PASSED! The inspector nods once, makes a note, and departs. The dungeon resumes. The party has been validated by the most feared entity in the building.",
    "✅ CLEAN BILL OF HEALTH! 'Adequate,' the inspector says. This is the highest compliment the system offers. The dungeon breathes again.",
    "✅ PASSED! The Health Inspector stamps the clipboard APPROVED and vanishes. The mobs resume attacking. The party is almost relieved.",
    "✅ INSPECTION COMPLETE: SATISFACTORY. The inspector leaves an encouraging note about the void rate. This is unprecedented. The party is moved.",
  ]);
}

export function onHealthInspectorFail() {
  return pick([
    "❌ HEALTH INSPECTION: FAILED. A void during the inspection window. All enemies gain **+20% HP**. Try cleaner.",
    "❌ FAILED. The inspector notes the void with quiet precision. The party takes **30 damage** from the violation. 'I'll be back,' the inspector says.",
    "❌ VOID DURING INSPECTION. The clipboard marks it. The party suffers. Inspection restarts. **5 more clean checks required.**",
  ]);
}

// ─── THE REGULAR ───────────────────────────────────────────────────────────
// Friendly NPC. Rare appearance. Heals the party.

export function onTheRegularAppears() {
  return pick([
    "A familiar face in the dungeon. **The Regular** has arrived. 'I always sit here,' they say. They tip 25% and the party heals **20 HP**.",
    "**The Regular** materializes at a dungeon table. They order their usual without looking at the menu. The check is substantial. The tip is generous. Party heals **25 HP**.",
    "It's **The Regular**. They smile at the party. 'Same as always,' they say. The party heals **20 HP**. The Regular asks about the server who used to work here. That server is in the dungeon. Awkward.",
    "'Haven't seen you in here before,' The Regular says to the dungeon wall. This makes no sense but the party heals **15 HP** anyway. The Regular has that effect.",
  ]);
}

// ─── TAVERN OPENING ────────────────────────────────────────────────────────
// 5:00-5:15 PM opening cinematic.

export function onTavernOpening() {
  return pick([
    '*The heroes gather. The dungeon stirs somewhere below. Tonight, they face it together.*',
    '*Pre-shift meeting complete. Side work assigned. The dungeon begins at 5:15.*',
    '*The party assembles. Classes aligned. The dungeon awaits.*',
    '*QR codes generated. Players registered. The shift begins. The dungeon is ready.*',
    '*Tonight\'s quest is selected. The heroes know their roles. The customers do not know they are supporting characters in an adventure.*',
  ]);
}

// ─── SATURDAY RECORD WALL ──────────────────────────────────────────────────

export function onSaturdayRecordWall(recordDate) {
  const dateStr = recordDate ? `from ${recordDate}` : 'from the best Saturday on record';
  return pick([
    `🔒 IT'S SATURDAY NIGHT. The record wall stands. All-time high Saturday sales must be surpassed before the final boss awakens. History is the gate.`,
    `🔒 SATURDAY RECORD GATE: ACTIVE. The party must outsell the best Saturday this restaurant has ever had. The record ${dateStr} must fall.`,
    `🔒 The record ${dateStr} holds the boss door closed. Every table, every bottle, every dessert chips away at it. The record can fall.`,
  ]);
}

export function onSaturdayRecordBroken() {
  return pick([
    "🏆✨ THE RECORD IS BROKEN! New all-time Saturday high achieved! The boss door SHATTERS! THIS IS THE NIGHT THEY'LL TALK ABOUT!",
    "🏆✨ ALL-TIME HIGH: SURPASSED! The Saturday record falls! The final boss must now be faced! The restaurant has earned this moment!",
    "🏆✨ RECORD WALL DOWN! The party has written new history! ENTER THE BOSS ROOM! THIS IS LEGENDARY!",
  ]);
}

// ─── MINIBOSS INTRO / DEFEAT ───────────────────────────────────────────────

export function onMiniBossIntro(boss) {
  return boss.intro || `${boss.name} APPEARS! A powerful mid-dungeon challenge stands before the party!`;
}

export function onMiniBossVictory(boss) {
  return boss.victory || `${boss.name} is defeated! The dungeon grudgingly yields passage.`;
}

export function onMiniBossDefeat(boss) {
  return boss.defeat || `${boss.name} overwhelms the party. The cost was significant.`;
}
