import * as THREE from 'three';

/**
 * AAA Stylized Combat VFX:
 * - Glowing tapered 3D ribbon/capsule bullet tracers (shows ALL shotgun pellets!)
 * - Muzzle smoke wisps
 * - Stylized particle impact bursts + golden AoE shockwave rings
 * - Screen-projected floating Fortnite/Borderlands-style damage numbers
 */
export class CombatVFX {
  constructor(worldScene, worldCamera, overlayContainer) {
    this.scene = worldScene;
    this.camera = worldCamera;
    this.overlay = overlayContainer;

    this.tracers = [];
    this.particles = [];
    this.rings = [];
    this.floatingNums = [];

    this._tracerGeo = new THREE.CylinderGeometry(0.014, 0.006, 1.0, 5);
    this._tracerGeo.rotateX(Math.PI / 2);
    this._tracerMat = new THREE.MeshBasicMaterial({
      color: 0xffe696,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this._particleGeo = new THREE.DodecahedronGeometry(0.07, 0);
    this._bodyHitMat = new THREE.MeshBasicMaterial({ color: 0x9ec46a });
    this._headCritMat = new THREE.MeshBasicMaterial({ color: 0xffb838 });
    this._sparkMat = new THREE.MeshBasicMaterial({ color: 0xfff2c2 });
    this._smokeMat = new THREE.MeshBasicMaterial({
      color: 0xe6dfd2,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });

    this._ringGeo = new THREE.RingGeometry(0.3, 0.55, 20);
    this._ringGeo.rotateX(-Math.PI / 2);

    this._projVec = new THREE.Vector3();
    this._tmpDir = new THREE.Vector3();
  }

  spawnTracer(startPos, endPos) {
    const dist = startPos.distanceTo(endPos);
    if (dist < 0.2) return;
    const len = Math.min(dist, 16);
    const mesh = new THREE.Mesh(this._tracerGeo, this._tracerMat.clone());
    mesh.position.copy(startPos).lerp(endPos, 0.5);
    mesh.scale.set(1, 1, len);
    mesh.lookAt(endPos);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.08, maxLife: 0.08 });
  }

  spawnMuzzleSmoke(worldPos) {
    const m = new THREE.Mesh(this._particleGeo, this._smokeMat.clone());
    m.position.copy(worldPos);
    m.scale.setScalar(0.9);
    this.scene.add(m);
    this.particles.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.9, (Math.random() - 0.5) * 0.4),
      life: 0.45,
      maxLife: 0.45,
      isSmoke: true,
    });
  }

  spawnShockwave(worldPoint, colorHex = 0xffb838, maxRadius = 4.5) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this._ringGeo, mat);
    ring.position.set(worldPoint.x, worldPoint.y + 0.15, worldPoint.z);
    this.scene.add(ring);
    this.rings.push({ mesh: ring, life: 0.35, maxLife: 0.35, maxRadius });
  }

  spawnImpactBurst(worldPoint, isHead = false) {
    const count = isHead ? 12 : 6;
    const mat = isHead ? this._headCritMat : this._bodyHitMat;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this._particleGeo, i % 3 === 0 ? this._sparkMat : mat);
      m.position.copy(worldPoint);
      const s = isHead ? 1.0 + Math.random() * 0.7 : 0.7 + Math.random() * 0.5;
      m.scale.set(s, s, s);
      this.scene.add(m);

      const speed = isHead ? 4.4 : 2.7;
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * speed * 2,
          1.4 + Math.random() * speed,
          (Math.random() - 0.5) * speed * 2
        ),
        life: 0.34 + Math.random() * 0.18,
        maxLife: 0.48,
        isSmoke: false,
      });
    }
  }

  spawnDamageNumber(worldPoint, damage, isHead = false) {
    if (!this.overlay) return;
    const el = document.createElement('div');
    el.className = `dmg-num${isHead ? ' is-crit' : ''}`;
    el.textContent = isHead ? `${damage}!` : String(damage);
    this.overlay.appendChild(el);

    this.floatingNums.push({
      el,
      pos: worldPoint.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.35, 0.25, (Math.random() - 0.5) * 0.35)),
      velY: isHead ? 1.55 : 1.15,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  update(dt) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.material.dispose();
        this.tracers.splice(i, 1);
      } else {
        t.mesh.material.opacity = (t.life / t.maxLife) * 0.9;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (p.isSmoke) p.mesh.material.dispose();
        this.particles.splice(i, 1);
      } else if (p.isSmoke) {
        p.mesh.position.addScaledVector(p.vel, dt);
        const u = 1 - p.life / p.maxLife;
        p.mesh.scale.setScalar(0.9 + u * 2.2);
        p.mesh.material.opacity = (1 - u) * 0.35;
      } else {
        p.vel.y -= 11.0 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += 8 * dt;
        p.mesh.rotation.y += 6 * dt;
        p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
      } else {
        const u = 1 - r.life / r.maxLife;
        r.mesh.scale.setScalar(1 + u * r.maxRadius * 2);
        r.mesh.material.opacity = (1 - u) * 0.85;
      }
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = this.floatingNums.length - 1; i >= 0; i--) {
      const f = this.floatingNums[i];
      f.life -= dt;
      if (f.life <= 0) {
        f.el.remove();
        this.floatingNums.splice(i, 1);
        continue;
      }
      f.pos.y += f.velY * dt;
      this._projVec.copy(f.pos).project(this.camera);
      if (this._projVec.z > 1) {
        f.el.style.opacity = '0';
      } else {
        const sx = (this._projVec.x * 0.5 + 0.5) * w;
        const sy = (-this._projVec.y * 0.5 + 0.5) * h;
        f.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -50%)`;
        f.el.style.opacity = String(Math.min(1, (f.life / f.maxLife) * 1.6));
      }
    }
  }
}
