import * as THREE from 'three';

const ZOMBIE_TYPES = {
  walker: {
    id: 'walker',
    hp: 72,
    speed: 3.5,
    damage: 11,
    xp: 24,
    scale: 1.0,
    skinColor: 0x899e7c,
    eyeColor: 0xffe478,
    attackRange: 1.85,
    attackCooldown: 1.05,
  },
  sprinter: {
    id: 'sprinter',
    hp: 56,
    speed: 8.1, // Fast enough to punish blind sprint-to-win!
    damage: 13,
    xp: 36,
    scale: 0.94,
    skinColor: 0x7e9478,
    eyeColor: 0xff9a42,
    attackRange: 1.80,
    attackCooldown: 0.82,
  },
  bruiser: {
    id: 'bruiser',
    hp: 250,
    speed: 3.1,
    damage: 25,
    xp: 82,
    scale: 1.40,
    skinColor: 0x6f8069,
    eyeColor: 0xff5a3d,
    attackRange: 2.25,
    attackCooldown: 1.35,
  },
  spitter: {
    id: 'spitter',
    hp: 64,
    speed: 4.1,
    damage: 10,
    xp: 48,
    scale: 0.96,
    skinColor: 0x6eb856,
    eyeColor: 0xaaff44,
    attackRange: 15.5,
    attackCooldown: 3.2,
  },
  bloater: {
    id: 'bloater',
    hp: 125,
    speed: 3.9,
    damage: 28,
    xp: 64,
    scale: 1.24,
    skinColor: 0xc49a52,
    eyeColor: 0xff7722,
    attackRange: 2.4,
    attackCooldown: 1.2,
  },
};

const SHIRT_COLORS = [0x9eb8c2, 0xc98878, 0xd4c385, 0x8ea387, 0xb8a390, 0x7d8a99];
const PANTS_COLORS = [0x47525e, 0x595248, 0x3d444d, 0x665c4f];

export class ZombieManager {
  constructor(scene, world, sfx, combatVfx) {
    this.scene = scene;
    this.world = world;
    this.sfx = sfx;
    this.vfx = combatVfx;

    this.zombies = [];
    this.hitMeshes = [];
    this.acidProjectiles = [];
    this.acidPuddles = [];

    this.geos = {
      head: new THREE.DodecahedronGeometry(0.24, 1),
      hair: new THREE.SphereGeometry(0.245, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
      brow: new THREE.BoxGeometry(0.30, 0.06, 0.10),
      eye: new THREE.SphereGeometry(0.036, 6, 6),
      torso: new THREE.CylinderGeometry(0.30, 0.23, 0.72, 8),
      bloaterBelly: new THREE.SphereGeometry(0.38, 10, 8),
      belt: new THREE.CylinderGeometry(0.245, 0.245, 0.10, 8),
      arm: new THREE.CapsuleGeometry(0.085, 0.46, 5, 8),
      leg: new THREE.CapsuleGeometry(0.105, 0.52, 5, 8),
      shoe: new THREE.BoxGeometry(0.18, 0.12, 0.28),
      hat: new THREE.CylinderGeometry(0.26, 0.28, 0.14, 8),
      acidGlob: new THREE.SphereGeometry(0.18, 8, 8),
      acidPuddle: new THREE.CylinderGeometry(1.7, 1.8, 0.06, 12),
    };

    this.acidMat = new THREE.MeshStandardMaterial({
      color: 0x8cff38,
      emissive: 0x5ce018,
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.85,
    });

    this.spawnTimer = 0;
    this.groanTimer = 2.0;
    this.anchorZ = world.startZ;
    this.lingerTime = 0;
    this.furthestZ = world.startZ;
    this.nextForwardWallZ = -28;
    this.pressure = 0;
    this.holdoutActive = false;
  }

  reset() {
    for (const z of this.zombies) this.scene.remove(z.root);
    for (const p of this.acidProjectiles) this.scene.remove(p.mesh);
    for (const pd of this.acidPuddles) this.scene.remove(pd.mesh);
    this.zombies = [];
    this.hitMeshes = [];
    this.acidProjectiles = [];
    this.acidPuddles = [];

    this.spawnTimer = 0.6;
    this.groanTimer = 2.0;
    this.anchorZ = this.world.startZ;
    this.lingerTime = 0;
    this.furthestZ = this.world.startZ;
    this.nextForwardWallZ = -28;
    this.pressure = 0;
    this.holdoutActive = false;

    this._spawnStreetCluster(-24, 5, 0.0);
    this._spawnStreetCluster(-52, 7, 0.08);
  }

  _buildHealthBar() {
    const grp = new THREE.Group();
    grp.position.set(0, 2.22, 0);
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x16181d, side: THREE.DoubleSide })
    );
    grp.add(bg);
    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xe65848, side: THREE.DoubleSide })
    );
    fill.position.z = 0.01;
    grp.add(fill);
    return { grp, fill };
  }

  _buildZombieMesh(typeDef, seed) {
    const root = new THREE.Group();
    const s = typeDef.scale;
    root.scale.set(s, s, s);

    const skinMat = new THREE.MeshStandardMaterial({
      color: typeDef.skinColor,
      emissive: typeDef.id === 'spitter' ? 0x1d4012 : 0x182116,
      emissiveIntensity: typeDef.id === 'spitter' ? 0.45 : 0.24,
      roughness: 0.80,
    });
    const shirtColor =
      typeDef.id === 'bruiser' ? 0xd98436 :
      typeDef.id === 'bloater' ? 0xd4a438 :
      typeDef.id === 'spitter' ? 0x3b6e44 :
      SHIRT_COLORS[seed % SHIRT_COLORS.length];

    const shirtMat = new THREE.MeshStandardMaterial({
      color: shirtColor,
      emissive: typeDef.id === 'bloater' ? 0x5c2c0a : 0x14161a,
      emissiveIntensity: typeDef.id === 'bloater' ? 0.55 : 0.18,
      roughness: 0.85,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: PANTS_COLORS[seed % PANTS_COLORS.length],
      roughness: 0.90,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: typeDef.id === 'bruiser' ? 0xf2bc38 : (seed % 2 === 0 ? 0x3b302a : 0x634b3b),
      roughness: 0.82,
    });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x2b2e34, roughness: 0.88 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: typeDef.eyeColor,
      emissive: typeDef.eyeColor,
      emissiveIntensity: 1.9,
    });

    const bodyParts = [];

    const leftLeg = new THREE.Mesh(this.geos.leg, pantsMat);
    leftLeg.position.set(-0.14, 0.38, 0);
    leftLeg.castShadow = true;
    root.add(leftLeg);
    const lShoe = new THREE.Mesh(this.geos.shoe, shoeMat);
    lShoe.position.set(0, -0.32, 0.05);
    leftLeg.add(lShoe);

    const rightLeg = new THREE.Mesh(this.geos.leg, pantsMat);
    rightLeg.position.set(0.14, 0.38, 0);
    rightLeg.castShadow = true;
    root.add(rightLeg);
    const rShoe = new THREE.Mesh(this.geos.shoe, shoeMat);
    rShoe.position.set(0, -0.32, 0.05);
    rightLeg.add(rShoe);

    const torso = new THREE.Mesh(this.geos.torso, shirtMat);
    torso.position.set(0, 1.08, 0);
    torso.scale.set(typeDef.id === 'bloater' ? 1.25 : 1.05, 1.0, typeDef.id === 'bloater' ? 1.15 : 0.72);
    torso.castShadow = true;
    torso.receiveShadow = true;
    root.add(torso);

    if (typeDef.id === 'bloater') {
      const belly = new THREE.Mesh(this.geos.bloaterBelly, shirtMat);
      belly.position.set(0, 1.02, 0.14);
      root.add(belly);
      bodyParts.push(belly);
    }

    const belt = new THREE.Mesh(this.geos.belt, shoeMat);
    belt.position.set(0, 0.74, 0);
    belt.scale.set(1.04, 1.0, 0.74);
    root.add(belt);
    bodyParts.push(torso, leftLeg, rightLeg);

    const leftArm = new THREE.Mesh(this.geos.arm, skinMat);
    leftArm.position.set(-0.36, 1.24, 0.22);
    leftArm.rotation.x = -1.25;
    leftArm.castShadow = true;
    root.add(leftArm);

    const rightArm = new THREE.Mesh(this.geos.arm, skinMat);
    rightArm.position.set(0.36, 1.24, 0.22);
    rightArm.rotation.x = -1.15;
    rightArm.castShadow = true;
    root.add(rightArm);

    const head = new THREE.Mesh(this.geos.head, skinMat);
    head.position.set(0, 1.66, 0.04);
    head.scale.set(0.95, 1.12, 0.98);
    head.castShadow = true;
    root.add(head);

    const hair = new THREE.Mesh(typeDef.id === 'bruiser' ? this.geos.hat : this.geos.hair, hairMat);
    hair.position.set(0, typeDef.id === 'bruiser' ? 0.14 : 0.04, -0.01);
    head.add(hair);

    const brow = new THREE.Mesh(this.geos.brow, skinMat);
    brow.position.set(0, 0.07, 0.20);
    head.add(brow);

    [-0.085, 0.085].forEach((ex) => {
      const eye = new THREE.Mesh(this.geos.eye, eyeMat);
      eye.position.set(ex, 0.02, 0.215);
      head.add(eye);
    });

    // Overhead HP bar for heavy Bruisers & Bloaters
    let hpBar = null;
    if (typeDef.id === 'bruiser' || typeDef.id === 'bloater') {
      hpBar = this._buildHealthBar();
      root.add(hpBar.grp);
    }

    return { root, head, torso, leftArm, rightArm, leftLeg, rightLeg, skinMat, shirtMat, bodyParts, hpBar };
  }

  spawnZombie(x, z, typeId = 'walker', zoneProgress = 0) {
    const def = ZOMBIE_TYPES[typeId] || ZOMBIE_TYPES.walker;
    const seed = Math.floor(Math.random() * 1000);
    const parts = this._buildZombieMesh(def, seed);
    const y = this.world.getGroundY(z);
    parts.root.position.set(x, y, z);
    this.scene.add(parts.root);

    const maxHp = Math.round(def.hp * (1 + zoneProgress * 0.65));

    const zombie = {
      type: def.id,
      def,
      maxHp,
      hp: maxHp,
      alive: true,
      deathTimer: 0,
      hitFlash: 0,
      staggerTimer: 0,
      frostTimer: 0,
      attackWindup: 0,
      attackTimer: 0.35 + Math.random() * 0.4,
      animPhase: Math.random() * Math.PI * 2,
      kbVelX: 0,
      kbVelZ: 0,
      radius: 0.48 * def.scale,
      ...parts,
    };

    parts.head.userData = { zombie, isHead: true };
    parts.bodyParts.forEach((m) => {
      m.userData = { zombie, isHead: false };
    });

    this.zombies.push(zombie);
    this._rebuildHitMeshes();
    return zombie;
  }

  _rebuildHitMeshes() {
    this.hitMeshes.length = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;
      this.hitMeshes.push(z.head, z.torso, z.leftLeg, z.rightLeg);
    }
  }

  _pickType(progress) {
    const r = Math.random();
    if (progress > 0.15 && r < 0.08 + progress * 0.12) return 'bruiser';
    if (progress > 0.10 && r < 0.17 + progress * 0.12) return 'bloater';
    if (progress > 0.08 && r < 0.27 + progress * 0.14) return 'spitter';
    if (r < 0.44 + progress * 0.22 + this.pressure * 0.18) return 'sprinter';
    return 'walker';
  }

  _spawnStreetCluster(centerZ, count, progress) {
    const rc = this.world.getRoadX(centerZ);
    for (let i = 0; i < count; i++) {
      const ox = (Math.random() - 0.5) * 14;
      const oz = (Math.random() - 0.5) * 16;
      const sz = Math.max(this.world.extractZ + 12, centerZ + oz);
      const sx = rc + ox;
      this.spawnZombie(sx, sz, this._pickType(progress), progress);
    }
  }

  damageZombie(z, dmg, dirX, dirZ, isHead = false, frostSlow = 0, onDeathExtra = null) {
    if (!z.alive) return false;
    z.hp -= dmg;
    z.hitFlash = 0.13;
    z.staggerTimer = isHead ? 0.24 : 0.12;
    if (frostSlow > 0) z.frostTimer = 2.5;

    // Smooth velocity knockback (zero teleporting!)
    const kbPower = isHead ? 5.2 : 3.0;
    z.kbVelX += dirX * kbPower;
    z.kbVelZ += dirZ * kbPower;

    if (z.hpBar) {
      const frac = Math.max(0, z.hp / z.maxHp);
      z.hpBar.fill.scale.x = Math.max(0.001, frac);
      z.hpBar.fill.position.x = -(1 - frac) * 0.43;
    }

    if (z.hp <= 0) {
      z.alive = false;
      z.deathTimer = 0;
      if (z.hpBar) z.hpBar.grp.visible = false;
      this._rebuildHitMeshes();

      // Bloater volatile chain-reaction explosion on death!
      if (z.type === 'bloater') {
        const pt = z.root.position.clone().add(new THREE.Vector3(0, 1.0, 0));
        if (this.vfx) this.vfx.spawnImpactBurst(pt, true);
        if (this.sfx) this.sfx.playExplosion();
        if (onDeathExtra) onDeathExtra('bloater_blast', pt);
      }
      return true;
    }
    return false;
  }

  applyHitscan(raycaster, baseDamage, headshotMult, pierce = 1, maxRange = 100, frostSlow = 0, onDeathExtra = null) {
    raycaster.far = maxRange;
    const hits = raycaster.intersectObjects(this.hitMeshes, false);
    const results = [];
    const hitSet = new Set();

    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      const info = h.object.userData;
      if (!info || !info.zombie || !info.zombie.alive) continue;
      if (hitSet.has(info.zombie)) continue;
      hitSet.add(info.zombie);

      const dmg = Math.round(baseDamage * (info.isHead ? headshotMult : 1.0));
      const killed = this.damageZombie(
        info.zombie,
        dmg,
        raycaster.ray.direction.x,
        raycaster.ray.direction.z,
        info.isHead,
        frostSlow,
        onDeathExtra
      );

      results.push({
        zombie: info.zombie,
        isHead: info.isHead,
        damage: dmg,
        killed,
        point: h.point,
      });

      if (results.length >= pierce) break;
    }
    return results;
  }

  /**
   * AoE damage helper for Explosive Headshots, Static Arc, and Bloater chain blasts!
   */
  applyAoEDamage(centerPos, radius, damage, onKill) {
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;
      const dx = z.root.position.x - centerPos.x;
      const dz = z.root.position.z - centerPos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.1 && d <= radius) {
        const nx = dx / d;
        const nz = dz / d;
        const killed = this.damageZombie(z, damage, nx * 1.4, nz * 1.4, false, 0);
        if (this.vfx) {
          this.vfx.spawnDamageNumber(z.root.position.clone().add(new THREE.Vector3(0, 1.5, 0)), damage, false);
        }
        if (killed && onKill) onKill(z);
      }
    }
  }

  /**
   * Left 4 Dead-style Quick Melee Shove: knocks back & staggers all zombies in a close cone!
   */
  applyMeleeShove(playerPos, forwardDir) {
    let shoved = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;
      const dx = z.root.position.x - playerPos.x;
      const dz = z.root.position.z - playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d < 3.4 && d > 0.05) {
        const nx = dx / d;
        const nz = dz / d;
        const dot = nx * forwardDir.x + nz * forwardDir.z;
        if (dot > 0.35) {
          z.kbVelX += nx * 13.5;
          z.kbVelZ += nz * 13.5;
          z.staggerTimer = 0.65;
          z.attackWindup = 0;
          shoved++;
        }
      }
    }
    return shoved;
  }

  _spawnAcidSpit(fromPos, targetPos) {
    const mesh = new THREE.Mesh(this.geos.acidGlob, this.acidMat);
    mesh.position.copy(fromPos);
    this.scene.add(mesh);
    const dx = targetPos.x - fromPos.x;
    const dz = targetPos.z - fromPos.z;
    const dist = Math.max(1, Math.hypot(dx, dz));
    const flightTime = Math.min(1.1, dist / 15);
    this.acidProjectiles.push({
      mesh,
      vel: new THREE.Vector3(dx / flightTime, 4.8, dz / flightTime),
      life: 2.2,
    });
  }

  _spawnAcidPuddle(x, z) {
    const y = this.world.getGroundY(z);
    const mesh = new THREE.Mesh(this.geos.acidPuddle, this.acidMat);
    mesh.position.set(x, y + 0.06, z);
    this.scene.add(mesh);
    this.acidPuddles.push({ mesh, x, z, life: 6.5, tick: 0 });
  }

  _resolveZombieCollisions(z) {
    const pos = z.root.position;
    const r = z.radius;
    const cols = this.world.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (pos.x + r > c.minX && pos.x - r < c.maxX && pos.z + r > c.minZ && pos.z - r < c.maxZ) {
        const pushLeft = pos.x + r - c.minX;
        const pushRight = c.maxX - (pos.x - r);
        const pushTop = pos.z + r - c.minZ;
        const pushBot = c.maxZ - (pos.z - r);
        const m = Math.min(pushLeft, pushRight, pushTop, pushBot);
        if (m === pushLeft) pos.x = c.minX - r;
        else if (m === pushRight) pos.x = c.maxX + r;
        else if (m === pushTop) pos.z = c.minZ - r;
        else pos.z = c.maxZ + r;
      }
    }
  }

  update(dt, playerPos, playerCamera, playerHouse, onPlayerDamage, frostSlowStat = 0) {
    const progress = this.world.getZoneProgress(playerPos.z);

    // Pacing Director
    if (this.holdoutActive) {
      this.pressure = 1.0;
    } else {
      if (Math.abs(playerPos.z - this.anchorZ) > 26) {
        this.anchorZ = playerPos.z;
        this.lingerTime = Math.max(0, this.lingerTime - 10);
      } else {
        this.lingerTime += dt;
      }
      this.pressure = THREE.MathUtils.clamp(this.lingerTime / 45, 0, 1);
    }

    if (playerPos.z < this.furthestZ) this.furthestZ = playerPos.z;
    while (this.furthestZ < this.nextForwardWallZ + 48 && this.nextForwardWallZ > this.world.extractZ + 20) {
      const wallCount = Math.round(7 + progress * 10);
      this._spawnStreetCluster(this.nextForwardWallZ, wallCount, this.world.getZoneProgress(this.nextForwardWallZ));
      this.nextForwardWallZ -= 36;
    }

    const aliveCount = this.zombies.reduce((acc, z) => acc + (z.alive ? 1 : 0), 0);
    const maxActive = this.holdoutActive ? 38 : Math.round(18 + progress * 14 + this.pressure * 14);
    const spawnInterval = this.holdoutActive ? 0.72 : Math.max(0.65, 2.7 - progress * 0.9 - this.pressure * 1.4);

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && aliveCount < maxActive) {
      this.spawnTimer = spawnInterval;
      let sx, sz;
      if (this.holdoutActive) {
        // Holdout Finale: waves surge up the ridge road toward the helipad!
        sz = this.world.extractZ + 24 + Math.random() * 18;
        sx = this.world.getRoadX(sz) + (Math.random() - 0.5) * 18;
      } else {
        const ahead = Math.random() < 0.72;
        const dist = 24 + Math.random() * 18;
        sz = THREE.MathUtils.clamp(
          playerPos.z + (ahead ? -dist : dist * 0.8),
          this.world.extractZ + 14,
          this.world.startZ - 4
        );
        sx = this.world.getRoadX(sz) + (Math.random() - 0.5) * 16;
      }
      this.spawnZombie(sx, sz, this._pickType(progress), progress);
    }

    // Spatialized ambient zombie groans
    this.groanTimer -= dt;
    if (this.groanTimer <= 0 && aliveCount > 0 && this.sfx) {
      this.groanTimer = 2.4 + Math.random() * 3.0;
      let nearest = null;
      let minD = 26;
      for (const z of this.zombies) {
        if (!z.alive) continue;
        const d = Math.hypot(z.root.position.x - playerPos.x, z.root.position.z - playerPos.z);
        if (d < minD) { minD = d; nearest = z; }
      }
      if (nearest) {
        const rel = nearest.root.position.clone().sub(playerPos);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(playerCamera.quaternion);
        const pan = THREE.MathUtils.clamp(rel.normalize().dot(right), -0.9, 0.9);
        this.sfx.playZombieGroan(pan, 1 - minD / 28, nearest.type === 'bruiser');
      }
    }

    // Update Acid Projectiles & Puddles
    for (let i = this.acidProjectiles.length - 1; i >= 0; i--) {
      const p = this.acidProjectiles[i];
      p.life -= dt;
      p.vel.y -= 12.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const gy = this.world.getGroundY(p.mesh.position.z);
      if (p.mesh.position.y <= gy + 0.15 || p.life <= 0) {
        this._spawnAcidPuddle(p.mesh.position.x, p.mesh.position.z);
        this.scene.remove(p.mesh);
        this.acidProjectiles.splice(i, 1);
      }
    }

    for (let i = this.acidPuddles.length - 1; i >= 0; i--) {
      const pd = this.acidPuddles[i];
      pd.life -= dt;
      if (pd.life <= 0) {
        this.scene.remove(pd.mesh);
        this.acidPuddles.splice(i, 1);
        continue;
      }
      pd.tick -= dt;
      if (pd.tick <= 0 && Math.hypot(playerPos.x - pd.x, playerPos.z - pd.z) < 1.85) {
        pd.tick = 0.55;
        if (onPlayerDamage) onPlayerDamage(7, null, new THREE.Vector3(pd.x, playerPos.y, pd.z));
      }
    }

    // Update Zombies
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];

      if (!z.alive) {
        z.deathTimer += dt;
        const fall = Math.min(1, z.deathTimer / 0.34);
        z.root.rotation.x = -fall * (Math.PI / 2);
        z.leftArm.rotation.z = -fall * 0.65;
        z.rightArm.rotation.z = fall * 0.65;
        z.root.position.y = this.world.getGroundY(z.root.position.z) + (1 - fall) * 0.15;
        if (z.deathTimer > 3.5) {
          this.scene.remove(z.root);
          this.zombies.splice(i, 1);
        }
        continue;
      }

      if (!this.holdoutActive && z.root.position.z > playerPos.z + 75) {
        this.scene.remove(z.root);
        this.zombies.splice(i, 1);
        this._rebuildHitMeshes();
        continue;
      }

      // Billboard overhead HP bar cleanly toward player camera
      if (z.hpBar && playerCamera) {
        z.hpBar.grp.lookAt(playerCamera.position);
      }

      // Frost slow & hit flash
      if (z.frostTimer > 0) z.frostTimer = Math.max(0, z.frostTimer - dt);
      if (z.hitFlash > 0) {
        z.hitFlash -= dt;
        z.skinMat.emissive.setHex(z.hitFlash > 0 ? 0x772814 : (z.frostTimer > 0 ? 0x1d4d6e : 0x182116));
      } else if (z.frostTimer > 0) {
        z.skinMat.emissive.setHex(0x1d4d6e);
      }

      // Apply smooth knockback velocity decay
      if (Math.abs(z.kbVelX) > 0.05 || Math.abs(z.kbVelZ) > 0.05) {
        z.root.position.x += z.kbVelX * dt;
        z.root.position.z += z.kbVelZ * dt;
        const damp = Math.exp(-10 * dt);
        z.kbVelX *= damp;
        z.kbVelZ *= damp;
      }

      // Stagger recoil pose
      if (z.staggerTimer > 0) {
        z.staggerTimer -= dt;
        z.torso.rotation.x = -0.35 * (z.staggerTimer / 0.25);
        this._resolveZombieCollisions(z);
        z.root.position.y = this.world.getGroundY(z.root.position.z);
        continue;
      } else {
        z.torso.rotation.x = THREE.MathUtils.lerp(z.torso.rotation.x, z.type === 'sprinter' ? 0.28 : 0.05, 10 * dt);
      }

      // Doorway-aware steering
      let targetX = playerPos.x;
      let targetZ = playerPos.z;
      if (playerHouse) {
        const zInHouse = this.world.isInsideAnyHouse(z.root.position.x, z.root.position.z);
        if (!zInHouse || zInHouse.id !== playerHouse.id) {
          const distDoor = Math.hypot(playerHouse.doorX - z.root.position.x, playerHouse.doorZ - z.root.position.z);
          if (distDoor > 1.35) {
            targetX = playerHouse.doorX;
            targetZ = playerHouse.doorZ;
          }
        }
      }

      const dx = targetX - z.root.position.x;
      const dz = targetZ - z.root.position.z;
      const dist = Math.hypot(dx, dz);
      const distToPlayer = Math.hypot(playerPos.x - z.root.position.x, playerPos.z - z.root.position.z);

      if (dist > 0.1) {
        const nx = dx / dist;
        const nz = dz / dist;

        let sepX = 0;
        let sepZ = 0;
        for (let j = 0; j < this.zombies.length; j++) {
          if (i === j || !this.zombies[j].alive) continue;
          const oz = this.zombies[j];
          const sdx = z.root.position.x - oz.root.position.x;
          const sdz = z.root.position.z - oz.root.position.z;
          const sd2 = sdx * sdx + sdz * sdz;
          const minSep = z.radius + oz.radius + 0.18;
          if (sd2 > 0.0001 && sd2 < minSep * minSep) {
            const sd = Math.sqrt(sd2);
            const push = (minSep - sd) / minSep;
            sepX += (sdx / sd) * push * 2.2;
            sepZ += (sdz / sd) * push * 2.2;
          }
        }

        const stopRange = z.type === 'spitter' ? 11.5 : z.def.attackRange * 0.85;
        if (distToPlayer > stopRange) {
          const chillMult = z.frostTimer > 0 ? (1 - Math.max(0.28, frostSlowStat)) : 1.0;
          const moveSpeed = z.def.speed * (1 + this.pressure * 0.14) * chillMult;
          z.root.position.x += (nx * moveSpeed + sepX) * dt;
          z.root.position.z += (nz * moveSpeed + sepZ) * dt;
        }
        z.root.rotation.y = Math.atan2(nx, nz);
      }

      this._resolveZombieCollisions(z);
      z.root.position.y = this.world.getGroundY(z.root.position.z);

      // Gait & Telegraphed Attack Lunge Animation
      z.animPhase += dt * (z.type === 'sprinter' ? 13.5 : 6.8);
      const swing = Math.sin(z.animPhase) * (z.type === 'sprinter' ? 0.68 : 0.42);
      z.leftLeg.rotation.x = swing;
      z.rightLeg.rotation.x = -swing;

      if (z.attackTimer > 0) z.attackTimer -= dt;

      if (z.attackWindup > 0) {
        z.attackWindup -= dt;
        // Dramatic overhead arm swipe lunge!
        const w = 1 - z.attackWindup / 0.28;
        z.leftArm.rotation.x = -2.4 + w * 1.9;
        z.rightArm.rotation.x = -2.4 + w * 1.9;
        if (z.attackWindup <= 0) {
          if (z.type === 'spitter') {
            this._spawnAcidSpit(z.root.position.clone().add(new THREE.Vector3(0, 1.5, 0)), playerPos);
          } else if (distToPlayer <= z.def.attackRange + 0.55 && onPlayerDamage) {
            onPlayerDamage(z.def.damage, z, z.root.position);
          }
        }
      } else {
        z.leftArm.rotation.x = -1.25 + swing * 0.35;
        z.rightArm.rotation.x = -1.15 - swing * 0.35;
        if (distToPlayer <= z.def.attackRange && z.attackTimer <= 0) {
          z.attackTimer = z.def.attackCooldown;
          z.attackWindup = 0.28; // Clear visual lunge telegraph before hit lands!
        }
      }
    }
  }
}
