// Balanced in-run XP level-up upgrades (Pick 1 of 3) with build-defining synergies.
// Zero meta-progression outside runs.

export const UPGRADES = [
  {
    id: 'explosive_headshots',
    name: 'Sunburst Crits',
    tag: 'Synergy',
    desc: 'Headshot eliminations trigger a golden blast dealing 55 AoE damage to nearby zombies.',
    maxStacks: 3,
    apply(stats) { stats.explosiveHeadshotDmg += 55; },
  },
  {
    id: 'frost_rounds',
    name: 'Frostbite Rounds',
    tag: 'Control',
    desc: 'Bullets chill zombies, slowing their movement speed by 30% for 2.5 seconds.',
    maxStacks: 2,
    apply(stats) { stats.frostSlow = Math.min(0.5, stats.frostSlow + 0.30); },
  },
  {
    id: 'chain_arc',
    name: 'Static Arc',
    tag: 'Synergy',
    desc: 'Every 3rd elimination arcs 48 shock damage to 2 nearby zombies.',
    maxStacks: 3,
    apply(stats) { stats.chainArcDmg += 48; },
  },
  {
    id: 'hollow_points',
    name: 'Hollow Points',
    tag: 'Offense',
    desc: '+18% weapon damage across all firearms.',
    maxStacks: 5,
    apply(stats) { stats.damageMult += 0.18; },
  },
  {
    id: 'sleight_of_hand',
    name: 'Sleight of Hand',
    tag: 'Handling',
    desc: '+20% faster reload speed on all weapons.',
    maxStacks: 4,
    apply(stats) { stats.reloadSpeedMult += 0.20; },
  },
  {
    id: 'rapid_trigger',
    name: 'Hair Trigger',
    tag: 'Offense',
    desc: '+15% faster fire rate for every weapon.',
    maxStacks: 4,
    apply(stats) { stats.fireRateMult += 0.15; },
  },
  {
    id: 'headhunter',
    name: 'Headhunter',
    tag: 'Precision',
    desc: '+28% bonus headshot critical damage.',
    maxStacks: 4,
    apply(stats) { stats.headshotBonus += 0.28; },
  },
  {
    id: 'vitality',
    name: 'Trail Rations',
    tag: 'Survival',
    desc: '+25 max health and immediately restore 40 HP.',
    maxStacks: 5,
    apply(stats, player) {
      stats.maxHealth += 25;
      player.heal(40);
    },
  },
  {
    id: 'runners_lungs',
    name: 'Runner’s Lungs',
    tag: 'Mobility',
    desc: '+10% movement speed and +25% faster stamina recovery.',
    maxStacks: 4,
    apply(stats) {
      stats.moveSpeedMult += 0.10;
      stats.staminaRegenMult += 0.25;
    },
  },
  {
    id: 'extended_clips',
    name: 'Extended Clips',
    tag: 'Handling',
    desc: '+25% magazine capacity on all weapons.',
    maxStacks: 4,
    apply(stats) { stats.clipMult += 0.25; },
  },
  {
    id: 'steady_hands',
    name: 'Steady Hands',
    tag: 'Precision',
    desc: '-22% recoil kick and tighter bullet spread.',
    maxStacks: 3,
    apply(stats) {
      stats.recoilMult *= 0.78;
      stats.spreadMult *= 0.80;
    },
  },
  {
    id: 'adrenaline',
    name: 'Adrenaline Siphon',
    tag: 'Survival',
    desc: 'Every zombie elimination restores 4 HP.',
    maxStacks: 3,
    apply(stats) { stats.healOnKill += 4; },
  },
  {
    id: 'thick_jacket',
    name: 'Canvas Padding',
    tag: 'Defense',
    desc: 'Take 15% less damage from zombie attacks and acid.',
    maxStacks: 3,
    apply(stats) { stats.damageTakenMult *= 0.85; },
  },
  {
    id: 'lucky_find',
    name: 'Lucky Scavenger',
    tag: 'Loot',
    desc: 'Significantly improves Epic and Legendary chest odds.',
    maxStacks: 3,
    apply(stats) { stats.luckBonus += 0.30; },
  },
];

export function createBaseRunStats() {
  return {
    damageMult: 1.0,
    reloadSpeedMult: 1.0,
    fireRateMult: 1.0,
    headshotBonus: 0.0,
    maxHealth: 100,
    moveSpeedMult: 1.0,
    staminaRegenMult: 1.0,
    clipMult: 1.0,
    recoilMult: 1.0,
    spreadMult: 1.0,
    healOnKill: 0,
    damageTakenMult: 1.0,
    luckBonus: 0.0,
    killSpeedBonus: 0.0,
    explosiveHeadshotDmg: 0,
    frostSlow: 0,
    chainArcDmg: 0,
  };
}

export function xpRequiredForLevel(level) {
  return Math.round(70 + (level - 1) * 52 + Math.pow(level - 1, 1.42) * 16);
}

export function rollThreeUpgrades(stacksMap) {
  const eligible = UPGRADES.filter((u) => (stacksMap[u.id] || 0) < u.maxStacks);
  const pool = [...eligible];
  const picks = [];
  while (picks.length < 3 && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    picks.push(pool.splice(idx, 1)[0]);
  }
  return picks;
}
