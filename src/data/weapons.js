// Weapon archetypes, rarities, pros/cons, and RNG loot roller

export const RARITIES = [
  { id: 'common',    name: 'Common',    color: '#b8c2cc', mult: 1.00, clipMult: 1.00, reloadMult: 1.00, weight: 46 },
  { id: 'uncommon',  name: 'Uncommon',  color: '#58d68d', mult: 1.18, clipMult: 1.10, reloadMult: 0.94, weight: 28 },
  { id: 'rare',      name: 'Rare',      color: '#4ea8ff', mult: 1.38, clipMult: 1.20, reloadMult: 0.88, weight: 15 },
  { id: 'epic',      name: 'Epic',      color: '#b96eff', mult: 1.62, clipMult: 1.30, reloadMult: 0.82, weight: 8  },
  { id: 'legendary', name: 'Legendary', color: '#ffb02e', mult: 1.92, clipMult: 1.45, reloadMult: 0.75, weight: 3  },
];

export const RARITY_MAP = Object.fromEntries(RARITIES.map((r) => [r.id, r]));

export const WEAPON_ARCHETYPES = [
  {
    id: 'pistol',
    name: '9mm Sidearm',
    category: 'Pistol',
    damage: 28,
    headshotMult: 2.1,
    fireRate: 5.6,       // shots/sec
    auto: false,
    clipSize: 12,
    reloadTime: 1.55,
    pellets: 1,
    spread: 0.012,
    adsSpread: 0.002,
    recoilPitch: 4.8,
    recoilZ: 1.3,
    range: 75,
    pierce: 1,
    moveMult: 1.0,
    soundProfile: 'pistol',
    pros: 'Fast reload, crisp accuracy, agile handling',
    cons: 'Modest per-shot punch against heavy bruisers',
  },
  {
    id: 'revolver',
    name: 'Dustbowl Magnum',
    category: 'Revolver',
    damage: 74,
    headshotMult: 2.5,
    fireRate: 2.1,
    auto: false,
    clipSize: 6,
    reloadTime: 2.05,
    pellets: 1,
    spread: 0.010,
    adsSpread: 0.001,
    recoilPitch: 8.6,
    recoilZ: 2.1,
    range: 95,
    pierce: 1,
    moveMult: 0.98,
    soundProfile: 'magnum',
    pros: 'Devastating headshots that drop bruisers fast',
    cons: 'Small 6-round cylinder and heavy kick',
  },
  {
    id: 'smg',
    name: 'Rattler SMG',
    category: 'SMG',
    damage: 18,
    headshotMult: 1.75,
    fireRate: 12.2,
    auto: true,
    clipSize: 28,
    reloadTime: 1.65,
    pellets: 1,
    spread: 0.032,
    adsSpread: 0.012,
    recoilPitch: 2.6,
    recoilZ: 0.85,
    range: 55,
    pierce: 1,
    moveMult: 1.03,
    soundProfile: 'smg',
    pros: 'Blistering full-auto rate and nimble movement',
    cons: 'Wide hipfire spread and lower range damage',
  },
  {
    id: 'shotgun',
    name: 'Porch Sweeper',
    category: 'Pump Shotgun',
    damage: 17,
    headshotMult: 1.65,
    fireRate: 1.25,
    auto: false,
    clipSize: 6,
    reloadTime: 2.15,
    pellets: 7,
    spread: 0.068,
    adsSpread: 0.044,
    recoilPitch: 9.2,
    recoilZ: 2.4,
    range: 34,
    pierce: 1,
    moveMult: 0.95,
    soundProfile: 'shotgun',
    pros: '7-pellet blast shreds doorway swarms instantly',
    cons: 'Short effective range and slower pump cadence',
  },
  {
    id: 'doublebarrel',
    name: 'Coach Sawed-Off',
    category: 'Double Barrel',
    damage: 19,
    headshotMult: 1.6,
    fireRate: 3.4,
    auto: false,
    clipSize: 2,
    reloadTime: 1.55,
    pellets: 9,
    spread: 0.088,
    adsSpread: 0.062,
    recoilPitch: 11.0,
    recoilZ: 2.8,
    range: 26,
    pierce: 1,
    moveMult: 1.02,
    soundProfile: 'shotgun',
    pros: '9-pellet close-quarters deletion in two rapid shots',
    cons: 'Only 2 shells before reloading, point-blank range',
  },
  {
    id: 'carbine',
    name: 'Ridge Carbine',
    category: 'Rifle',
    damage: 34,
    headshotMult: 2.1,
    fireRate: 6.8,
    auto: true,
    clipSize: 22,
    reloadTime: 1.9,
    pellets: 1,
    spread: 0.018,
    adsSpread: 0.003,
    recoilPitch: 3.9,
    recoilZ: 1.15,
    range: 110,
    pierce: 1,
    moveMult: 0.94,
    soundProfile: 'rifle',
    pros: 'Reliable automatic mid-range precision and punch',
    cons: 'Slightly heavier handling and longer reload',
  },
  {
    id: 'dmr',
    name: 'Overpass DMR',
    category: 'Marksman',
    damage: 62,
    headshotMult: 2.4,
    fireRate: 3.0,
    auto: false,
    clipSize: 10,
    reloadTime: 2.0,
    pellets: 1,
    spread: 0.008,
    adsSpread: 0.0008,
    recoilPitch: 6.4,
    recoilZ: 1.7,
    range: 140,
    pierce: 2,
    moveMult: 0.93,
    soundProfile: 'rifle',
    pros: 'Pierces 2 zombies in a line with surgical accuracy',
    cons: 'Slower cadence when surrounded up close',
  },
  {
    id: 'lmg',
    name: 'Cul-de-Sac SAW',
    category: 'LMG',
    damage: 27,
    headshotMult: 1.85,
    fireRate: 9.2,
    auto: true,
    clipSize: 45,
    reloadTime: 2.75,
    pellets: 1,
    spread: 0.036,
    adsSpread: 0.015,
    recoilPitch: 3.4,
    recoilZ: 1.0,
    range: 85,
    pierce: 1,
    moveMult: 0.87,
    soundProfile: 'rifle',
    pros: 'Massive 45-round drum melts outdoor hordes',
    cons: 'Heavy movement penalty and long drum reload',
  },
];

export const WEAPON_MAP = Object.fromEntries(WEAPON_ARCHETYPES.map((w) => [w.id, w]));

export function createWeaponInstance(archetypeId, rarityId = 'common') {
  const base = WEAPON_MAP[archetypeId] || WEAPON_ARCHETYPES[0];
  const rarity = RARITY_MAP[rarityId] || RARITIES[0];

  const damage = Math.round(base.damage * rarity.mult);
  const clipSize = Math.max(
    base.id === 'doublebarrel' ? 2 : base.clipSize,
    Math.round(base.clipSize * rarity.clipMult)
  );
  const reloadTime = Number((base.reloadTime * rarity.reloadMult).toFixed(2));

  return {
    uid: `${base.id}_${rarity.id}_${Math.random().toString(36).slice(2, 7)}`,
    archetypeId: base.id,
    name: base.name,
    category: base.category,
    rarityId: rarity.id,
    rarityName: rarity.name,
    rarityColor: rarity.color,
    damage,
    headshotMult: base.headshotMult,
    fireRate: base.fireRate,
    auto: base.auto,
    clipSize,
    ammo: clipSize,
    reloadTime,
    pellets: base.pellets,
    spread: base.spread,
    adsSpread: base.adsSpread,
    recoilPitch: base.recoilPitch,
    recoilZ: base.recoilZ,
    range: base.range,
    pierce: base.pierce,
    moveMult: base.moveMult,
    soundProfile: base.soundProfile,
    pros: base.pros,
    cons: base.cons,
  };
}

/**
 * Rolls a random weapon from a chest.
 * Indoor house chests and deeper zones boost higher-rarity odds cleanly.
 */
export function rollChestWeapon(zoneProgress = 0, isIndoor = false, luckBonus = 0) {
  const boost = zoneProgress * 0.65 + (isIndoor ? 0.35 : 0) + luckBonus;
  const weights = RARITIES.map((r, idx) => {
    if (idx === 0) return Math.max(10, r.weight - boost * 28);
    if (idx === 1) return Math.max(12, r.weight - boost * 6);
    if (idx === 2) return r.weight + boost * 14;
    if (idx === 3) return r.weight + boost * 12;
    return r.weight + boost * 8;
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  let chosenRarity = RARITIES[0].id;
  for (let i = 0; i < RARITIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      chosenRarity = RARITIES[i].id;
      break;
    }
  }

  // Filter out Common starter pistol in deeper zones so chests always feel exciting!
  const pool =
    zoneProgress > 0.22 && chosenRarity === 'common'
      ? WEAPON_ARCHETYPES.filter((w) => w.id !== 'pistol')
      : WEAPON_ARCHETYPES;
  const archetype = pool[Math.floor(Math.random() * pool.length)];
  return createWeaponInstance(archetype.id, chosenRarity);
}
