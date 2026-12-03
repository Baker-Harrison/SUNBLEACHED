import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWeaponViewmodel } from './WeaponModelFactory.js';
import { ArmsRig } from './ArmsRig.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class ViewmodelController {
  constructor(sfx, renderer, initialWeapon) {
    this.sfx = sfx;

    this.scene = new THREE.Scene();
    if (renderer) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = 0.62;
      pmrem.dispose();
    }

    this.camera = new THREE.PerspectiveCamera(
      64,
      window.innerWidth / window.innerHeight,
      0.01,
      10
    );
    this.camera.position.set(0, 0, 0);

    const hemi = new THREE.HemisphereLight(0xffe9c8, 0x9c8c7a, 0.92);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 1.3);
    keyLight.position.set(-1.8, 2.6, 1.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xeef4ff, 0.55);
    rimLight.position.set(1.8, 1.4, -1.8);
    this.scene.add(rimLight);

    this.weaponPivot = new THREE.Group();
    this.scene.add(this.weaponPivot);

    // Mount initial weapon + our AAA ArmsRig
    this.weapon = initialWeapon;
    this.pistol = createWeaponViewmodel(initialWeapon);
    this.weaponPivot.add(this.pistol.root);

    this.armsAnchor = new THREE.Group();
    this.weaponPivot.add(this.armsAnchor);
    this.arms = new ArmsRig(this.armsAnchor);
    this.arms.attachArmsToScene(this.scene);

    // State
    this.fireCooldown = 0;
    this.isAiming = false;
    this.isTriggerHeld = false;
    this.adsBlend = 0;
    this.sprintBlend = 0;
    this.drawProgress = 0;
    this.isDrawing = true;

    this.isReloading = false;
    this.reloadTime = 0;
    this.reloadDuration = initialWeapon.reloadTime;
    this._reloadFlags = { magOut: false, magIn: false, rack: false };

    this.isInspecting = false;
    this.inspectTime = 0;
    this.inspectDuration = 2.2;

    this.shoveTimer = 0;
    this.shoveDuration = 0.34;
    this.leftGripOffset = new THREE.Vector3(0, 0, 0);

    this.time = 0;
    this.bobPhase = 0;
    this.lastStepHalf = 0;

    this.swayX = 0;
    this.swayY = 0;
    this.strafeTilt = 0;
    this.landDip = 0;
    this.landVel = 0;

    this.recoilZ = 0;
    this.recoilZVel = 0;
    this.recoilPitch = 0;
    this.recoilPitchVel = 0;
    this.recoilRoll = 0;
    this.recoilRollVel = 0;
    this.slideOffset = 0;
    this.muzzleFlashTimer = 0;
    this.triggerPull = 0;
    this.hammerCock = 0;
    this.cameraKickPitch = 0;

    // Flying brass casings
    this.shells = [];
    this._shellGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.019, 8);
    this._shellGeo.rotateX(Math.PI / 2);
    this._shellMat = new THREE.MeshStandardMaterial({ color: 0xdcb252, roughness: 0.28, metalness: 0.88 });

    this.hipPos = new THREE.Vector3(0.115, -0.118, -0.475);
    this.hipRot = new THREE.Euler(0.025, 0.14, -0.045);

    this.adsPos = new THREE.Vector3(0.0, -this.pistol.getSightLineY(), -0.34);
    this.adsRot = new THREE.Euler(0, 0, 0);

    this.sprintPos = new THREE.Vector3(0.055, -0.185, -0.41);
    this.sprintRot = new THREE.Euler(-0.26, 0.52, 0.24);

    this._curPos = new THREE.Vector3();
    this._curRot = new THREE.Euler();
    this._tmpVec = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();

    // Initialize transform immediately so frame 0 is never at origin
    this.weaponPivot.position.copy(this.hipPos);
    this.weaponPivot.rotation.copy(this.hipRot);
    this.weaponPivot.updateMatrixWorld(true);
    this.arms.updateArms();
  }

  getEffectiveClip(runStats) {
    if (!this.weapon) return 12;
    const mult = runStats ? runStats.clipMult : 1;
    if (this.weapon.archetypeId === 'doublebarrel') return 2;
    return Math.max(2, Math.round(this.weapon.clipSize * mult));
  }

  equipWeapon(weaponInstance, runStats) {
    this.weapon = weaponInstance;
    if (this.pistol && this.pistol.root) {
      this.weaponPivot.remove(this.pistol.root);
    }
    this.pistol = createWeaponViewmodel(weaponInstance);
    this.weaponPivot.add(this.pistol.root);

    this.adsPos.set(0.0, -this.pistol.getSightLineY(), -0.34);
    this.reloadDuration = weaponInstance.reloadTime / (runStats ? runStats.reloadSpeedMult : 1);

    // Adaptive two-handed support grip: long guns move the left hand forward onto the forend/handguard!
    const longGuns = ['shotgun', 'carbine', 'dmr', 'lmg', 'doublebarrel', 'smg'];
    if (longGuns.includes(weaponInstance.archetypeId)) {
      const fwd =
        weaponInstance.archetypeId === 'shotgun' ? -0.18 :
        weaponInstance.archetypeId === 'lmg' ? -0.19 :
        weaponInstance.archetypeId === 'dmr' ? -0.18 :
        weaponInstance.archetypeId === 'carbine' ? -0.16 :
        weaponInstance.archetypeId === 'doublebarrel' ? -0.12 : -0.09;
      this.leftGripOffset.set(0.014, 0.032, fwd);
    } else {
      this.leftGripOffset.set(0, 0, 0);
    }

    this.triggerDraw();
    if (this.onAmmoChange) {
      this.onAmmoChange(this.weapon.ammo, this.getEffectiveClip(runStats), false, this.weapon);
    }
  }

  onResize(width, height) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  triggerDraw() {
    this.isDrawing = true;
    this.drawProgress = 0;
    this.isReloading = false;
    this.isInspecting = false;
    this.isAiming = false;
    this.adsBlend = 0;
    this.sprintBlend = 0;
    this.fireCooldown = 0.12;
  }

  setAiming(aiming) {
    this.isAiming = aiming && !this.isReloading && !this.isDrawing;
    if (this.isAiming) this.isInspecting = false;
  }

  setTriggerHeld(held) {
    this.isTriggerHeld = held;
  }

  tryFire(runStats, onShotFired) {
    if (this.isDrawing || this.isReloading || this.fireCooldown > 0) return false;
    this.isInspecting = false;

    const clipMax = this.getEffectiveClip(runStats);
    if (this.weapon.ammo <= 0) {
      this.fireCooldown = 0.22;
      this.triggerPull = 1.0;
      if (this.sfx) this.sfx.playDryFire();
      // Auto-reload smoothly on empty click
      this.triggerReload(runStats);
      return false;
    }

    this.weapon.ammo -= 1;
    const rateMult = runStats ? runStats.fireRateMult : 1;
    this.fireCooldown = 1 / (this.weapon.fireRate * rateMult);

    const recoilMult = runStats ? runStats.recoilMult : 1;
    const adsScale = THREE.MathUtils.lerp(1.0, 0.52, this.adsBlend) * recoilMult;
    this.recoilZVel += this.weapon.recoilZ * adsScale;
    this.recoilPitchVel += this.weapon.recoilPitch * adsScale;
    this.recoilRollVel += (Math.random() - 0.5) * 2.2 * adsScale;
    this.cameraKickPitch += 0.0032 * this.weapon.recoilPitch * adsScale;

    this.slideOffset = 0.042;
    this.muzzleFlashTimer = 1.0;
    this.triggerPull = 1.0;
    this.hammerCock = 1.0;

    this._spawnShellCasing();
    if (this.sfx) this.sfx.playShot(this.weapon.soundProfile);
    if (onShotFired) onShotFired(this.weapon, this.adsBlend);
    if (this.onAmmoChange) this.onAmmoChange(this.weapon.ammo, clipMax, false, this.weapon);

    // Auto-reload cleanly if we just fired the final shell in the clip
    if (this.weapon.ammo === 0) {
      this._pendingAutoReload = 0.22;
    }
    return true;
  }

  triggerReload(runStats) {
    const clipMax = this.getEffectiveClip(runStats);
    if (this.isDrawing || this.isReloading || this.weapon.ammo >= clipMax) return false;
    this.isReloading = true;
    this.isAiming = false;
    this.isInspecting = false;
    this.reloadTime = 0;
    this.reloadDuration = Math.max(0.65, this.weapon.reloadTime / (runStats ? runStats.reloadSpeedMult : 1));
    this._reloadFlags = { magOut: false, magIn: false, rack: false };
    if (this.onAmmoChange) this.onAmmoChange(this.weapon.ammo, clipMax, true, this.weapon);
    return true;
  }

  triggerInspect() {
    if (this.isDrawing || this.isReloading || this.isAiming) return;
    this.isInspecting = true;
    this.inspectTime = 0;
  }

  triggerShove() {
    if (this.shoveTimer > 0) return false;
    this.shoveTimer = this.shoveDuration;
    this.isInspecting = false;
    return true;
  }

  _spawnShellCasing() {
    const mesh = new THREE.Mesh(this._shellGeo, this._shellMat);
    this.pistol.ejectionAnchor.getWorldPosition(this._tmpVec);
    this.pistol.ejectionAnchor.getWorldQuaternion(this._tmpQuat);
    mesh.position.copy(this._tmpVec);
    mesh.quaternion.copy(this._tmpQuat);
    this.scene.add(mesh);

    this.shells.push({
      mesh,
      vel: new THREE.Vector3(0.72 + Math.random() * 0.35, 0.62 + Math.random() * 0.28, 0.1 + Math.random() * 0.2),
      spin: new THREE.Vector3(14 + Math.random() * 10, 10 + Math.random() * 8, -18 - Math.random() * 8),
      life: 0.72,
    });
  }

  _updateShells(dt) {
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.shells.splice(i, 1);
        continue;
      }
      s.vel.y -= 5.4 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += s.spin.x * dt;
      s.mesh.rotation.y += s.spin.y * dt;
      s.mesh.rotation.z += s.spin.z * dt;
    }
  }

  update(dt, moveState, runStats, onShotFired) {
    this.time += dt;
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    if (this._pendingAutoReload > 0) {
      this._pendingAutoReload -= dt;
      if (this._pendingAutoReload <= 0 && !this.isReloading && this.weapon.ammo === 0) {
        this.triggerReload(runStats);
      }
    }

    // Automatic weapon fire while trigger is held
    if (this.isTriggerHeld && this.weapon.auto && !this.isReloading && !this.isDrawing) {
      this.tryFire(runStats, onShotFired);
    }

    if (this.isDrawing) {
      this.drawProgress += dt / 0.34;
      if (this.drawProgress >= 1) {
        this.drawProgress = 1;
        this.isDrawing = false;
      }
    }

    const targetAds = this.isAiming && !this.isReloading && !this.isDrawing ? 1 : 0;
    this.adsBlend = THREE.MathUtils.lerp(this.adsBlend, targetAds, 1 - Math.exp(-15 * dt));

    const targetSprint =
      moveState.isSprinting && !this.isAiming && !this.isReloading && !this.isDrawing ? 1 : 0;
    this.sprintBlend = THREE.MathUtils.lerp(this.sprintBlend, targetSprint, 1 - Math.exp(-11 * dt));

    const targetFov = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(64, 68, this.sprintBlend),
      46,
      this.adsBlend
    );
    if (Math.abs(this.camera.fov - targetFov) > 0.01) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-12 * dt));
      this.camera.updateProjectionMatrix();
    }

    const swayMult = THREE.MathUtils.lerp(1.0, 0.25, this.adsBlend);
    const targetSwayX = THREE.MathUtils.clamp(-moveState.mouseX * 0.00045, -0.028, 0.028) * swayMult;
    const targetSwayY = THREE.MathUtils.clamp(moveState.mouseY * 0.00045, -0.022, 0.022) * swayMult;
    this.swayX = THREE.MathUtils.lerp(this.swayX, targetSwayX, 1 - Math.exp(-10 * dt));
    this.swayY = THREE.MathUtils.lerp(this.swayY, targetSwayY, 1 - Math.exp(-10 * dt));

    const targetTilt = -moveState.strafeInput * 0.045 * swayMult;
    this.strafeTilt = THREE.MathUtils.lerp(this.strafeTilt, targetTilt, 1 - Math.exp(-10 * dt));

    if (moveState.landImpulse > 0) this.landVel -= moveState.landImpulse * 0.42;
    this.landVel += (-this.landDip * 140 - this.landVel * 16) * dt;
    this.landDip += this.landVel * dt;

    let bobX = 0;
    let bobY = 0;
    let bobRoll = 0;
    if (moveState.isMoving && moveState.isGrounded) {
      const bobFreq = moveState.isSprinting ? 12.2 : 8.4;
      this.bobPhase += dt * bobFreq;
      const halfStep = Math.floor(this.bobPhase / Math.PI);
      if (halfStep !== this.lastStepHalf) {
        this.lastStepHalf = halfStep;
        if (this.sfx) this.sfx.playFootstep(moveState.isSprinting);
      }
      const amp = THREE.MathUtils.lerp(1.0, 0.14, this.adsBlend) * moveState.normalizedSpeed;
      const sprintAmp = THREE.MathUtils.lerp(1.0, 1.85, this.sprintBlend);
      bobX = Math.cos(this.bobPhase) * 0.0085 * amp * sprintAmp;
      bobY = Math.abs(Math.sin(this.bobPhase)) * -0.0115 * amp * sprintAmp;
      bobRoll = Math.cos(this.bobPhase) * 0.022 * amp * sprintAmp;
    } else {
      const breathAmp = THREE.MathUtils.lerp(1.0, 0.25, this.adsBlend);
      bobX = Math.sin(this.time * 1.15) * 0.0018 * breathAmp;
      bobY = Math.sin(this.time * 2.3) * 0.0022 * breathAmp;
    }

    const k = 220;
    const damp = 24;
    this.recoilZVel += (-this.recoilZ * k - this.recoilZVel * damp) * dt;
    this.recoilZ += this.recoilZVel * dt;
    this.recoilPitchVel += (-this.recoilPitch * 190 - this.recoilPitchVel * 21) * dt;
    this.recoilPitch += this.recoilPitchVel * dt;
    this.recoilRollVel += (-this.recoilRoll * 170 - this.recoilRollVel * 20) * dt;
    this.recoilRoll += this.recoilRollVel * dt;
    this.cameraKickPitch = THREE.MathUtils.lerp(this.cameraKickPitch, 0, 1 - Math.exp(-16 * dt));

    const slideRest = this.weapon.ammo === 0 && !this.isReloading ? 0.036 : 0;
    this.slideOffset = THREE.MathUtils.lerp(this.slideOffset, slideRest, 1 - Math.exp(-26 * dt));
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt * 22);
    this.triggerPull = Math.max(0, this.triggerPull - dt * 11);
    this.hammerCock = Math.max(0, this.hammerCock - dt * 14);

    this._curPos.copy(this.hipPos).lerp(this.sprintPos, this.sprintBlend);
    this._curPos.lerp(this.adsPos, this.adsBlend);
    this._curRot.set(
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.hipRot.x, this.sprintRot.x, this.sprintBlend), this.adsRot.x, this.adsBlend),
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.hipRot.y, this.sprintRot.y, this.sprintBlend), this.adsRot.y, this.adsBlend),
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.hipRot.z, this.sprintRot.z, this.sprintBlend), this.adsRot.z, this.adsBlend)
    );

    if (this.isDrawing) {
      const e = 1 - Math.pow(1 - this.drawProgress, 3);
      this._curPos.y -= (1 - e) * 0.28;
      this._curRot.x -= (1 - e) * 0.65;
    }

    this.arms.leftHand.position.copy(this.leftGripOffset);
    this.arms.leftHand.rotation.set(0, 0, 0);
    if (this.pistol.magazine) this.pistol.magazine.position.set(0, 0, 0);

    // Quick Melee Shove animation (punchy forward gun-butt shove!)
    if (this.shoveTimer > 0) {
      this.shoveTimer = Math.max(0, this.shoveTimer - dt);
      const u = 1 - this.shoveTimer / this.shoveDuration;
      const thrust = Math.sin(u * Math.PI);
      this._curPos.z -= thrust * 0.14;
      this._curPos.x -= thrust * 0.06;
      this._curRot.y += thrust * 0.55;
      this._curRot.z += thrust * 0.28;
    }

    if (this.isReloading) {
      this.reloadTime += dt;
      const u = Math.min(1, this.reloadTime / this.reloadDuration);

      if (u >= 0.20 && !this._reloadFlags.magOut) {
        this._reloadFlags.magOut = true;
        if (this.sfx) this.sfx.playMagOut();
      }
      if (u >= 0.68 && !this._reloadFlags.magIn) {
        this._reloadFlags.magIn = true;
        if (this.sfx) this.sfx.playMagIn();
      }
      if (u >= 0.78 && !this._reloadFlags.rack) {
        this._reloadFlags.rack = true;
        if (this.sfx) this.sfx.playSlideRack();
      }

      const tilt = smoothstep(0.0, 0.16, u) * (1 - smoothstep(0.86, 1.0, u));
      this._curPos.x += tilt * 0.025;
      this._curPos.y += tilt * 0.025;
      this._curPos.z += tilt * 0.02;
      this._curRot.x += tilt * 0.18;
      this._curRot.y -= tilt * 0.28;
      this._curRot.z -= tilt * 0.44;
      this._curPos.y += Math.sin(smoothstep(0.66, 0.74, u) * Math.PI) * 0.016;

      let magDrop = u < 0.48 ? smoothstep(0.20, 0.44, u) : 1 - smoothstep(0.50, 0.70, u);
      if (this.pistol.magazine) this.pistol.magazine.position.y = -magDrop * 0.24;

      if (u < 0.72) {
        const reachMag = smoothstep(0.06, 0.22, u);
        this.arms.leftHand.position.set(
          -0.012 * reachMag,
          -0.075 * reachMag - magDrop * 0.21,
          0.028 * reachMag + magDrop * 0.06
        );
        this.arms.leftHand.rotation.set(0.22 * reachMag, 0.18 * reachMag, 0.28 * reachMag);
      } else if (u < 0.90) {
        const toSlide = smoothstep(0.72, 0.78, u);
        const rackPull = Math.sin(smoothstep(0.78, 0.88, u) * Math.PI);
        this._curPos.z -= toSlide * 0.035;
        this._curPos.y -= toSlide * 0.018;
        this.arms.leftHand.position.set(-0.012 * toSlide, 0.082 * toSlide, -0.022 * toSlide + rackPull * 0.044);
        this.arms.leftHand.rotation.set(-0.18 * toSlide, 0.15 * toSlide, -0.35 * toSlide);
        this.slideOffset = Math.max(this.slideOffset, rackPull * 0.042);
      } else {
        const ret = 1 - smoothstep(0.90, 1.0, u);
        this.arms.leftHand.position.set(-0.012 * ret, 0.082 * ret, -0.022 * ret);
        this.arms.leftHand.rotation.set(-0.18 * ret, 0.15 * ret, -0.35 * ret);
      }

      if (u >= 1) {
        this.isReloading = false;
        const clipMax = this.getEffectiveClip(runStats);
        this.weapon.ammo = clipMax;
        if (this.onAmmoChange) this.onAmmoChange(this.weapon.ammo, clipMax, false, this.weapon);
      }
    }

    if (this.isInspecting) {
      this.inspectTime += dt;
      const t = Math.min(1, this.inspectTime / this.inspectDuration);
      const env = smoothstep(0.0, 0.18, t) * (1 - smoothstep(0.82, 1.0, t));
      const rollSide = Math.sin(smoothstep(0.15, 0.85, t) * Math.PI);
      this._curPos.x -= env * 0.065;
      this._curPos.y += env * 0.032;
      this._curPos.z += env * 0.035;
      this._curRot.x += env * 0.16;
      this._curRot.y += env * 0.62;
      this._curRot.z += rollSide * 0.45;
      if (t >= 1) this.isInspecting = false;
    }

    this.weaponPivot.position.set(
      this._curPos.x + this.swayX + bobX,
      this._curPos.y + this.swayY + bobY + this.landDip,
      this._curPos.z + this.recoilZ
    );
    this.weaponPivot.rotation.set(
      this._curRot.x + this.recoilPitch,
      this._curRot.y + this.swayX * 1.4,
      this._curRot.z + this.strafeTilt + bobRoll + this.recoilRoll
    );

    this.pistol.setSlideOffset(this.slideOffset);
    this.pistol.setTriggerPull(this.triggerPull);
    this.pistol.setHammerCock(this.hammerCock);
    this.pistol.setMuzzleFlash(this.muzzleFlashTimer);
    this.arms.setTriggerFingerPull(this.triggerPull);

    this.weaponPivot.updateMatrixWorld(true);
    this.arms.updateArms();
    this._updateShells(dt);
  }

  render(renderer) {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }
}
