// BOH role → D&D class mapping
// boh_partner_role values from CharacterBuilder drive class selection.
// 'none' is the catch-all for FOH/unmatched roles.

export const CLASSES = {
  line_cook: {
    name: 'Warrior',
    maxHp: 150,
    icon: '🛡️',
    description: 'Takes a beating so the party doesn\'t have to.',
    bonuses: {
      entree: 1.2,         // 20% bonus damage from entrée items
    },
  },
  sous_chef: {
    name: 'Mage',
    maxHp: 100,
    icon: '🔮',
    description: 'Fragile, but wine hits different through them.',
    bonuses: {
      wine: 3.0,           // 3× damage from wine/bottle items
      aoe: true,           // wine hits splash damage to mob
    },
  },
  dishwasher: {
    name: 'Cleric',
    maxHp: 110,
    icon: '✨',
    description: 'Void immune. Their desserts heal the whole party.',
    bonuses: {
      voidImmune: true,    // voids don't deal backfire damage
      dessertHeal: 2.0,    // dessert heals count double
    },
  },
  prep_cook: {
    name: 'Rogue',
    maxHp: 90,
    icon: '🗡️',
    description: 'Fast hands. Appetizers hit twice.',
    bonuses: {
      appetizer: 2.0,      // 2× damage from appetizer items
    },
  },
  expo: {
    name: 'Paladin',
    maxHp: 120,
    icon: '⚔️',
    description: 'Combo multiplier for the whole party.',
    bonuses: {
      comboMultiplier: 2.0, // combo bonus is doubled
    },
  },
  none: {
    name: 'Bard',
    maxHp: 100,
    icon: '🎵',
    description: 'No class bonus, but they\'re here for morale.',
    bonuses: {},
  },
};

export function getClass(bohRole) {
  return CLASSES[bohRole] || CLASSES.none;
}
