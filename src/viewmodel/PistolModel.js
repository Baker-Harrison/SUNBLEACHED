import * as THREE from 'three';

function createWoodTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#854e2e';
  ctx.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 48; i++) {
    const x = (i / 48) * 128 + Math.sin(i * 1.9) * 2.5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(54, 28, 12, 0.25)' : 'rgba(176, 114, 70, 0.22)';
    ctx.fillRect(x, 0, 2 + (i % 3), 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PistolModel {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'PistolRoot';

    // Calibrated stylized PBR materials (designed to pair with RoomEnvironment IBL)
    const slideMat = new THREE.MeshStandardMaterial({
      color: 0x6c737d,
      roughness: 0.38,
      metalness: 0.48,
    });

    const serrationMat = new THREE.MeshStandardMaterial({
      color: 0x2d3238,
      roughness: 0.65,
      metalness: 0.35,
    });

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x4b515a,
      roughness: 0.46,
      metalness: 0.42,
    });

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xd0d7e0,
      roughness: 0.24,
      metalness: 0.80,
    });

    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x31363d,
      roughness: 0.50,
      metalness: 0.45,
    });

    const boreMat = new THREE.MeshStandardMaterial({
      color: 0x101216,
      roughness: 0.95,
      metalness: 0.05,
    });

    const woodMat = new THREE.MeshStandardMaterial({
      map: createWoodTexture(),
      roughness: 0.58,
      metalness: 0.04,
    });

    const greenSightMat = new THREE.MeshStandardMaterial({
      color: 0x45ff70,
      emissive: 0x34f060,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    const orangeSightMat = new THREE.MeshStandardMaterial({
      color: 0xff7724,
      emissive: 0xff6214,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe3b856,
      roughness: 0.26,
      metalness: 0.85,
    });

    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xcc8247,
      roughness: 0.32,
      metalness: 0.8,
    });

    // =========================================================
    // 1. LOWER FRAME & DUST COVER
    // =========================================================
    const frameGroup = new THREE.Group();
    this.root.add(frameGroup);

    const upperFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.031, 0.022, 0.175),
      frameMat
    );
    upperFrame.position.set(0, 0.015, -0.056);
    upperFrame.castShadow = true;
    upperFrame.receiveShadow = true;
    frameGroup.add(upperFrame);

    const dustCover = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.014, 0.092),
      frameMat
    );
    dustCover.position.set(0, 0.002, -0.098);
    dustCover.castShadow = true;
    frameGroup.add(dustCover);

    // Beaver-tail grip safety curving cleanly over web of right hand
    const beaverShape = new THREE.Shape();
    beaverShape.moveTo(0, 0);
    beaverShape.lineTo(0.028, 0.004);
    beaverShape.quadraticCurveTo(0.036, 0.012, 0.024, 0.016);
    beaverShape.lineTo(0, 0.014);
    beaverShape.closePath();

    const beaverGeo = new THREE.ExtrudeGeometry(beaverShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    });
    beaverGeo.translate(0, 0, -0.011);
    const beaverTail = new THREE.Mesh(beaverGeo, frameMat);
    beaverTail.rotation.y = -Math.PI / 2;
    beaverTail.position.set(0, 0.007, 0.025);
    frameGroup.add(beaverTail);

    // Trigger guard
    const tgBottom = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 0.052), frameMat);
    tgBottom.position.set(0, -0.032, -0.048);
    frameGroup.add(tgBottom);

    const tgFront = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.036, 0.007), frameMat);
    tgFront.position.set(0, -0.014, -0.072);
    tgFront.rotation.x = 0.16;
    frameGroup.add(tgFront);

    // Left-side controls (thumb safety, slide stop, mag release)
    const thumbSafety = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.007, 0.022), darkMetalMat);
    thumbSafety.position.set(-0.018, 0.019, 0.016);
    frameGroup.add(thumbSafety);

    const slideStop = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.028), darkMetalMat);
    slideStop.position.set(-0.0175, 0.018, -0.032);
    frameGroup.add(slideStop);

    const magRelease = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 10),
      darkMetalMat
    );
    magRelease.rotation.z = Math.PI / 2;
    magRelease.position.set(-0.018, -0.014, -0.014);
    frameGroup.add(magRelease);

    // =========================================================
    // 2. ERGONOMIC ANGLED GRIP + WALNUT PANELS + MAGAZINE
    // =========================================================
    this.gripGroup = new THREE.Group();
    this.gripGroup.position.set(0, 0.002, 0.006);
    this.gripGroup.rotation.x = -0.27;
    this.root.add(this.gripGroup);

    const gripCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.031, 0.116, 0.048),
      frameMat
    );
    gripCore.position.set(0, -0.058, 0);
    gripCore.castShadow = true;
    gripCore.receiveShadow = true;
    this.gripGroup.add(gripCore);

    const panelShape = new THREE.Shape();
    const pw = 0.021;
    const ph = 0.049;
    panelShape.moveTo(-pw, -ph);
    panelShape.lineTo(pw, -ph);
    panelShape.lineTo(pw, ph);
    panelShape.lineTo(-pw, ph);
    panelShape.closePath();

    const panelGeo = new THREE.ExtrudeGeometry(panelShape, {
      depth: 0.0038,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.002,
      bevelSegments: 2,
    });

    [-1, 1].forEach((side) => {
      const panel = new THREE.Mesh(panelGeo, woodMat);
      panel.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      panel.position.set(side * 0.0155, -0.058, 0);
      panel.castShadow = true;
      panel.receiveShadow = true;
      this.gripGroup.add(panel);

      [-0.034, -0.084].forEach((sy) => {
        const screw = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0034, 0.0034, 0.0025, 10),
          steelMat
        );
        screw.rotation.z = Math.PI / 2;
        screw.position.set(side * 0.0212, sy, 0.002);
        this.gripGroup.add(screw);
      });
    });

    // Removable Magazine
    this.magazine = new THREE.Group();
    this.magazine.name = 'PistolMagazine';
    this.gripGroup.add(this.magazine);

    const magBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.108, 0.040),
      darkMetalMat
    );
    magBody.position.set(0, -0.060, 0);
    this.magazine.add(magBody);

    const magBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.014, 0.053),
      darkMetalMat
    );
    magBase.position.set(0, -0.120, 0.001);
    magBase.castShadow = true;
    this.magazine.add(magBase);

    const magLip = new THREE.Mesh(
      new THREE.BoxGeometry(0.0365, 0.0035, 0.0545),
      steelMat
    );
    magLip.position.set(0, -0.114, 0.001);
    this.magazine.add(magLip);

    // Top 9mm brass cartridge visible during reload
    const casing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0046, 0.0046, 0.020, 10),
      brassMat
    );
    casing.rotation.x = Math.PI / 2;
    casing.position.set(0, -0.002, 0.002);
    this.magazine.add(casing);

    const bullet = new THREE.Mesh(
      new THREE.SphereGeometry(0.0045, 10, 8),
      copperMat
    );
    bullet.scale.set(1, 1, 1.45);
    bullet.position.set(0, -0.002, -0.010);
    this.magazine.add(bullet);

    // =========================================================
    // 3. ANIMATED TRIGGER & EXPOSED HAMMER
    // =========================================================
    this.trigger = new THREE.Group();
    this.trigger.position.set(0, 0.004, -0.044);
    this.root.add(this.trigger);

    const triggerBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.007, 0.024, 0.008),
      darkMetalMat
    );
    triggerBlade.position.set(0, -0.014, 0);
    triggerBlade.rotation.x = 0.22;
    this.trigger.add(triggerBlade);

    this.hammer = new THREE.Group();
    this.hammer.position.set(0, 0.024, 0.032);
    this.root.add(this.hammer);

    const hammerSpur = new THREE.Mesh(
      new THREE.BoxGeometry(0.010, 0.022, 0.014),
      darkMetalMat
    );
    hammerSpur.position.set(0, 0.008, 0.005);
    hammerSpur.rotation.x = -0.35;
    this.hammer.add(hammerSpur);

    // =========================================================
    // 4. FIXED BARREL & BRUSHED STEEL CHAMBER HOOD
    // =========================================================
    const chamberHood = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.019, 0.044),
      steelMat
    );
    chamberHood.position.set(0, 0.044, -0.050);
    this.root.add(chamberHood);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0096, 0.0096, 0.145, 16),
      steelMat
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.043, -0.121);
    barrel.castShadow = true;
    this.root.add(barrel);

    const bore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0064, 0.0064, 0.012, 12),
      boreMat
    );
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.043, -0.189);
    this.root.add(bore);

    const guidePlug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.014, 12),
      darkMetalMat
    );
    guidePlug.rotation.x = Math.PI / 2;
    guidePlug.position.set(0, 0.026, -0.166);
    this.root.add(guidePlug);

    // =========================================================
    // 5. RECIPROCATING SLIDE + SERRATIONS + TRITIUM SIGHTS
    // =========================================================
    this.slide = new THREE.Group();
    this.slide.name = 'PistolSlide';
    this.root.add(this.slide);

    const slideProfile = new THREE.Shape();
    const sw = 0.0172;
    const sh = 0.034;
    const ch = 0.0068;
    slideProfile.moveTo(-sw, 0);
    slideProfile.lineTo(sw, 0);
    slideProfile.lineTo(sw, sh - ch);
    slideProfile.lineTo(sw - ch, sh);
    slideProfile.lineTo(-sw + ch, sh);
    slideProfile.lineTo(-sw, sh - ch);
    slideProfile.closePath();

    const rearSlideGeo = new THREE.ExtrudeGeometry(slideProfile, {
      depth: 0.062,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.001,
      bevelSegments: 1,
    });
    const rearSlide = new THREE.Mesh(rearSlideGeo, slideMat);
    rearSlide.position.set(0, 0.026, -0.032);
    rearSlide.castShadow = true;
    rearSlide.receiveShadow = true;
    this.slide.add(rearSlide);

    const frontSlideGeo = new THREE.ExtrudeGeometry(slideProfile, {
      depth: 0.098,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.001,
      bevelSegments: 1,
    });
    const frontSlide = new THREE.Mesh(frontSlideGeo, slideMat);
    frontSlide.position.set(0, 0.026, -0.168);
    frontSlide.castShadow = true;
    frontSlide.receiveShadow = true;
    this.slide.add(frontSlide);

    const portBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.010, 0.032, 0.042),
      slideMat
    );
    portBridge.position.set(-0.012, 0.042, -0.051);
    this.slide.add(portBridge);

    const portLowerRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.006, 0.012, 0.042),
      slideMat
    );
    portLowerRight.position.set(0.014, 0.032, -0.051);
    this.slide.add(portLowerRight);

    // Crisp angled rear cocking serrations on both sides
    for (let i = 0; i < 7; i++) {
      const zPos = -0.020 + i * 0.0062;
      [-1, 1].forEach((side) => {
        const groove = new THREE.Mesh(
          new THREE.BoxGeometry(0.0022, 0.021, 0.0026),
          serrationMat
        );
        groove.position.set(side * 0.0176, 0.041, zPos);
        groove.rotation.x = 0.22;
        this.slide.add(groove);
      });
    }

    // Rear Iron Sight with twin glowing green tritium dots
    const rearSightBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.004, 0.012),
      darkMetalMat
    );
    rearSightBase.position.set(0, 0.062, 0.016);
    this.slide.add(rearSightBase);

    [-0.0085, 0.0085].forEach((sx) => {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.007, 0.009, 0.011),
        darkMetalMat
      );
      post.position.set(sx, 0.0675, 0.016);
      this.slide.add(post);

      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.0019, 8, 8),
        greenSightMat
      );
      dot.position.set(sx, 0.0682, 0.0218);
      this.slide.add(dot);
    });

    // Front Blade Sight with bright glowing orange dot
    const frontBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.0044, 0.0095, 0.012),
      darkMetalMat
    );
    frontBlade.position.set(0, 0.0655, -0.156);
    this.slide.add(frontBlade);

    const frontDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.0021, 8, 8),
      orangeSightMat
    );
    frontDot.position.set(0, 0.0682, -0.150);
    this.slide.add(frontDot);

    // =========================================================
    // 6. MUZZLE FLASH + POINT LIGHT
    // =========================================================
    this.muzzleAnchor = new THREE.Object3D();
    this.muzzleAnchor.position.set(0, 0.043, -0.200);
    this.root.add(this.muzzleAnchor);

    this.ejectionAnchor = new THREE.Object3D();
    this.ejectionAnchor.position.set(0.016, 0.052, -0.048);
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

    // Sleek radial 6-spike stylized starburst + forward jet plume
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.2;
      const len = i % 2 === 0 ? 0.095 : 0.068;
      const spikeGeo = new THREE.ConeGeometry(0.009, len, 5);
      spikeGeo.translate(0, len * 0.5, 0);
      const spike = new THREE.Mesh(spikeGeo, flashOuterMat);
      spike.rotation.z = a;
      this.muzzleFlash.add(spike);
    }

    const jetGeo = new THREE.ConeGeometry(0.016, 0.14, 7);
    jetGeo.rotateX(-Math.PI / 2);
    jetGeo.translate(0, 0, -0.07);
    const forwardPlume = new THREE.Mesh(jetGeo, flashOuterMat);
    this.muzzleFlash.add(forwardPlume);

    const flashCore = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), flashCoreMat);
    flashCore.scale.set(1, 1, 1.8);
    flashCore.position.z = -0.016;
    this.muzzleFlash.add(flashCore);

    this.muzzleLight = new THREE.PointLight(0xffb54d, 0, 3.5);
    this.muzzleAnchor.add(this.muzzleLight);
  }

  getSightLineY() {
    return 0.0682;
  }

  setSlideOffset(zOffset) {
    this.slide.position.z = zOffset;
  }

  setTriggerPull(amount) {
    this.trigger.rotation.x = amount * 0.42;
  }

  setHammerCock(amount) {
    this.hammer.rotation.x = -amount * 0.85;
  }

  setMuzzleFlash(intensity) {
    if (intensity > 0.02) {
      this.muzzleFlash.visible = true;
      const s = 0.72 + intensity * 0.65;
      this.muzzleFlash.scale.set(s, s, s);
      this.muzzleFlash.rotation.z += 0.9;
      this.muzzleLight.intensity = intensity * 5.0;
    } else {
      this.muzzleFlash.visible = false;
      this.muzzleLight.intensity = 0;
    }
  }
}
