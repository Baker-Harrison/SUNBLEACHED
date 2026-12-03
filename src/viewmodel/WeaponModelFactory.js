import * as THREE from 'three';
import { PistolModel } from './PistolModel.js';

/**
 * Builds distinct stylized 3D viewmodels for every weapon archetype in SUNBLEACHED,
 * all sharing the exact grip origin & API as PistolModel so our AAA ArmsRig grips them cleanly!
 */
class GenericWeaponModel {
  constructor(archetypeId, rarityColorHex) {
    this.root = new THREE.Group();
    this.root.name = `Weapon_${archetypeId}`;
    this.sightY = 0.072;

    const gunmetal = new THREE.MeshStandardMaterial({ color: 0x5c636d, roughness: 0.40, metalness: 0.52 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2f343b, roughness: 0.50, metalness: 0.45 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xd0d7e0, roughness: 0.25, metalness: 0.80 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x854e2e, roughness: 0.62, metalness: 0.04 });
    const olive = new THREE.MeshStandardMaterial({ color: 0x626b54, roughness: 0.72, metalness: 0.08 });
    const accent = new THREE.MeshStandardMaterial({
      color: rarityColorHex,
      emissive: rarityColorHex,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });
    const greenDot = new THREE.MeshStandardMaterial({ color: 0x45ff70, emissive: 0x34f060, emissiveIntensity: 1.8 });
    const orangeDot = new THREE.MeshStandardMaterial({ color: 0xff7724, emissive: 0xff6214, emissiveIntensity: 1.9 });

    // Shared ergonomic pistol grip (aligned identically to PistolModel so hands NEVER clip!)
    this.gripGroup = new THREE.Group();
    this.gripGroup.position.set(0, 0.002, 0.006);
    this.gripGroup.rotation.x = -0.27;
    this.root.add(this.gripGroup);

    const gripMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.114, 0.048),
      archetypeId === 'revolver' || archetypeId === 'doublebarrel' || archetypeId === 'shotgun' ? wood : darkMetal
    );
    gripMesh.position.set(0, -0.056, 0);
    gripMesh.castShadow = true;
    this.gripGroup.add(gripMesh);

    // Removable magazine group (repositioned per archetype)
    this.magazine = new THREE.Group();
    this.root.add(this.magazine);

    // Reciprocating bolt / slide / pump group
    this.slide = new THREE.Group();
    this.root.add(this.slide);

    this.trigger = new THREE.Group();
    this.trigger.position.set(0, 0.004, -0.044);
    this.root.add(this.trigger);
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.022, 0.008), darkMetal);
    tBlade.position.set(0, -0.013, 0);
    this.trigger.add(tBlade);

    this.hammer = new THREE.Group();
    this.root.add(this.hammer);

    // Trigger guard
    const tg = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 0.052), darkMetal);
    tg.position.set(0, -0.032, -0.048);
    this.root.add(tg);

    let muzzleZ = -0.36;
    let muzzleY = 0.045;

    if (archetypeId === 'revolver') {
      // Heavy Dustbowl Magnum
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.042, 0.14), gunmetal);
      frame.position.set(0, 0.032, -0.05);
      this.root.add(frame);

      const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.056, 10), steel);
      cylinder.rotation.x = Math.PI / 2;
      cylinder.position.set(0, 0.038, -0.056);
      this.slide.add(cylinder);

      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.175), steel);
      barrel.position.set(0, 0.044, -0.17);
      this.root.add(barrel);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.006, 0.14), accent);
      trim.position.set(0, 0.061, -0.16);
      this.root.add(trim);

      muzzleZ = -0.265;
      muzzleY = 0.046;
      this.sightY = 0.070;
    } else if (archetypeId === 'smg') {
      // Compact Rattler SMG
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.054, 0.24), darkMetal);
      receiver.position.set(0, 0.038, -0.09);
      this.root.add(receiver);

      const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.038, 0.14), gunmetal);
      shroud.position.set(0, 0.042, -0.24);
      this.root.add(shroud);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 10), steel);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.042, -0.33);
      this.root.add(barrel);

      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.028), steel);
      bolt.position.set(0.024, 0.046, -0.08);
      this.slide.add(bolt);

      // Extended stick mag ahead of trigger guard
      const stickMag = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.15, 0.032), darkMetal);
      stickMag.position.set(0, -0.065, -0.12);
      stickMag.rotation.x = 0.12;
      this.magazine.add(stickMag);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.007, 0.16), accent);
      stripe.position.set(0, 0.058, -0.09);
      this.root.add(stripe);

      muzzleZ = -0.38;
      muzzleY = 0.042;
      this.sightY = 0.075;
    } else if (archetypeId === 'shotgun') {
      // Porch Sweeper Pump 12-Gauge
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.056, 0.22), gunmetal);
      rec.position.set(0, 0.038, -0.075);
      this.root.add(rec);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.42, 12), darkMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.052, -0.35);
      this.root.add(barrel);

      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 10), steel);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, 0.026, -0.32);
      this.root.add(tube);

      // Wooden pump forend (slides on shot!)
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.044, 0.15), wood);
      pump.position.set(0, 0.026, -0.29);
      this.slide.add(pump);

      const band = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.007, 0.14), accent);
      band.position.set(0, 0.066, -0.07);
      this.root.add(band);

      muzzleZ = -0.57;
      muzzleY = 0.052;
      this.sightY = 0.076;
    } else if (archetypeId === 'doublebarrel') {
      // Coach Sawed-Off Double Barrel
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.046, 0.14), steel);
      rec.position.set(0, 0.032, -0.045);
      this.root.add(rec);

      [-0.015, 0.015].forEach((bx) => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.30, 12), darkMetal);
        b.rotation.x = Math.PI / 2;
        b.position.set(bx, 0.044, -0.24);
        this.root.add(b);
      });

      const fore = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.034, 0.12), wood);
      fore.position.set(0, 0.022, -0.17);
      this.root.add(fore);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.006, 0.08), accent);
      trim.position.set(0, 0.057, -0.045);
      this.root.add(trim);

      muzzleZ = -0.40;
      muzzleY = 0.044;
      this.sightY = 0.068;
    } else if (archetypeId === 'lmg') {
      // Cul-de-Sac SAW LMG with chunky drum box
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.28), olive);
      rec.position.set(0, 0.042, -0.10);
      this.root.add(rec);

      const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.048, 0.24), darkMetal);
      shroud.position.set(0, 0.044, -0.34);
      this.root.add(shroud);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 10), steel);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.046, -0.50);
      this.root.add(barrel);

      // Chunky ammo box drum
      const drum = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.082), olive);
      drum.position.set(0, -0.036, -0.14);
      this.magazine.add(drum);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.008, 0.20), accent);
      stripe.position.set(0, 0.078, -0.10);
      this.root.add(stripe);

      muzzleZ = -0.58;
      muzzleY = 0.046;
      this.sightY = 0.088;
    } else {
      // Carbine Rifle & Overpass DMR
      const isDmr = archetypeId === 'dmr';
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.054, 0.24), isDmr ? gunmetal : olive);
      rec.position.set(0, 0.038, -0.085);
      this.root.add(rec);

      const handguard = new THREE.Mesh(
        new THREE.BoxGeometry(0.038, 0.042, isDmr ? 0.24 : 0.18),
        isDmr ? wood : darkMetal
      );
      handguard.position.set(0, 0.038, isDmr ? -0.30 : -0.27);
      this.root.add(handguard);

      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0095, 0.0095, isDmr ? 0.18 : 0.12, 10),
        steel
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.042, isDmr ? -0.49 : -0.41);
      this.root.add(barrel);

      // Curved rifle magazine
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.024, isDmr ? 0.10 : 0.135, 0.044), darkMetal);
      mag.position.set(0, -0.048, -0.115);
      mag.rotation.x = 0.16;
      this.magazine.add(mag);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.007, 0.18), accent);
      stripe.position.set(0, 0.066, -0.085);
      this.root.add(stripe);

      muzzleZ = isDmr ? -0.59 : -0.48;
      muzzleY = 0.042;
      this.sightY = 0.078;
    }

    // Crisp glowing tritium iron sights aligned to this.sightY for every weapon!
    [-0.009, 0.009].forEach((sx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.011, 0.010), darkMetal);
      post.position.set(sx, this.sightY - 0.002, 0.012);
      this.root.add(post);

      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0019, 8, 8), greenDot);
      dot.position.set(sx, this.sightY, 0.018);
      this.root.add(dot);
    });

    const frontZ = muzzleZ + 0.04;
    const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.012, 0.010), darkMetal);
    fPost.position.set(0, this.sightY - 0.002, frontZ);
    this.root.add(fPost);

    const fDot = new THREE.Mesh(new THREE.SphereGeometry(0.0021, 8, 8), orangeDot);
    fDot.position.set(0, this.sightY, frontZ + 0.0055);
    this.root.add(fDot);

    // Muzzle Flash + Ejection Anchor
    this.muzzleAnchor = new THREE.Object3D();
    this.muzzleAnchor.position.set(0, muzzleY, muzzleZ - 0.015);
    this.root.add(this.muzzleAnchor);

    this.ejectionAnchor = new THREE.Object3D();
    this.ejectionAnchor.position.set(0.022, 0.052, -0.065);
    this.root.add(this.ejectionAnchor);

    this.muzzleFlash = new THREE.Group();
    this.muzzleFlash.visible = false;
    this.muzzleAnchor.add(this.muzzleFlash);

    const flashOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff9d2e,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flashCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfffbe0,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.2;
      const len = i % 2 === 0 ? 0.11 : 0.078;
      const g = new THREE.ConeGeometry(0.010, len, 5);
      g.translate(0, len * 0.5, 0);
      const sp = new THREE.Mesh(g, flashOuterMat);
      sp.rotation.z = a;
      this.muzzleFlash.add(sp);
    }

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.020, 8, 8), flashCoreMat);
    core.scale.set(1, 1, 1.8);
    this.muzzleFlash.add(core);

    this.muzzleLight = new THREE.PointLight(0xffb54d, 0, 4.0);
    this.muzzleAnchor.add(this.muzzleLight);
  }

  getSightLineY() { return this.sightY; }
  setSlideOffset(z) { this.slide.position.z = z; }
  setTriggerPull(a) { this.trigger.rotation.x = a * 0.42; }
  setHammerCock() {}
  setMuzzleFlash(intensity) {
    if (intensity > 0.02) {
      this.muzzleFlash.visible = true;
      const s = 0.75 + intensity * 0.7;
      this.muzzleFlash.scale.set(s, s, s);
      this.muzzleFlash.rotation.z += 0.9;
      this.muzzleLight.intensity = intensity * 5.2;
    } else {
      this.muzzleFlash.visible = false;
      this.muzzleLight.intensity = 0;
    }
  }
}

export function createWeaponViewmodel(weaponInstance) {
  if (weaponInstance.archetypeId === 'pistol') {
    const model = new PistolModel();
    // Subtle rarity trim stripe on non-common pistols
    if (weaponInstance.rarityId !== 'common') {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.004, 0.06),
        new THREE.MeshStandardMaterial({
          color: weaponInstance.rarityColor,
          emissive: weaponInstance.rarityColor,
          emissiveIntensity: 0.9,
        })
      );
      trim.position.set(0, 0.028, -0.10);
      model.slide.add(trim);
    }
    return model;
  }
  return new GenericWeaponModel(weaponInstance.archetypeId, weaponInstance.rarityColor);
}
