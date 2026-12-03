import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import './style.css';
import { createWeaponInstance, rollChestWeapon } from './data/weapons.js';
import { createBaseRunStats, xpRequiredForLevel, rollThreeUpgrades } from './data/upgrades.js';
import { AchievementStore } from './data/achievements.js';
import { SuburbWorld } from './world/SuburbWorld.js';
import { ZombieManager } from './entities/ZombieManager.js';
import { FirstPersonController } from './fps/FirstPersonController.js';
import { ViewmodelController } from './viewmodel/ViewmodelController.js';
import { SoundFX } from './audio/SoundFX.js';
import { CombatVFX } from './vfx/CombatVFX.js';

// --- DOM References ---
const canvas = document.getElementById('game-canvas');
const damageVignette = document.getElementById('damage-vignette');
const fadeCurtain = document.getElementById('fade-curtain');
const fpsHud = document.getElementById('fps-hud');
const crosshair = document.getElementById('crosshair');
const hitmarker = document.getElementById('hitmarker');
const worldPrompt = document.getElementById('world-prompt');

const hudHpText = document.getElementById('hud-hp-text');
const hudHpFill = document.getElementById('hud-hp-fill');
const hudStamFill = document.getElementById('hud-stam-fill');
const hudShelterPill = document.getElementById('hud-shelter-pill');
const hudLvlText = document.getElementById('hud-lvl-text');
const hudXpText = document.getElementById('hud-xp-text');
const hudXpFill = document.getElementById('hud-xp-fill');
const hudExtractDist = document.getElementById('hud-extract-dist');
const hudSlots = document.getElementById('hud-slots');

const ammoWeaponName = document.getElementById('ammo-weapon-name');
const ammoCurEl = document.getElementById('ammo-cur');
const ammoStatusEl = document.getElementById('ammo-status');

const achToast = document.getElementById('achievement-toast');
const toastTitle = document.getElementById('toast-title');
const toastDesc = document.getElementById('toast-desc');

const screenTitle = document.getElementById('screen-title');
const screenAchievements = document.getElementById('screen-achievements');
const screenPause = document.getElementById('screen-pause');
const screenChest = document.getElementById('screen-chest');
const screenLevelup = document.getElementById('screen-levelup');
const screenExtracted = document.getElementById('screen-extracted');
const screenOverrun = document.getElementById('screen-overrun');

const titleAchCount = document.getElementById('title-ach-count');
const achProgressLabel = document.getElementById('ach-progress-label');
const achGrid = document.getElementById('ach-grid');
const pauseHeading = document.getElementById('pause-heading');
const pauseSubtitle = document.getElementById('pause-subtitle');
const btnToTitle = document.getElementById('btn-to-title');
const btnResume = document.getElementById('btn-resume');

// --- Renderer & Full Sunbleached Suburbia World ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const worldScene = new THREE.Scene();
const worldCamera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1100);

// Subtle golden-hour UnrealBloom post-processing for AAA atmospheric pop
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(worldScene, worldCamera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.28, // Tasteful warm bloom strength
  0.55, // Radius
  0.84  // Only bright sun, chests, lamps, muzzle flashes, and glowing sights bloom
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const world = new SuburbWorld(worldScene, renderer);
const sfx = new SoundFX();
const fps = new FirstPersonController(worldCamera, canvas, world);
const combatVfx = new CombatVFX(worldScene, worldCamera, document.getElementById('vfx-overlay'));
const zombies = new ZombieManager(worldScene, world, sfx, combatVfx);
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;

// Starter weapon
let loadout = [createWeaponInstance('pistol', 'common'), null];
let activeSlot = 0;
const viewmodel = new ViewmodelController(sfx, renderer, loadout[0]);

// --- Persistent Achievements (only persistence across runs!) ---
let toastQueue = [];
let toastTimer = 0;

function showNextToast() {
  if (toastQueue.length === 0) {
    achToast.classList.add('is-hidden');
    return;
  }
  const item = toastQueue.shift();
  toastTitle.textContent = item.title;
  toastDesc.textContent = item.desc;
  achToast.classList.remove('is-hidden');
  toastTimer = 4.2;
  sfx.playAchievement();
}

const achievements = new AchievementStore((def) => {
  toastQueue.push(def);
  if (toastTimer <= 0) showNextToast();
  refreshAchievementsUI();
});

function refreshAchievementsUI() {
  const all = achievements.getAllWithStatus();
  const count = achievements.getUnlockedCount();
  titleAchCount.textContent = `${count} / ${all.length}`;
  achProgressLabel.textContent = `${count} of ${all.length} unlocked`;
  achGrid.innerHTML = all
    .map(
      (a) => `
      <div class="ach-card ${a.unlocked ? 'is-unlocked' : ''}">
        <h3>${a.title}</h3>
        <p>${a.desc}</p>
      </div>
    `
    )
    .join('');
}
refreshAchievementsUI();

// --- In-Run State (Fresh every run!) ---
let runStats = createBaseRunStats();
let upgradeStacks = {};
let playerHp = 100;
let level = 1;
let xp = 0;
let runTime = 0;
let kills = 0;
let headshots = 0;
let indoorKills = 0;
let chestsOpened = 0;
let droppedLowHp = false;
let killSpeedTimer = 0;
let hitmarkerTimer = 0;
let damageFlash = 0;
let activeChest = null;
let pendingChestWeapon = null;
let settingsReturnState = 'playing';
let confirmLeaveArmed = false;
let baseFov = 75;
let screenShake = 0;

// Helipad Holdout Finale + Extraction Flyover state
let holdoutActive = false;
let holdoutTimer = 35.0;
let rotorTick = 0;
let extractTimer = 0;
const EXTRACT_FLY_DURATION = 4.2;
let extractStartPos = new THREE.Vector3();

// Game State: 'title' | 'achievements' | 'playing' | 'paused' | 'chest' | 'levelup' | 'extracting' | 'extracted' | 'overrun'
let gameState = 'title';

function setState(next, lockPointer = false) {
  gameState = next;
  fps.setEnabled(next === 'playing');
  if (next !== 'playing') {
    viewmodel.setAiming(false);
    viewmodel.setTriggerHeld(false);
  }

  screenTitle.classList.toggle('is-hidden', next !== 'title');
  screenAchievements.classList.toggle('is-hidden', next !== 'achievements');
  screenPause.classList.toggle('is-hidden', next !== 'paused');
  screenChest.classList.toggle('is-hidden', next !== 'chest');
  screenLevelup.classList.toggle('is-hidden', next !== 'levelup');
  screenExtracted.classList.toggle('is-hidden', next !== 'extracted');
  screenOverrun.classList.toggle('is-hidden', next !== 'overrun');
  fpsHud.classList.toggle('is-hidden', next !== 'playing');

  if (next === 'playing' && lockPointer) {
    fps.requestLock();
  } else if (next !== 'playing') {
    fps.exitLock();
  }

  sfx.setAmbientIntensity(next === 'title' || next === 'extracted' || next === 'achievements');
}

fps.onLockChange = (locked) => {
  if (!locked && gameState === 'playing') {
    openPauseModal('playing');
  }
};

function openPauseModal(returnTo) {
  settingsReturnState = returnTo;
  confirmLeaveArmed = false;
  const fromTitle = returnTo === 'title';
  pauseHeading.textContent = fromTitle ? 'Settings' : 'Paused';
  pauseSubtitle.textContent = 'Sunbleached Valley';
  btnToTitle.textContent = 'Main menu';
  btnToTitle.classList.toggle('is-hidden', fromTitle);
  btnResume.textContent = fromTitle ? 'Done' : 'Resume';
  setState('paused', false);
}

// --- HUD Helpers ---
function renderWeaponSlots() {
  hudSlots.innerHTML = loadout
    .map((w, idx) => {
      if (!w) return '';
      const active = idx === activeSlot ? 'is-active' : '';
      return `
        <div class="w-slot ${active}" style="--slot-color:${w.rarityColor}">
          <div style="font-size:0.75rem;color:${w.rarityColor};font-weight:700;">${idx + 1} · ${w.rarityName}</div>
          <div class="w-slot-name">${w.name}</div>
        </div>
      `;
    })
    .join('');
}

function updateAmmoUI(cur, _max, reloading, weapon) {
  ammoCurEl.textContent = String(cur);
  ammoWeaponName.textContent = weapon.name;
  ammoWeaponName.style.color = weapon.rarityColor;
  ammoStatusEl.textContent = reloading ? 'Reloading...' : cur === 0 ? 'Empty' : '';
  renderWeaponSlots();
}

viewmodel.onAmmoChange = updateAmmoUI;

function updateVitalsUI() {
  const maxHp = runStats.maxHealth;
  hudHpText.textContent = `${Math.ceil(playerHp)} / ${maxHp}`;
  hudHpFill.style.width = `${Math.max(0, Math.min(100, (playerHp / maxHp) * 100))}%`;
  hudStamFill.style.width = `${Math.max(0, Math.min(100, fps.stamina))}%`;

  const req = xpRequiredForLevel(level);
  hudLvlText.textContent = `Level ${level}`;
  hudXpText.textContent = `${xp} / ${req} XP`;
  hudXpFill.style.width = `${Math.min(100, (xp / req) * 100)}%`;
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function renderRunStats(containerEl) {
  const activeW = loadout[activeSlot];
  containerEl.innerHTML = `
    <div class="stat-cell"><span class="stat-val">${formatTime(runTime)}</span><span class="stat-key">Time survived</span></div>
    <div class="stat-cell"><span class="stat-val">${kills}</span><span class="stat-key">Zombies eliminated</span></div>
    <div class="stat-cell"><span class="stat-val">${headshots}</span><span class="stat-key">Headshots</span></div>
    <div class="stat-cell"><span class="stat-val">${chestsOpened}</span><span class="stat-key">Chests looted</span></div>
    <div class="stat-cell"><span class="stat-val">Lvl ${level}</span><span class="stat-key">${activeW.rarityName} ${activeW.name}</span></div>
  `;
}

// --- Start Fresh Run (Zero meta-progression!) ---
function startNewRun(lockPointer = true) {
  fadeCurtain.style.opacity = '0';
  runStats = createBaseRunStats();
  upgradeStacks = {};
  playerHp = runStats.maxHealth;
  level = 1;
  xp = 0;
  runTime = 0;
  kills = 0;
  headshots = 0;
  indoorKills = 0;
  chestsOpened = 0;
  droppedLowHp = false;
  killSpeedTimer = 0;
  damageFlash = 0;
  activeChest = null;
  pendingChestWeapon = null;

  // Reset all chests & medkits in world
  world.chests.forEach((c) => {
    c.opened = false;
    c.lidPivot.rotation.x = 0;
    c.glow.visible = true;
  });
  world.medkits.forEach((m) => {
    m.taken = false;
    m.group.visible = true;
  });

  holdoutActive = false;
  holdoutTimer = 35.0;
  screenShake = 0;
  zombies.holdoutActive = false;

  // Reset helicopter high above the distant ridge (descends during the 35s holdout!)
  const ep = world.getExtractionPos();
  world.helicopter.root.position.set(ep.x, ep.y + 42, ep.z - 85);
  world.helicopter.root.rotation.set(0, 0, 0);

  // Fresh Common 9mm Sidearm
  loadout = [createWeaponInstance('pistol', 'common'), null];
  activeSlot = 0;
  viewmodel.equipWeapon(loadout[0], runStats);

  fps.reset();
  zombies.reset();
  updateVitalsUI();
  setState('playing', lockPointer);
}

// --- Combat & Hitscan ---
const raycaster = new THREE.Raycaster();
const shotDir = new THREE.Vector3();

function handleShotFired(weapon, adsBlend) {
  const spreadBase = THREE.MathUtils.lerp(weapon.spread, weapon.adsSpread, adsBlend) * runStats.spreadMult;
  const baseDmg = weapon.damage * runStats.damageMult;
  const hsMult = weapon.headshotMult + runStats.headshotBonus;
  const playerHouse = world.isInsideAnyHouse(fps.position.x, fps.position.z);

  let anyHit = false;
  let anyHead = false;

  // Approximate muzzle world origin for crisp 3D tracers
  const tracerStart = worldCamera.position
    .clone()
    .add(new THREE.Vector3(0.14, -0.10, -0.45).applyQuaternion(worldCamera.quaternion));

  // Real aim recoil + heavy blast micro-shake + muzzle smoke!
  const recoilScale = runStats.recoilMult * THREE.MathUtils.lerp(1.0, 0.55, adsBlend);
  fps.pitch = THREE.MathUtils.clamp(fps.pitch + weapon.recoilPitch * 0.0022 * recoilScale, -Math.PI * 0.46, Math.PI * 0.46);
  fps.yaw += (Math.random() - 0.5) * weapon.recoilPitch * 0.0012 * recoilScale;
  if (weapon.recoilPitch >= 6.0) screenShake = Math.min(0.45, screenShake + 0.16);
  combatVfx.spawnMuzzleSmoke(tracerStart);

  const onDeathExtra = (evt, pt) => {
    if (evt === 'bloater_blast') {
      combatVfx.spawnShockwave(pt, 0xff7722, 5.2);
      screenShake = Math.min(0.6, screenShake + 0.32);
      zombies.applyAoEDamage(pt, 5.2, 85, (kz) => onZombieKilled(kz, false, Boolean(playerHouse)));
      if (fps.position.distanceTo(pt) < 4.8) handlePlayerDamage(24);
    }
  };

  for (let p = 0; p < weapon.pellets; p++) {
    shotDir.set(0, 0, -1).applyQuaternion(worldCamera.quaternion);
    shotDir.x += (Math.random() - 0.5) * spreadBase * 2;
    shotDir.y += (Math.random() - 0.5) * spreadBase * 2;
    shotDir.z += (Math.random() - 0.5) * spreadBase * 2;
    shotDir.normalize();

    raycaster.set(worldCamera.position, shotDir);
    const hits = zombies.applyHitscan(
      raycaster, baseDmg, hsMult, weapon.pierce, weapon.range, runStats.frostSlow, onDeathExtra
    );

    const endPt = hits.length > 0
      ? hits[hits.length - 1].point
      : worldCamera.position.clone().addScaledVector(shotDir, Math.min(48, weapon.range));
    combatVfx.spawnTracer(tracerStart, endPt);

    for (const h of hits) {
      anyHit = true;
      if (h.isHead) anyHead = true;
      combatVfx.spawnImpactBurst(h.point, h.isHead);
      if (p === 0 || weapon.pellets === 1) {
        combatVfx.spawnDamageNumber(h.point, h.damage, h.isHead);
      }
      if (h.killed) {
        onZombieKilled(h.zombie, h.isHead, Boolean(playerHouse), h.point);
      }
    }
  }

  if (anyHit) {
    hitmarkerTimer = 0.14;
    hitmarker.classList.add('is-active');
    hitmarker.classList.toggle('is-head', anyHead);
    sfx.playHit(anyHead);
  }
}

function onZombieKilled(zombie, isHead, wasIndoors, hitPoint = null) {
  kills += 1;
  if (isHead) headshots += 1;
  if (wasIndoors) indoorKills += 1;

  // Build-defining synergy: Sunburst Crits (Explosive Headshots!)
  if (isHead && runStats.explosiveHeadshotDmg > 0 && hitPoint) {
    combatVfx.spawnShockwave(hitPoint, 0xffc447, 4.4);
    sfx.playExplosion();
    zombies.applyAoEDamage(hitPoint, 4.4, runStats.explosiveHeadshotDmg, (kz) => {
      kills += 1;
      xp += kz.def.xp;
    });
  }

  // Build-defining synergy: Static Arc every 3rd kill!
  if (runStats.chainArcDmg > 0 && kills % 3 === 0 && hitPoint) {
    combatVfx.spawnShockwave(hitPoint, 0x58c4ff, 5.0);
    zombies.applyAoEDamage(hitPoint, 5.0, runStats.chainArcDmg, (kz) => {
      kills += 1;
      xp += kz.def.xp;
    });
  }

  if (runStats.healOnKill > 0) {
    playerHp = Math.min(runStats.maxHealth, playerHp + runStats.healOnKill);
  }
  if (runStats.killSpeedBonus > 0) {
    killSpeedTimer = 2.0;
  }

  // Achievements checks
  if (kills === 1) achievements.unlock('first_blood');
  if (headshots >= 15) achievements.unlock('sharpshooter');
  if (indoorKills >= 15) achievements.unlock('house_defender');
  if (kills >= 75) achievements.unlock('horde_breaker');
  if (zombie.type === 'bruiser') achievements.unlock('bruiser_down');

  // Grant XP
  xp += zombie.def.xp;
  const req = xpRequiredForLevel(level);
  if (xp >= req) {
    xp -= req;
    level += 1;
    if (level >= 5) achievements.unlock('level_five');
    openLevelUpModal();
  }
  updateVitalsUI();
}

function handlePlayerDamage(amount) {
  if (gameState !== 'playing') return;
  const dmg = Math.max(1, Math.round(amount * runStats.damageTakenMult));
  playerHp = Math.max(0, playerHp - dmg);
  damageFlash = 0.85;
  screenShake = Math.min(0.55, screenShake + 0.22);
  sfx.playHurt();

  if (playerHp > 0 && playerHp < 20) droppedLowHp = true;
  updateVitalsUI();

  if (playerHp <= 0) {
    renderRunStats(document.getElementById('death-stats'));
    setState('overrun', false);
  }
}

// --- Level-Up Pick 1 of 3 ---
let levelUpUnlockAt = 0;

function openLevelUpModal() {
  const picks = rollThreeUpgrades(upgradeStacks);
  if (picks.length === 0) return;

  sfx.playLevelUp();
  document.getElementById('lvl-heading').textContent = `Level ${level}`;
  const container = document.getElementById('upgrade-cards');
  container.innerHTML = '';

  // Prevent the killing shot's click or a frantic follow-up click from auto-picking a card
  levelUpUnlockAt = performance.now() + 550;
  container.classList.add('is-arming');
  setTimeout(() => {
    container.classList.remove('is-arming');
  }, 550);

  const playerApi = {
    heal(amount) {
      playerHp = Math.min(runStats.maxHealth, playerHp + amount);
      if (droppedLowHp && playerHp >= 55) achievements.unlock('close_call');
    },
  };

  picks.forEach((upg) => {
    const cur = upgradeStacks[upg.id] || 0;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'upgrade-card';
    btn.innerHTML = `
      <div class="upgrade-tag">${upg.tag || 'Upgrade'}</div>
      <h3>${upg.name}</h3>
      <p>${upg.desc}</p>
      <div class="upgrade-rank">Rank ${cur + 1} of ${upg.maxStacks}</div>
    `;
    btn.addEventListener('click', () => {
      if (performance.now() < levelUpUnlockAt) return;
      upgradeStacks[upg.id] = cur + 1;
      upg.apply(runStats, playerApi);
      // Refresh active weapon clip/reload with new stats
      const clipMax = viewmodel.getEffectiveClip(runStats);
      if (loadout[activeSlot].ammo > clipMax) loadout[activeSlot].ammo = clipMax;
      updateAmmoUI(loadout[activeSlot].ammo, clipMax, viewmodel.isReloading, loadout[activeSlot]);
      updateVitalsUI();
      setState('playing', true);
    });
    container.appendChild(btn);
  });

  setState('levelup', false);
}

// --- Supply Chest Interaction ---
function findNearbyChest() {
  let best = null;
  let bestDist = 3.1;
  for (let i = 0; i < world.chests.length; i++) {
    const c = world.chests[i];
    if (c.opened) continue;
    const d = Math.hypot(fps.position.x - c.x, fps.position.z - c.z);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

function openChest(chest) {
  chest.opened = true;
  chest.lidPivot.rotation.x = -1.75;
  chest.glow.visible = false;
  chestsOpened += 1;
  sfx.playChestOpen();

  if (chestsOpened >= 5) achievements.unlock('chest_hunter');

  const rolled = rollChestWeapon(chest.zoneProgress, chest.isIndoor, runStats.luckBonus);
  if (rolled.rarityId === 'legendary') achievements.unlock('legendary_find');

  activeChest = chest;
  pendingChestWeapon = rolled;
  showChestModal(rolled);
}

function showChestModal(w) {
  const cur = loadout[activeSlot];
  const nameEl = document.getElementById('chest-weapon-name');
  const rarityEl = document.getElementById('chest-weapon-rarity');
  nameEl.textContent = w.name;
  nameEl.style.color = w.rarityColor;
  rarityEl.textContent = `${w.rarityName} · ${w.category}`;
  rarityEl.style.color = w.rarityColor;

  const fmtDelta = (diff, invert = false, suffix = '') => {
    if (Math.abs(diff) < 0.05) return '';
    const good = invert ? diff < 0 : diff > 0;
    const sign = diff > 0 ? '+' : '';
    const val = Number.isInteger(diff) ? diff : diff.toFixed(1);
    return `<span class="stat-delta ${good ? 'pos' : 'neg'}">${sign}${val}${suffix}</span>`;
  };

  const wDps = w.damage * w.pellets;
  const curDps = cur ? cur.damage * cur.pellets : wDps;

  document.getElementById('chest-stats').innerHTML = `
    <div class="stat-box"><div class="stat-box-val">${w.pellets > 1 ? `${w.damage}x${w.pellets}` : w.damage}${fmtDelta(wDps - curDps)}</div><div class="stat-box-key">Damage</div></div>
    <div class="stat-box"><div class="stat-box-val">${w.fireRate.toFixed(1)}/s${fmtDelta(w.fireRate - (cur ? cur.fireRate : w.fireRate))}</div><div class="stat-box-key">Fire rate</div></div>
    <div class="stat-box"><div class="stat-box-val">${w.clipSize} / &infin;${fmtDelta(w.clipSize - (cur ? cur.clipSize : w.clipSize))}</div><div class="stat-box-key">Clip size</div></div>
    <div class="stat-box"><div class="stat-box-val">${w.reloadTime}s${fmtDelta(w.reloadTime - (cur ? cur.reloadTime : w.reloadTime), true, 's')}</div><div class="stat-box-key">Reload</div></div>
  `;
  document.getElementById('chest-pros').textContent = w.pros;
  document.getElementById('chest-cons').textContent = w.cons;
  setState('chest', false);
}

document.getElementById('btn-chest-equip').addEventListener('click', () => {
  if (pendingChestWeapon) {
    const w = pendingChestWeapon;
    if (['rare', 'epic', 'legendary'].includes(w.rarityId)) {
      achievements.unlock('rare_find');
    }
    // Fill empty slot 2 first, otherwise replace active slot
    if (!loadout[1]) {
      loadout[1] = w;
      activeSlot = 1;
    } else {
      loadout[activeSlot] = w;
    }
    viewmodel.equipWeapon(loadout[activeSlot], runStats);
    pendingChestWeapon = null;
  }
  setState('playing', true);
});

document.getElementById('btn-chest-leave').addEventListener('click', () => {
  pendingChestWeapon = null;
  setState('playing', true);
});

function switchSlot(slotIdx) {
  if (gameState !== 'playing') return;
  if (slotIdx === activeSlot || !loadout[slotIdx]) return;
  activeSlot = slotIdx;
  viewmodel.equipWeapon(loadout[activeSlot], runStats);
}

// --- Extraction Helicopter Flyover → Fade to Black → End Screen ---
function beginExtractionSequence() {
  achievements.unlock('extracted');
  extractTimer = 0;
  extractStartPos.copy(world.helicopter.root.position);
  setState('extracting', false);
}

function updateExtractionFlyover(dt) {
  extractTimer += dt;
  const u = Math.min(1, extractTimer / EXTRACT_FLY_DURATION);
  const ease = u * u * (3 - 2 * u);

  // Helicopter lifts smoothly off the helipad and banks back over the golden pastel valley
  const heli = world.helicopter.root;
  heli.position.set(
    extractStartPos.x + Math.sin(ease * 1.4) * 18,
    extractStartPos.y + ease * 34,
    extractStartPos.z + ease * 85
  );
  heli.rotation.x = 0.16 * ease;
  heli.rotation.z = -0.18 * Math.sin(ease * Math.PI);

  // Scenic chase camera looking past the helicopter down the sunlit suburban rooftops
  worldCamera.position.set(
    heli.position.x + 12,
    heli.position.y + 6,
    heli.position.z - 16
  );
  worldCamera.lookAt(heli.position.x, heli.position.y - 2, heli.position.z + 24);
  world.updateFocus(heli.position, dt, performance.now() * 0.001);

  // Smooth fade to black in the final 1.2s of the flyover
  if (extractTimer >= EXTRACT_FLY_DURATION - 1.2) {
    fadeCurtain.style.opacity = '1';
  }

  if (extractTimer >= EXTRACT_FLY_DURATION) {
    renderRunStats(document.getElementById('exit-stats'));
    setState('extracted', false);
    // Lift curtain smoothly to reveal the golden-hour End Screen
    requestAnimationFrame(() => {
      fadeCurtain.style.opacity = '0';
    });
  }
}

// --- Menu & Input Wiring ---
document.getElementById('btn-play').addEventListener('click', () => startNewRun(true));
document.getElementById('btn-achievements').addEventListener('click', () => {
  refreshAchievementsUI();
  setState('achievements', false);
});
document.getElementById('btn-ach-back').addEventListener('click', () => setState('title', false));
document.getElementById('btn-title-settings').addEventListener('click', () => openPauseModal('title'));
btnResume.addEventListener('click', () => {
  if (settingsReturnState === 'title') setState('title', false);
  else setState('playing', true);
});
btnToTitle.addEventListener('click', () => {
  sfx.playUIClick();
  if (!confirmLeaveArmed) {
    confirmLeaveArmed = true;
    btnToTitle.textContent = 'Confirm leave run?';
    return;
  }
  confirmLeaveArmed = false;
  setState('title', false);
});

document.getElementById('btn-exit-again').addEventListener('click', () => startNewRun(true));
document.getElementById('btn-exit-menu').addEventListener('click', () => setState('title', false));
document.getElementById('btn-death-retry').addEventListener('click', () => startNewRun(true));
document.getElementById('btn-death-menu').addEventListener('click', () => setState('title', false));

canvas.addEventListener('mousedown', (e) => {
  if (gameState !== 'playing') return;
  if (!fps.isLocked) {
    fps.requestLock();
    return;
  }
  if (e.button === 0) {
    viewmodel.setTriggerHeld(true);
    viewmodel.tryFire(runStats, handleShotFired);
  } else if (e.button === 2) {
    viewmodel.setAiming(true);
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) viewmodel.setTriggerHeld(false);
  if (e.button === 2) viewmodel.setAiming(false);
});

window.addEventListener('contextmenu', (e) => {
  if (gameState === 'playing') e.preventDefault();
});

window.addEventListener('wheel', (e) => {
  if (gameState !== 'playing' || !loadout[1]) return;
  switchSlot(activeSlot === 0 ? 1 : 0);
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (gameState === 'playing') openPauseModal('playing');
    else if (gameState === 'paused') {
      if (settingsReturnState === 'title') setState('title', false);
      else setState('playing', true);
    } else if (gameState === 'achievements') {
      setState('title', false);
    } else if (gameState === 'chest') {
      pendingChestWeapon = null;
      setState('playing', true);
    }
    return;
  }

  if (gameState !== 'playing') return;

  if (e.code === 'KeyR') viewmodel.triggerReload(runStats);
  else if (e.code === 'KeyF') viewmodel.triggerInspect();
  else if (e.code === 'KeyV' || e.code === 'KeyQ') {
    if (fps.stamina >= 18 && viewmodel.triggerShove()) {
      fps.stamina = Math.max(0, fps.stamina - 18);
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(worldCamera.quaternion);
      fwd.y = 0;
      fwd.normalize();
      const shoved = zombies.applyMeleeShove(fps.position, fwd);
      sfx.playShove();
      if (shoved > 0) screenShake = Math.min(0.4, screenShake + 0.14);
    }
  }
  else if (e.code === 'Digit1') switchSlot(0);
  else if (e.code === 'Digit2') switchSlot(1);
  else if (e.code === 'KeyE') {
    const chest = findNearbyChest();
    if (chest) {
      openChest(chest);
    } else {
      const ep = world.getExtractionPos();
      if (Math.hypot(fps.position.x - ep.x, fps.position.z - ep.z) < 12.5 && !holdoutActive) {
        holdoutActive = true;
        holdoutTimer = 35.0;
        zombies.holdoutActive = true;
        sfx.playLevelUp();
      }
    }
  }
});

document.getElementById('vol-master').addEventListener('input', (e) => {
  sfx.setVolume(Number(e.target.value) / 100);
});

document.getElementById('vol-music').addEventListener('input', (e) => {
  sfx.setMusicVolume(Number(e.target.value) / 100);
});

document.getElementById('mouse-sens').addEventListener('input', (e) => {
  fps.mouseSensitivity = Number(e.target.value) * 0.0001;
});

document.getElementById('fov-slider').addEventListener('input', (e) => {
  baseFov = Number(e.target.value);
});

document.querySelectorAll('[data-bloom]').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('[data-bloom]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    bloomPass.enabled = tab.dataset.bloom === 'on';
  });
});

document.querySelectorAll('[data-shadow]').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('[data-shadow]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    world.setShadowQuality(tab.dataset.shadow);
  });
});

window.addEventListener('resize', () => {
  worldCamera.aspect = window.innerWidth / window.innerHeight;
  worldCamera.updateProjectionMatrix();
  viewmodel.onResize(window.innerWidth, window.innerHeight);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

function drawMinimap() {
  if (!minimapCtx) return;
  const ctx = minimapCtx;
  const W = minimapCanvas.width;
  const H = minimapCanvas.height;
  const cx = W / 2;
  const cy = H / 2;
  const scale = 1.65; // px per meter

  ctx.fillStyle = '#1e2822';
  ctx.fillRect(0, 0, W, H);

  const px = fps.position.x;
  const pz = fps.position.z;
  const cos = Math.cos(fps.yaw);
  const sin = Math.sin(fps.yaw);

  const toMap = (wx, wz) => {
    const dx = wx - px;
    const dz = wz - pz;
    // Rotate world into player-up heading space
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    return [cx + rx * scale, cy + rz * scale];
  };

  // Draw road ribbon
  ctx.strokeStyle = '#535861';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let dz = -60; dz <= 60; dz += 8) {
    const wz = pz + dz;
    const [mx, my] = toMap(world.getRoadX(wz), wz);
    if (dz === -60) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  }
  ctx.stroke();

  // Draw enterable houses (mint)
  ctx.fillStyle = '#72cfab';
  for (let i = 0; i < world.houses.length; i++) {
    const h = world.houses[i];
    if (Math.abs(h.centerZ - pz) > 65) continue;
    const [mx, my] = toMap(h.centerX, h.centerZ);
    ctx.fillRect(mx - 6, my - 6, 12, 12);
  }

  // Draw unlooted chests (gold)
  ctx.fillStyle = '#ffc447';
  for (let i = 0; i < world.chests.length; i++) {
    const c = world.chests[i];
    if (c.opened || Math.abs(c.z - pz) > 65) continue;
    const [mx, my] = toMap(c.x, c.z);
    ctx.beginPath();
    ctx.arc(mx, my, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw active zombies (coral)
  ctx.fillStyle = '#e65c4c';
  for (let i = 0; i < zombies.zombies.length; i++) {
    const z = zombies.zombies[i];
    if (!z.alive) continue;
    const [mx, my] = toMap(z.root.position.x, z.root.position.z);
    if (mx < 0 || mx > W || my < 0 || my > H) continue;
    ctx.beginPath();
    ctx.arc(mx, my, z.type === 'bruiser' ? 4.2 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Extraction direction blip clamped to minimap rim
  const ep = world.getExtractionPos();
  const [ex, ey] = toMap(ep.x, ep.z);
  const edx = ex - cx;
  const edy = ey - cy;
  const edist = Math.hypot(edx, edy);
  const maxR = W * 0.44;
  const bx = edist > maxR ? cx + (edx / edist) * maxR : ex;
  const by = edist > maxR ? cy + (edy / edist) * maxR : ey;
  ctx.fillStyle = '#ffb838';
  ctx.beginPath();
  ctx.arc(bx, by, 5, 0, Math.PI * 2);
  ctx.fill();

  // Player directional chevron at center
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 6);
  ctx.lineTo(cx + 4.5, cy + 5);
  ctx.lineTo(cx, cy + 2.5);
  ctx.lineTo(cx - 4.5, cy + 5);
  ctx.closePath();
  ctx.fill();
}

// --- Main Loop ---
const clock = new THREE.Clock();
let titleCamTime = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const nowSec = performance.now() * 0.001;

  // Achievement Toast Timer
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) showNextToast();
  }

  // Hitmarker & Damage Vignette fade
  if (hitmarkerTimer > 0) {
    hitmarkerTimer -= dt;
    if (hitmarkerTimer <= 0) hitmarker.classList.remove('is-active');
  }
  if (damageFlash > 0) {
    damageFlash = Math.max(0, damageFlash - dt * 2.2);
    damageVignette.style.opacity = String(damageFlash.toFixed(2));
  }

  if (gameState === 'title' || gameState === 'achievements' || (gameState === 'paused' && settingsReturnState === 'title')) {
    // Live animated golden-hour suburban avenue glide behind the Title Screen
    titleCamTime += dt * 0.12;
    const zPos = -32 - (Math.sin(titleCamTime) * 0.5 + 0.5) * 140;
    const rc = world.getRoadX(zPos);
    worldCamera.position.set(rc + Math.sin(titleCamTime * 0.7) * 3.2, 6.2, zPos + 20);
    worldCamera.lookAt(world.getRoadX(zPos - 48), 2.4, zPos - 48);
    world.updateFocus(worldCamera.position, dt, nowSec);
    composer.render();
    return;
  }

  if (gameState === 'extracting') {
    updateExtractionFlyover(dt);
    rotorTick -= dt;
    if (rotorTick <= 0) {
      rotorTick = 0.14;
      sfx.playRotorThump();
    }
    composer.render();
    return;
  }

  if (gameState === 'extracted') {
    // Live 3D Golden-Hour Helicopter Orbit over the valley behind the Extracted End Screen!
    titleCamTime += dt * 0.18;
    const heli = world.helicopter.root;
    const ep = world.getExtractionPos();
    heli.position.set(ep.x + Math.sin(titleCamTime) * 18, ep.y + 28, ep.z + 45 + Math.cos(titleCamTime) * 14);
    heli.rotation.set(0.08, titleCamTime + Math.PI * 0.5, -0.10);
    worldCamera.position.set(heli.position.x + 14, heli.position.y + 4, heli.position.z - 16);
    worldCamera.lookAt(heli.position.x, heli.position.y - 1, heli.position.z + 8);
    world.updateFocus(heli.position, dt, nowSec);
    composer.render();
    return;
  }

  if (gameState === 'playing') {
    runTime += dt;
    if (killSpeedTimer > 0) killSpeedTimer = Math.max(0, killSpeedTimer - dt);

    const activeWeapon = loadout[activeSlot];
    const speedMult =
      runStats.moveSpeedMult *
      activeWeapon.moveMult *
      (killSpeedTimer > 0 ? 1 + runStats.killSpeedBonus : 1);

    const moveState = fps.update(dt, viewmodel.isAiming, speedMult, runStats.staminaRegenMult);
    const playerHouse = world.isInsideAnyHouse(fps.position.x, fps.position.z);

    // Subtle world FOV response
    const targetFov = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(baseFov, baseFov + 6, viewmodel.sprintBlend),
      Math.max(48, baseFov - 15),
      viewmodel.adsBlend
    );
    if (Math.abs(worldCamera.fov - targetFov) > 0.02) {
      worldCamera.fov = THREE.MathUtils.lerp(worldCamera.fov, targetFov, 1 - Math.exp(-12 * dt));
      worldCamera.updateProjectionMatrix();
    }

    world.updateFocus(fps.position, dt, nowSec);
    zombies.update(dt, fps.position, worldCamera, playerHouse, handlePlayerDamage, runStats.frostSlow);
    viewmodel.update(dt, moveState, runStats, handleShotFired);
    combatVfx.update(dt);
    drawMinimap();

    if (viewmodel.cameraKickPitch > 0.0001) {
      worldCamera.rotation.x += viewmodel.cameraKickPitch;
    }

    // Decaying camera shake on heavy blasts & hits
    if (screenShake > 0.005) {
      worldCamera.rotation.z += (Math.random() - 0.5) * screenShake * 0.09;
      worldCamera.rotation.x += (Math.random() - 0.5) * screenShake * 0.06;
      screenShake = Math.max(0, screenShake - dt * 1.8);
    }

    // Walk-over Medkit pickup inside houses!
    for (let i = 0; i < world.medkits.length; i++) {
      const mk = world.medkits[i];
      if (!mk.taken && playerHp < runStats.maxHealth && Math.hypot(fps.position.x - mk.x, fps.position.z - mk.z) < 1.8) {
        mk.taken = true;
        mk.group.visible = false;
        playerHp = Math.min(runStats.maxHealth, playerHp + 40);
        if (droppedLowHp && playerHp >= 55) achievements.unlock('close_call');
        sfx.playHeal();
      }
    }

    // Halfway achievement
    if (world.getZoneProgress(fps.position.z) >= 0.5) {
      achievements.unlock('halfway');
    }

    // Extraction Bearing Compass & 35s Helipad Holdout Finale!
    const ep = world.getExtractionPos();
    const distExtract = Math.round(Math.hypot(fps.position.x - ep.x, fps.position.z - ep.z));
    const dirs = ['N', 'NW', 'W', 'SW', 'S', 'SE', 'E', 'NE'];
    const normYaw = ((fps.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const bearing = dirs[Math.round(normYaw / (Math.PI / 4)) % 8];

    hudShelterPill.classList.toggle('is-hidden', !playerHouse);

    // Trigger 35s Holdout automatically when stepping onto the helipad!
    if (distExtract < 10.5 && !holdoutActive) {
      holdoutActive = true;
      holdoutTimer = 35.0;
      zombies.holdoutActive = true;
      sfx.playLevelUp();
    }

    if (holdoutActive) {
      holdoutTimer = Math.max(0, holdoutTimer - dt);
      const frac = 1 - holdoutTimer / 35.0;
      // Rescue helicopter visibly descends toward the pad as countdown nears 0!
      world.helicopter.root.position.set(
        ep.x,
        ep.y + 0.6 + (1 - frac) * 40,
        ep.z - 2.5 - (1 - frac) * 80
      );
      rotorTick -= dt;
      if (rotorTick <= 0 && holdoutTimer < 22) {
        rotorTick = 0.16;
        sfx.playRotorThump();
      }
      hudExtractDist.textContent = `Hold the Helipad · Chopper Inbound ${Math.ceil(holdoutTimer)}s`;
      if (holdoutTimer <= 0 && distExtract < 14) {
        beginExtractionSequence();
      }
    } else {
      hudExtractDist.textContent = `${bearing} · Ridge Helipad · ${distExtract}m`;
    }

    const nearChest = findNearbyChest();
    if (holdoutActive && holdoutTimer <= 0) {
      worldPrompt.textContent = 'Board Extraction Helicopter';
      worldPrompt.classList.remove('is-hidden');
    } else if (nearChest) {
      worldPrompt.textContent = nearChest.isIndoor ? 'Open House Supply Chest' : 'Open Supply Chest';
      worldPrompt.classList.remove('is-hidden');
    } else {
      worldPrompt.classList.add('is-hidden');
    }

    const spread = 8 + moveState.normalizedSpeed * 7 + viewmodel.recoilZ * 170;
    crosshair.style.setProperty('--spread', `${spread.toFixed(1)}px`);
    crosshair.style.opacity = String(Math.max(0, 1 - viewmodel.adsBlend * 1.4));

    updateVitalsUI();
  }

  composer.render();
  // Only render first-person viewmodel hands when actually playing or paused (hide cleanly behind Chest & Level-Up modals!)
  if (gameState === 'playing' || gameState === 'paused') {
    viewmodel.render(renderer);
  }
}

// Optional ?screen=... query param for visual verification audit (default starts on Title Screen)
const previewScreen = new URLSearchParams(window.location.search).get('screen');
if (previewScreen === 'playing') {
  startNewRun(false);
} else if (previewScreen === 'park') {
  startNewRun(false);
  fps.position.set(world.getRoadX(-84) + 3, 2.2, -84);
  fps.yaw = -0.35;
  fps.syncCamera();
} else if (previewScreen === 'gas') {
  startNewRun(false);
  fps.position.set(world.getRoadX(-246) + 2, 2.2, -246);
  fps.yaw = 0.42;
  fps.syncCamera();
} else if (previewScreen === 'achievements') {
  setState('achievements', false);
} else if (previewScreen === 'chest') {
  startNewRun(false);
  showChestModal(createWeaponInstance('shotgun', 'legendary'));
} else if (previewScreen === 'levelup') {
  startNewRun(false);
  level = 2;
  openLevelUpModal();
} else if (previewScreen === 'extracted') {
  startNewRun(false);
  kills = 48;
  headshots = 19;
  chestsOpened = 7;
  runTime = 1420;
  renderRunStats(document.getElementById('exit-stats'));
  setState('extracted', false);
} else {
  setState('title', false);
}

animate();
