import * as THREE from 'three';

export class FirstPersonController {
  constructor(camera, domElement, world) {
    this.camera = camera;
    this.domElement = domElement;
    this.world = world;

    this.eyeHeight = 1.72;
    this.playerRadius = 0.48;
    this.position = new THREE.Vector3(world.getRoadX(world.startZ), this.eyeHeight, world.startZ);
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;

    this.isLocked = false;
    this.enabled = false;
    this.isGrounded = true;

    this.walkSpeed = 6.4;
    this.sprintSpeed = 10.6;
    this.adsSpeed = 3.6;
    this.jumpSpeed = 6.6;
    this.gravity = 19.0;
    this.mouseSensitivity = 0.0021;

    this.stamina = 100;
    this.staminaExhausted = false;

    this.keys = new Set();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.landImpulse = 0;

    this.state = {
      speed: 0,
      normalizedSpeed: 0,
      isMoving: false,
      isSprinting: false,
      isGrounded: true,
      strafeInput: 0,
      forwardInput: 0,
      mouseX: 0,
      mouseY: 0,
      landImpulse: 0,
      stamina: 100,
    };

    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._wishDir = new THREE.Vector3();
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');

    this._bindEvents();
    this.syncCamera();
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (!this.enabled) return;
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this._onMouseMove = (e) => {
      if (!this.enabled || !this.isLocked) return;
      const dx = Math.max(-120, Math.min(120, e.movementX || 0));
      const dy = Math.max(-120, Math.min(120, e.movementY || 0));
      this.yaw -= dx * this.mouseSensitivity;
      this.pitch -= dy * this.mouseSensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -Math.PI * 0.46, Math.PI * 0.46);
      this.mouseDeltaX += dx;
      this.mouseDeltaY += dy;
    };
    this._onPointerLockChange = () => {
      this.isLocked = document.pointerLockElement === this.domElement;
      if (!this.isLocked) this.keys.clear();
      if (this.onLockChange) this.onLockChange(this.isLocked);
    };
    this._onBlur = () => this.keys.clear();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    window.addEventListener('blur', this._onBlur);
  }

  requestLock() {
    if (this.domElement.requestPointerLock) {
      try {
        const p = this.domElement.requestPointerLock();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {
        // Ignore rejection
      }
    }
  }

  exitLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  setEnabled(val) {
    this.enabled = val;
    if (!val) {
      this.keys.clear();
      this.velocity.set(0, 0, 0);
      this.mouseDeltaX = 0;
      this.mouseDeltaY = 0;
    }
  }

  reset() {
    const startZ = this.world.startZ;
    const startX = this.world.getRoadX(startZ);
    const groundY = this.world.getGroundY(startZ);
    this.position.set(startX, groundY + this.eyeHeight, startZ);
    this.velocity.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = -0.02;
    this.isGrounded = true;
    this.stamina = 100;
    this.staminaExhausted = false;
    this.keys.clear();
    this.syncCamera();
  }

  syncCamera() {
    this.camera.position.copy(this.position);
    this._euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this._euler);
  }

  _resolveCollisions() {
    const r = this.playerRadius;
    const cols = this.world.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (this.position.x + r > c.minX && this.position.x - r < c.maxX &&
          this.position.z + r > c.minZ && this.position.z - r < c.maxZ) {
        const pushLeft = this.position.x + r - c.minX;
        const pushRight = c.maxX - (this.position.x - r);
        const pushTop = this.position.z + r - c.minZ;
        const pushBot = c.maxZ - (this.position.z - r);
        const m = Math.min(pushLeft, pushRight, pushTop, pushBot);
        if (m === pushLeft) this.position.x = c.minX - r;
        else if (m === pushRight) this.position.x = c.maxX + r;
        else if (m === pushTop) this.position.z = c.minZ - r;
        else this.position.z = c.maxZ + r;
      }
    }

    // Clamp cleanly inside valley corridor
    this.position.z = THREE.MathUtils.clamp(this.position.z, this.world.extractZ - 14, this.world.startZ + 14);
    const rc = this.world.getRoadX(this.position.z);
    const maxOffset = this.world.corridorHalfW - 2;
    this.position.x = THREE.MathUtils.clamp(this.position.x, rc - maxOffset, rc + maxOffset);
  }

  update(dt, isAiming = false, speedMult = 1.0, staminaRegenMult = 1.0) {
    if (!this.enabled) {
      this.state.mouseX = 0;
      this.state.mouseY = 0;
      this.state.landImpulse = 0;
      return this.state;
    }

    let forwardIn = 0;
    let strafeIn = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardIn += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardIn -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafeIn += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafeIn -= 1;

    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const wantsSprint = shiftHeld && forwardIn > 0 && !isAiming && this.isGrounded && !this.staminaExhausted;

    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
      if (this.stamina <= 0.5) this.staminaExhausted = true;
    } else {
      this.stamina = Math.min(100, this.stamina + 20 * staminaRegenMult * dt);
      if (this.stamina > 22) this.staminaExhausted = false;
    }

    const baseSpeed = isAiming
      ? this.adsSpeed
      : wantsSprint
        ? this.sprintSpeed
        : this.walkSpeed;
    const targetSpeed = baseSpeed * speedMult;

    this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    this._wishDir.set(0, 0, 0);
    if (forwardIn !== 0 || strafeIn !== 0) {
      this._wishDir
        .addScaledVector(this._forward, forwardIn)
        .addScaledVector(this._right, strafeIn)
        .normalize();
    }

    const accel = this.isGrounded ? 15 : 4.5;
    const blend = 1 - Math.exp(-accel * dt);
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, this._wishDir.x * targetSpeed, blend);
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, this._wishDir.z * targetSpeed, blend);

    if (this.keys.has('Space') && this.isGrounded) {
      this.velocity.y = this.jumpSpeed;
      this.isGrounded = false;
    }
    if (!this.isGrounded) {
      this.velocity.y -= this.gravity * dt;
    }

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.position.y += this.velocity.y * dt;

    this._resolveCollisions();

    const floorY = this.world.getGroundY(this.position.z) + this.eyeHeight;
    this.landImpulse = 0;
    if (this.position.y <= floorY) {
      if (!this.isGrounded && this.velocity.y < -2.0) {
        this.landImpulse = Math.min(1, Math.abs(this.velocity.y) / 10);
      }
      this.position.y = floorY;
      this.velocity.y = 0;
      this.isGrounded = true;
    }

    this.syncCamera();

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.state.speed = horizSpeed;
    this.state.normalizedSpeed = Math.min(1, horizSpeed / (this.walkSpeed * speedMult));
    this.state.isMoving = horizSpeed > 0.35;
    this.state.isSprinting = wantsSprint && horizSpeed > this.walkSpeed * speedMult * 1.08;
    this.state.isGrounded = this.isGrounded;
    this.state.strafeInput = strafeIn;
    this.state.forwardInput = forwardIn;
    this.state.mouseX = this.mouseDeltaX;
    this.state.mouseY = this.mouseDeltaY;
    this.state.landImpulse = this.landImpulse;
    this.state.stamina = this.stamina;

    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    return this.state;
  }
}
