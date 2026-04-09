// Boss Raid — Mob Definitions
// 36 mobs covering all 10 quest themes.
//
// Weaknesses (item categories that deal extra damage):
//   entree, appetizer, dessert, drink, wine, cocktail, big_check, combo
// Strengths (heals enemy when these hit):
//   comp, void

export const MOBS = {

  // ─── OVERLAND COMMONS (appear in most quests) ─────────────────────────────

  goblin_server: {
    id: 'goblin_server',
    name: 'Goblin Server',
    emoji: '👺',
    hp: 20,
    flavor: 'Demands separate checks. Writes nothing down. Disappears for 10 minutes.',
    weaknesses: [],
    strengths: [],
    narrationHits: [
      '*The Goblin Server insists the kitchen "just made it wrong." It did not.*',
      '*It upsells nothing. Checks its phone.*',
      '*The Goblin Server aggressively suggests "anything is fine" when asked for a recommendation.*',
      '*It pre-buses before the table finishes. A war crime.*',
    ],
    narrationDefeat: 'The Goblin Server clocks out early and is never seen again. No one is surprised.',
  },

  mimic_booth: {
    id: 'mimic_booth',
    name: 'Mimic Booth',
    emoji: '🪑',
    hp: 50,
    flavor: 'Table 14 was a mimic all along. It has teeth now.',
    weaknesses: ['big_check'],
    strengths: [],
    narrationHits: [
      '*The Mimic Booth snaps at a passing server. The leather is warm.*',
      '*It wobbles dangerously — it was never bolted to the floor.*',
      '*Someone sat in it once. They are no longer with us.*',
      '*The Mimic Booth demands a high chair. It is unclear why.*',
    ],
    narrationDefeat: 'The Mimic Booth folds in on itself with a wet creak. Table 14 is now just a table. For now.',
  },

  wine_wraith: {
    id: 'wine_wraith',
    name: 'Wine Wraith',
    emoji: '👻',
    hp: 40,
    flavor: 'An ethereal sommelier whispering about terroir. It will not stop.',
    weaknesses: ['wine'],
    strengths: [],
    narrationHits: [
      "*The Wine Wraith rejects a perfectly good Cab Sav. 'Too rustic,' it hisses.*",
      '*It phases through your shield to critique the glass shape.*',
      "*'Did you taste the finish?' The Wine Wraith demands. No one answers.*",
      '*It compares everything to a 1987 Burgundy it once had in Paris.*',
    ],
    narrationDefeat: 'The Wine Wraith dissolves, muttering something about minerality. Peace at last.',
  },

  comp_demon: {
    id: 'comp_demon',
    name: 'Comp Demon',
    emoji: '😈',
    hp: 30,
    flavor: 'It feeds on comped meals and managerial weakness. Comps restore its HP.',
    weaknesses: ['entree'],
    strengths: ['comp'],
    narrationHits: [
      '*The Comp Demon files a complaint with corporate. Mid-battle.*',
      '*It claims the entree was "raw." It was not raw.*',
      "*'I know the owner.' The Comp Demon does not know the owner.*",
      '*It demands a full refund and a gift card. The audacity is staggering.*',
    ],
    narrationDefeat: 'The Comp Demon leaves a one-star review on the way out. But it is defeated, and that matters more.',
  },

  shadow_expediter: {
    id: 'shadow_expediter',
    name: 'Shadow Expediter',
    emoji: '🌑',
    hp: 25,
    flavor: 'Calls tickets from beyond the grave. Nothing comes up in order.',
    weaknesses: ['combo'],
    strengths: [],
    narrationHits: [
      "*'On the fly, TABLE SIX!' The Shadow Expediter calls into the void.*",
      '*It calls a ticket that was already rung. The line cooks curse.*',
      "*'Fire four salmon!' No salmon has been ordered.*",
      '*A ghostly hand slams the pass bell. Twelve times. Unnecessarily.*',
    ],
    narrationDefeat: "The Shadow Expediter dissipates mid-call. The ticket it was reading flutters to the floor. Table six never gets their salmon.",
  },

  rogue_busser: {
    id: 'rogue_busser',
    name: 'Rogue Busser',
    emoji: '💨',
    hp: 20,
    flavor: 'Cleared the table before they finished. Chaos incarnate.',
    weaknesses: ['appetizer'],
    strengths: [],
    narrationHits: [
      '*The Rogue Busser takes a plate. Someone was still eating from it.*',
      '*It spills a water pitcher. On purpose.*',
      '*The Rogue Busser rolls silverware during the rush. The noise is deafening.*',
      '*It makes meaningful eye contact while taking bread plates prematurely.*',
    ],
    narrationDefeat: 'The Rogue Busser is vanquished. The plate it was clearing clatters to the floor. Someone will step on it later.',
  },

  table_karen: {
    id: 'table_karen',
    name: 'Table Karen',
    emoji: '👩‍💼',
    hp: 35,
    flavor: '"I need to speak to the manager." The manager is also a monster.',
    weaknesses: ['big_check'],
    strengths: ['comp'],
    narrationHits: [
      "*'This is NOT what I ordered.' It is exactly what she ordered.*",
      '*Table Karen asks for the allergen menu. Then ignores it.*',
      "*She flags down a server who isn't hers. Three times.*",
      "*'I come here ALL the time.' She has been once, two years ago.*",
    ],
    narrationDefeat: "Table Karen storms out. She'll be back next week with her sister.",
  },

  // ─── KITCHEN / SAUCIER THEMED ─────────────────────────────────────────────

  mother_sauce_elemental: {
    id: 'mother_sauce_elemental',
    name: 'Mother Sauce Elemental',
    emoji: '🫕',
    hp: 45,
    flavor: 'The Béchamel has achieved sentience. It is furious. It may also be clumping.',
    weaknesses: ['wine'],
    strengths: ['void'],
    narrationHits: [
      '*The Mother Sauce Elemental thickens dangerously.*',
      '*It scalds everyone within reach. Classical technique.*',
      '*The reduction is... irreversible at this point.*',
      "*It blames the roux. The roux blames you.*",
    ],
    narrationDefeat: 'The Mother Sauce Elemental breaks and separates. A mercy killing. A culinary failure. Both.',
  },

  burned_garde_manger: {
    id: 'burned_garde_manger',
    name: 'Burned Garde Manger',
    emoji: '🧟',
    hp: 30,
    flavor: 'An undead prep cook covered in carbon. Still somehow on shift. Refuses overtime.',
    weaknesses: ['dessert'],
    strengths: [],
    narrationHits: [
      '*The Burned Garde Manger mis-cuts everything it touches.*',
      '*It portions in grams. The recipe is in cups. No one brought a scale.*',
      "*It reaches for the knife roll with charred hands. This won't end well.*",
      '*Still cold-plating. Still undead. Making the salads look great, actually.*',
    ],
    narrationDefeat: 'The Burned Garde Manger slumps over the prep table, finally done. The mise en place is somehow still organized.',
  },

  grease_sprite: {
    id: 'grease_sprite',
    name: 'Grease Sprite',
    emoji: '✨',
    hp: 15,
    flavor: 'A tiny sentient grease ball. Fast, oily, and completely irresponsible.',
    weaknesses: ['drink'],
    strengths: [],
    narrationHits: [
      '*The Grease Sprite makes the floor a liability.*',
      "*It flickers past your guard. You'll smell like the fryer for days.*",
      '*It leaves handprints on everything it touches.*',
      '*Fast. Annoying. Kind of adorable if you could stop sliding.*',
    ],
    narrationDefeat: 'The Grease Sprite splatters into the floor drain. Problem solved. The floor is still a slip hazard.',
  },

  sentient_fryer: {
    id: 'sentient_fryer',
    name: 'Sentient Fryer',
    emoji: '🍳',
    hp: 75,
    flavor: "Hasn't been cleaned since 2019. It is self-aware and it is angry.",
    weaknesses: ['drink'],
    strengths: [],
    narrationHits: [
      '*The Sentient Fryer spatters at 375°F. Everyone suffers.*',
      '*Its basket arm swings menacingly. Fully loaded.*',
      '*The oil is black. This machine has seen things.*',
      "*It begins calling its own tickets. 'BASKET UP. BASKET UP!'*",
      '*A cloud of acrid smoke erupts. The hood fan cannot keep up.*',
    ],
    narrationDefeat: 'The Sentient Fryer powers down with a death rattle. Maintenance has been called. They will not come.',
  },

  spice_golem: {
    id: 'spice_golem',
    name: 'Spice Golem',
    emoji: '🌶️',
    hp: 55,
    flavor: 'Animated from the spice rack. Mostly paprika. Dangerously flammable.',
    weaknesses: ['dessert', 'drink'],
    strengths: [],
    narrationHits: [
      '*The Spice Golem exhales cayenne. The whole party chokes.*',
      '*It flings cumin at range. Blinding. Aromatic.*',
      "*It won't tell you what's in it. It's proprietary.*",
      '*The turmeric arms leave stains that never come out.*',
      '*It grows a new hand from the bulk salt. Disconcerting.*',
    ],
    narrationDefeat: 'The Spice Golem collapses into a fragrant heap. The kitchen smells incredible and also horrible.',
  },

  rancid_hollandaise: {
    id: 'rancid_hollandaise',
    name: 'Rancid Hollandaise',
    emoji: '💛',
    hp: 40,
    flavor: 'Made on a Sunday. Never properly refrigerated. Still somehow being served.',
    weaknesses: ['wine'],
    strengths: [],
    narrationHits: [
      '*The Rancid Hollandaise separates further. This is a bad sign.*',
      '*It attacks with a warm emulsion. Corrosive.*',
      "*'It's broken,' says the Mage. 'It's always been broken,' says the Cleric.*",
      '*No one can agree on how this got here.*',
    ],
    narrationDefeat: "The Rancid Hollandaise is defeated. It never should have left the walk-in. Health code prevails.",
  },

  expired_inventory: {
    id: 'expired_inventory',
    name: 'Expired Inventory',
    emoji: '🦠',
    hp: 35,
    flavor: "Something from the walk-in. Don't ask what it is. Don't ask when it expires.",
    weaknesses: ['wine', 'combo'],
    strengths: [],
    narrationHits: [
      '*The Expired Inventory oozes toward the party. The smell arrives first.*',
      "*It's been in there since the previous management. No one claimed it.*",
      '*Whatever this was, it was once food. Now it is a threat.*',
      "*'First in, first out,' someone whispers. But it was never out.*",
    ],
    narrationDefeat: 'The Expired Inventory is contained. 86\'d, finally. A health inspector would have done this months ago.',
  },

  // ─── FEAST / DRAGON THEMED ────────────────────────────────────────────────

  tax_collector_wight: {
    id: 'tax_collector_wight',
    name: 'Tax Collector Wight',
    emoji: '💀',
    hp: 45,
    flavor: 'Demands tribute before the party may pass. Has a clipboard. The clipboard is cursed.',
    weaknesses: ['big_check'],
    strengths: [],
    narrationHits: [
      '*The Tax Collector Wight tallies your failures in a ledger of bone.*',
      '*It charges a "service fee" for existing.*',
      "*'This check doesn't add up.' It adds up perfectly.*",
      '*It produces additional forms. More forms. The forms multiply.*',
    ],
    narrationDefeat: 'The Tax Collector Wight dissolves, ledger and all. The party is audited anyway, next quarter.',
  },

  entitled_entourage: {
    id: 'entitled_entourage',
    name: 'Entitled Entourage',
    emoji: '🧑‍🤝‍🧑',
    hp: 60,
    flavor: "Twelve people. No reservation. Someone's 'kind of a big deal.'",
    weaknesses: ['entree'],
    strengths: ['comp'],
    narrationHits: [
      "*'Can we push some tables together?' There are no tables to push.*",
      '*One of them is vegan. One is carnivore. They are arguing.*',
      "*'We're on a time crunch.' They have been here ninety minutes.*",
      "*Someone leaves without ordering. Someone else orders for four.*",
    ],
    narrationDefeat: 'The Entitled Entourage disperses. The tip, split twelve ways, is $4.73. The gratuity saves everyone.',
  },

  the_critic: {
    id: 'the_critic',
    name: 'The Critic',
    emoji: '🧐',
    hp: 60,
    flavor: 'Notebook out. Camera ready. Every micro-expression recorded for posterity.',
    weaknesses: ['big_check', 'entree'],
    strengths: ['void'],
    narrationHits: [
      "*The Critic writes: 'Adequate.' This is the highest praise they dispense.*",
      '*A photo is taken. The light is unflattering. The food looks fine.*',
      "*'I've had better.' Somewhere. Once. They don't remember where.*",
      '*A note is made about the napkin fold. Unacceptable napkin fold.*',
    ],
    narrationDefeat: 'The Critic closes the notebook. They will give it three stars: "Shows promise, lacks soul." The team does not read Yelp.',
  },

  // ─── GHOST / EXPEDITOR THEMED ─────────────────────────────────────────────

  phantom_ticket: {
    id: 'phantom_ticket',
    name: 'Phantom Ticket',
    emoji: '🎫',
    hp: 20,
    flavor: 'A lost ticket. Somehow still on the wheel. The order was for table 7, which has been gone for hours.',
    weaknesses: ['combo'],
    strengths: [],
    narrationHits: [
      '*The Phantom Ticket flutters menacingly. No one claimed this order.*',
      '*It updates itself. The modifiers have changed. No one requested this.*',
      "*'86 it,' someone says. It cannot be 86'd. It persists.*",
      '*The Phantom Ticket is for a party of twelve that sat two years ago.*',
    ],
    narrationDefeat: 'The Phantom Ticket dissolves. The order has been voided from history. The kitchen breathes again.',
  },

  void_ghost: {
    id: 'void_ghost',
    name: 'Void Ghost',
    emoji: '🌀',
    hp: 35,
    flavor: 'Born from every voided order this week. It wears their pain.',
    weaknesses: ['entree'],
    strengths: ['void'],
    narrationHits: [
      '*The Void Ghost feeds on hesitation.*',
      "*It whispers the total of every comp this week. The number is substantial.*",
      '*Voiding an item makes it stronger. It grins.*',
      '*It phases out and reappears, larger. Another void somewhere on the floor.*',
    ],
    narrationDefeat: 'The Void Ghost screams and implodes. The voids are still on the books, but their spirit is gone.',
  },

  check_dropper: {
    id: 'check_dropper',
    name: 'Check Dropper',
    emoji: '📋',
    hp: 25,
    flavor: 'Has dropped every check it has ever carried. Will drop yours too.',
    weaknesses: ['big_check'],
    strengths: [],
    narrationHits: [
      "*The Check Dropper fumbles a payment presenter. The card scatters.*",
      '*It drops the stylus. Then the terminal. Then itself.*',
      "*It brings change to the wrong table. On purpose. No — just incompetent.*",
      '*The checks are face-up. The guests see the total. Chaos.*',
    ],
    narrationDefeat: 'The Check Dropper falls, dropping everything including the keys to the wine fridge. Someone will find those eventually.',
  },

  // ─── RECEIPT / TEMPLE THEMED ──────────────────────────────────────────────

  duplicate_receipt_specter: {
    id: 'duplicate_receipt_specter',
    name: 'Duplicate Receipt Specter',
    emoji: '👯',
    hp: 40,
    flavor: 'Appears as an exact copy of the last bill — same total, same items, same argument.',
    weaknesses: ['big_check'],
    strengths: ['void'],
    narrationHits: [
      '*Two specters flicker. One is real. Neither is helpful.*',
      "*'We already paid this.' You did not. It's a copy.*",
      '*The Duplicate Receipt Specter presents itself again. It looks slightly different. It is not.*',
      '*The totals don\'t match. They never match. This is its power.*',
    ],
    narrationDefeat: 'The Duplicate Receipt Specter reconciles itself and fades. The books finally balance.',
  },

  no_receipt_fiend: {
    id: 'no_receipt_fiend',
    name: 'No Receipt Fiend',
    emoji: '🧾',
    hp: 30,
    flavor: "Claims it already paid. It absolutely did not. It never does.",
    weaknesses: ['appetizer'],
    strengths: [],
    narrationHits: [
      "*'I gave you a hundred.' No hundred was given.*",
      "*It holds up an old receipt from another restaurant. 'This counts.'*",
      "*The No Receipt Fiend requests an itemized bill. Then disputes every item.*",
      "*'Keep the change.' There is no change. There is never change.*",
    ],
    narrationDefeat: 'The No Receipt Fiend is forced to pay. It does not leave a tip. It does leave a scathing review.',
  },

  // ─── HAPPY HOUR THEMED ────────────────────────────────────────────────────

  twoforone_demon: {
    id: 'twoforone_demon',
    name: '2-for-1 Demon',
    emoji: '👹',
    hp: 45,
    flavor: 'Comes in pairs. Hits twice. Leaves a 10% tip combined.',
    weaknesses: ['cocktail'],
    strengths: [],
    narrationHits: [
      '*The 2-for-1 Demon arrives with its twin. They order simultaneously.*',
      "*'Is happy hour still going?' The 2-for-1 Demon knows it ended 45 minutes ago.*",
      "*It asks for the happy hour menu. Then the regular menu. Then asks which is better.*",
      "*Two attacks at once. Neither hits hard. Both are annoying.*",
    ],
    narrationDefeat: 'One 2-for-1 Demon vanishes. The other lingers. Then it too departs, having requested to be validated.',
  },

  happy_hour_zombie: {
    id: 'happy_hour_zombie',
    name: 'Happy Hour Zombie',
    emoji: '🧟',
    hp: 25,
    flavor: 'Lurched in at 4:59 PM for happy hour pricing. Will not leave at 6.',
    weaknesses: ['entree'],
    strengths: [],
    narrationHits: [
      '*The Happy Hour Zombie asks for a third rail drink. At full speed.*',
      "*It extends its arms: 'Half price wings? Still?'*",
      "*'The board still says happy hour.' The board has not been updated. This is on the host.*",
      "*It sways gently. It has been here a long time.*",
    ],
    narrationDefeat: 'The Happy Hour Zombie shuffles out into the night. It will return next Tuesday at exactly 4:59 PM.',
  },

  bottomless_brunch_wraith: {
    id: 'bottomless_brunch_wraith',
    name: 'Bottomless Brunch Wraith',
    emoji: '🥂',
    hp: 50,
    flavor: 'Cannot be stopped. Can only be outlasted. It wants another mimosa.',
    weaknesses: ['wine'],
    strengths: ['comp'],
    narrationHits: [
      "*'Is this still bottomless?' The Bottomless Brunch Wraith has had six.*",
      '*It cannot be harmed by normal means. Only by running out of orange juice.*',
      "*'Can I get a Bloody Mary too?' No. That's not how this works.*",
      "*The Bottomless Brunch Wraith glows faintly. It is at peace. It wants more.*",
    ],
    narrationDefeat: "The Bottomless Brunch Wraith tips over, finally satisfied. The brunch shift ends. Everyone quits in their heart.",
  },

  // ─── WALK-IN LICH THEMED ──────────────────────────────────────────────────

  frost_prep: {
    id: 'frost_prep',
    name: 'Frost Prep',
    emoji: '🧊',
    hp: 45,
    flavor: 'Made of frozen mise en place. Slow, cold, relentless, and still technically on shift.',
    weaknesses: ['entree', 'dessert'],
    strengths: [],
    narrationHits: [
      "*The Frost Prep moves deliberately. Everything is cold-plated and correct.*",
      "*It portions ice-cold proteins with glacial precision.*",
      "*'The mise is ready,' the Frost Prep intones. 'It has been ready for years.'*",
      "*A frozen arm reaches for the party. Very slow. Still terrifying.*",
    ],
    narrationDefeat: 'The Frost Prep thaws. The mise en place runs. It was a beautiful setup, wasted.',
  },

  ice_shelf_elemental: {
    id: 'ice_shelf_elemental',
    name: 'Ice Shelf Elemental',
    emoji: '🌨️',
    hp: 35,
    flavor: 'Grows stronger on slow nights. The colder the pace, the colder it gets.',
    weaknesses: ['wine', 'entree'],
    strengths: [],
    narrationHits: [
      "*The Ice Shelf Elemental grows colder as the floor slows.*",
      "*Ice crystals form on the walk-in door. The party's breath mists.*",
      "*It reorganizes shelves with malicious efficiency.*",
      "*'Everything is labeled and dated,' the Elemental says. 'You are not prepared.'*",
    ],
    narrationDefeat: 'The Ice Shelf Elemental melts. The walk-in is finally a reasonable temperature. The door handle is still frozen though.',
  },

  // ─── CATERING / SIEGE THEMED ──────────────────────────────────────────────

  party_planner_banshee: {
    id: 'party_planner_banshee',
    name: 'Party Planner Banshee',
    emoji: '📣',
    hp: 40,
    flavor: 'Her wail imposes impossible deadlines. Bespoke centerpieces. Non-negotiable dietary restrictions.',
    weaknesses: ['combo', 'big_check'],
    strengths: [],
    narrationHits: [
      '*The Party Planner Banshee screams about the centerpieces. They are wrong.*',
      "*'The invoice said IVORY tablecloths.' These are CREAM. She can tell.*",
      "*The Banshee's wail adds 40 guests to the headcount at the last second.*",
      "*'Is there a bridal suite?' This is a restaurant. 'Can we make one?'*",
    ],
    narrationDefeat: 'The Party Planner Banshee retreats to renegotiate the contract. The event deposit is non-refundable.',
  },

  dietary_restriction_golem: {
    id: 'dietary_restriction_golem',
    name: 'Dietary Restriction Golem',
    emoji: '🚫',
    hp: 55,
    flavor: 'Gluten-free, dairy-free, nut-free, and completely free of reasonable compromise.',
    weaknesses: ['entree', 'appetizer'],
    strengths: ['void'],
    narrationHits: [
      "*'Is this gluten-free?' It is prepared in a kitchen that also uses gluten.*",
      "*The Dietary Restriction Golem adds another restriction mid-conversation.*",
      "*It cannot eat nightshades. Or legumes. Or joy.*",
      "*A modification is requested. The modification spawns three new restrictions.*",
    ],
    narrationDefeat: "The Dietary Restriction Golem finds one item it can eat. It orders it. The kitchen modifies it. It's fine. Everyone is fine.",
  },

  no_show_phantom: {
    id: 'no_show_phantom',
    name: 'No-Show Phantom',
    emoji: '👤',
    hp: 30,
    flavor: 'Reserved six weeks in advance. Confirmed twice. Gone without a word.',
    weaknesses: ['wine'],
    strengths: [],
    narrationHits: [
      "*The No-Show Phantom holds the best table in the house for 45 minutes.*",
      "*It called to say it was 'five minutes away' four times.*",
      "*The No-Show Phantom cannot be reached. Its voicemail is full.*",
      "*Its reservation lingers in the system. A ghost booking for a ghost party.*",
    ],
    narrationDefeat: 'The No-Show Phantom finally materializes — as a dispute on the credit card left for the reservation.',
  },

  // ─── BIRTHDAY WIGHT THEMED ────────────────────────────────────────────────

  birthday_table: {
    id: 'birthday_table',
    name: 'The Birthday Table',
    emoji: '🎂',
    hp: 50,
    flavor: 'Twelve people. One birthday. Infinite demands. Zero additional tips.',
    weaknesses: ['dessert'],
    strengths: ['comp'],
    narrationHits: [
      "*'Can you sing?' The Birthday Table wants the whole staff to sing.*",
      "*'We want separate checks.' Twelve. Separate. Checks.*",
      "*The Birthday Person doesn't actually want to be here. Only three of twelve do.*",
      "*It demands a candle. And a photo. And a free dessert. And a second free dessert.*",
    ],
    narrationDefeat: "The Birthday Table departs. The birthday person tips 30% out of personal guilt. The others do not.",
  },

  candle_lighting_specter: {
    id: 'candle_lighting_specter',
    name: 'Candle-Lighting Specter',
    emoji: '🕯️',
    hp: 35,
    flavor: 'Demands every dessert arrive ablaze. In a crowded dining room. During a rush.',
    weaknesses: ['dessert', 'wine'],
    strengths: [],
    narrationHits: [
      "*The Candle-Lighting Specter floats a lit candle toward the party.*",
      "*'It's someone's birthday!' It is always someone's birthday.*",
      "*The Specter dims the lights uninvited. The other guests are confused.*",
      "*It sings. Tunelessly. Loudly. The whole restaurant turns to look.*",
    ],
    narrationDefeat: 'The Candle-Lighting Specter is snuffed out. The birthday song fades. The dining room returns to normal. Everyone claps awkwardly.',
  },

  camper_troll: {
    id: 'camper_troll',
    name: 'Camper Troll',
    emoji: '🧌',
    hp: 65,
    flavor: 'Has been at table 9 for three hours. Ordered water. Made eye contact with your manager and smiled.',
    weaknesses: ['big_check'],
    strengths: ['comp'],
    narrationHits: [
      "*The Camper Troll asks for a refill. The fifth refill. Of water.*",
      "*It has spread its belongings across the table. And the adjacent chair. And the floor.*",
      "*'We're almost done,' the Camper Troll says. This is a lie.*",
      "*It orders dessert. The kitchen thought they were clear.*",
      "*The Camper Troll makes no move to leave. It may live here now.*",
    ],
    narrationDefeat: 'The Camper Troll finally stirs. Gathers its things. Leaves. The table is immediately sat with a four-top who order everything.',
  },

  // ─── VOLCANO / WINE THEMED ────────────────────────────────────────────────

  molten_cork: {
    id: 'molten_cork',
    name: 'Molten Cork',
    emoji: '🍾',
    hp: 30,
    flavor: 'A pressurized cork from a bottle forgotten in the cellar. Launches at pressure.',
    weaknesses: ['drink', 'wine'],
    strengths: [],
    narrationHits: [
      '*The Molten Cork ricochets off the ceiling at 40 mph. Everyone ducks.*',
      "*'Who opened a bottle in here?' No one did. It opened itself.*",
      '*Tiny fragments of sparkling projectile rain down on the party.*',
      '*The wine inside follows. Hot. Volcanic. Still, surprisingly, a decent vintage.*',
    ],
    narrationDefeat: 'The Molten Cork lands harmlessly in a bucket. The wine inside gets plated as a reduction. Waste not.',
  },

  tannin_wraith: {
    id: 'tannin_wraith',
    name: 'Tannin Wraith',
    emoji: '🍷',
    hp: 40,
    flavor: 'Heavy-bodied, full of bitterness. Very dry finish. Does not pair with anything.',
    weaknesses: ['wine'],
    strengths: ['void'],
    narrationHits: [
      '*The Tannin Wraith dries the mouth. The party loses speech for a moment.*',
      "*'Too tannic,' says everyone. The Tannin Wraith grows stronger.*",
      "*It pairs with nothing. It complements nothing. It is aggressive on the palate.*",
      "*The Tannin Wraith suggests you let it breathe. It breathes menacingly.*",
    ],
    narrationDefeat: 'The Tannin Wraith softens with age and is consumed. The finish is unexpectedly pleasant. Almost worth it.',
  },

  the_denier: {
    id: 'the_denier',
    name: 'The Denier',
    emoji: '🙅',
    hp: 30,
    flavor: 'Cannot accept substitutions. Cannot accept changes. Cannot accept reality.',
    weaknesses: ['cocktail'],
    strengths: ['void'],
    narrationHits: [
      "*'We don't do that here.' You do. It's on the menu.*",
      "*The Denier refuses the modification before it's finished being requested.*",
      "*'The menu says what the menu says.' The menu has three asterisks.*",
      "*It presents a policy. The policy is outdated. By years.*",
    ],
    narrationDefeat: 'The Denier is overcome. An exception is made. For once, just once, the answer is yes.',
  },

  the_landlord: {
    id: 'the_landlord',
    name: 'The Landlord',
    emoji: '🏠',
    hp: 80,
    flavor: 'Appears during the approach. Demands tribute. The building has a mold problem. He is aware.',
    weaknesses: ['big_check', 'entree'],
    strengths: ['comp'],
    narrationHits: [
      "*The Landlord produces an invoice. The invoice has tripled since last month.*",
      "*'Rent is due.' The rent was due three weeks ago. This is past due.*",
      "*It mentions upgrades to the HVAC system. It is unclear if this is a threat.*",
      "*The Landlord smiles. The smile does not reach its eyes.*",
      "*'The market demands it.' The market demands nothing. The Landlord demands it.*",
    ],
    narrationDefeat: 'The Landlord accepts the check. Reluctantly. Next month the rent goes up anyway.',
  },

};

// Weakness → damage multiplier applied on top of base
export const WEAKNESS_MULTIPLIER = 1.5;
// Strength → enemy heals this fraction of incoming damage instead of taking it
export const STRENGTH_REDUCTION = 0.5;

export function getMob(mobId) {
  return MOBS[mobId] || null;
}

export function getRandomMob(pool) {
  if (!pool || pool.length === 0) return null;
  const id = pool[Math.floor(Math.random() * pool.length)];
  return MOBS[id] || null;
}
