import * as THREE from 'three';

/**
 * Helper: creates a smoothly rounded, beveled rectangular/anatomical shape via ExtrudeGeometry
 * so hands, palms, and armored knuckle pads never look like sharp-cornered boxes.
 */
function createRoundedBoxGeo(w, h, d, radius = 0.008, bevel = 0.004) {
  const hw = w / 2 - bevel;
  const hh = h / 2 - bevel;
  const r = Math.min(radius, hw * 0.9, hh * 0.9);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const depth = Math.max(0.002, d - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

/**
 * Stylized low-poly two-handed arms & fingerless gloves rig matching assets/viewmodel-reference.jpg:
 * - Sculpted beveled palms & armored knuckle pads (zero sharp boxes!)
 * - Clean collared glove wrist cuffs with zero forearm z-fighting/clipping
 * - Rich warm sun-tanned forearms + detailed tactical wristwatch on the left wrist
 * - Chunky rolled-up olive-sage canvas sleeves clearly framing the lower corners
 */
export class ArmsRig {
  constructor(pistolRoot) {
    this.pistolRoot = pistolRoot;

    // Rich, calibrated stylized materials (no washed-out tones under RoomEnvironment IBL)
    this.mats = {
      skin: new THREE.MeshStandardMaterial({
        color: 0xd69367,
        roughness: 0.72,
        metalness: 0.0,
      }),
      gloveBase: new THREE.MeshStandardMaterial({
        color: 0x2b2f2a,
        roughness: 0.84,
        metalness: 0.04,
      }),
      glovePad: new THREE.MeshStandardMaterial({
        color: 0x525342,
        roughness: 0.68,
        metalness: 0.06,
      }),
      gloveStrap: new THREE.MeshStandardMaterial({
        color: 0x20231f,
        roughness: 0.88,
        metalness: 0.05,
      }),
      sleeve: new THREE.MeshStandardMaterial({
        color: 0x6b7656,
        roughness: 0.88,
        metalness: 0.0,
        flatShading: true,
      }),
      sleeveFold: new THREE.MeshStandardMaterial({
        color: 0x505a40,
        roughness: 0.92,
        metalness: 0.0,
        flatShading: true,
      }),
      watchBand: new THREE.MeshStandardMaterial({
        color: 0x383d35,
        roughness: 0.76,
        metalness: 0.12,
      }),
      watchBezel: new THREE.MeshStandardMaterial({
        color: 0x24282e,
        roughness: 0.42,
        metalness: 0.45,
      }),
      watchDial: new THREE.MeshStandardMaterial({
        color: 0x14171b,
        roughness: 0.25,
        metalness: 0.2,
      }),
      watchGlow: new THREE.MeshStandardMaterial({
        color: 0xdffae5,
        emissive: 0x7be89a,
        emissiveIntensity: 0.9,
      }),
      buckle: new THREE.MeshStandardMaterial({
        color: 0xaab2bc,
        roughness: 0.28,
        metalness: 0.82,
      }),
    };

    // Right Hand (firing hand, locked cleanly to pistolRoot)
    this.rightHand = new THREE.Group();
    this.rightHand.name = 'RightHand';
    this.pistolRoot.add(this.rightHand);
    this._buildRightHand();

    // Left Hand (support hand, detaches cleanly during reload)
    this.leftHand = new THREE.Group();
    this.leftHand.name = 'LeftHand';
    this.pistolRoot.add(this.leftHand);
    this._buildLeftHand();

    // Dynamic forearms + rolled sleeves
    this.rightArm = this._buildForearmAndSleeve(false);
    this.leftArm = this._buildForearmAndSleeve(true);

    // Wrist anchors seated cleanly at the center of each glove cuff opening
    this.rightWristAnchor = new THREE.Object3D();
    this.rightWristAnchor.position.set(0.032, -0.062, 0.062);
    this.rightHand.add(this.rightWristAnchor);

    this.leftWristAnchor = new THREE.Object3D();
    this.leftWristAnchor.position.set(-0.044, -0.064, 0.056);
    this.leftHand.add(this.leftWristAnchor);

    // Shoulder/elbow targets tuned to the diagonal V-framing of viewmodel-reference.jpg
    this.rightElbowTarget = new THREE.Vector3(0.35, -0.32, 0.20);
    this.leftElbowTarget = new THREE.Vector3(-0.35, -0.32, 0.18);

    this._vWrist = new THREE.Vector3();
    this._vElbow = new THREE.Vector3();
    this._vDir = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
  }

  _makeSegment(radius, length, mat) {
    const mesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(radius, Math.max(0.002, length - radius * 2), 6, 10),
      mat
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  _buildWrappedFinger(basePos, radius, lengths, angles) {
    const root = new THREE.Group();
    root.position.copy(basePos);

    const knuckle = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.15, 8, 8),
      this.mats.glovePad
    );
    root.add(knuckle);

    const seg1 = new THREE.Group();
    seg1.rotation.set(angles[0].x, angles[0].y, angles[0].z);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.12, radius * 1.16, 0.011, 10),
      this.mats.gloveBase
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.position.z = -0.005;
    seg1.add(cuff);

    const m1 = this._makeSegment(radius, lengths[0], this.mats.skin);
    m1.rotation.x = Math.PI / 2;
    m1.position.z = -lengths[0] * 0.5;
    seg1.add(m1);
    root.add(seg1);

    const seg2 = new THREE.Group();
    seg2.position.set(0, 0, -lengths[0] * 0.82);
    seg2.rotation.set(angles[1].x, angles[1].y, angles[1].z);
    const m2 = this._makeSegment(radius * 0.94, lengths[1], this.mats.skin);
    m2.rotation.x = Math.PI / 2;
    m2.position.z = -lengths[1] * 0.5;
    seg2.add(m2);
    seg1.add(seg2);

    const seg3 = new THREE.Group();
    seg3.position.set(0, 0, -lengths[1] * 0.80);
    seg3.rotation.set(angles[2].x, angles[2].y, angles[2].z);
    const m3 = this._makeSegment(radius * 0.86, lengths[2], this.mats.skin);
    m3.rotation.x = Math.PI / 2;
    m3.position.z = -lengths[2] * 0.5;
    seg3.add(m3);
    seg2.add(seg3);

    return { root, seg1, seg2, seg3 };
  }

  _buildRightHand() {
    const g = this.rightHand;

    // Smooth beveled palm seated snugly behind backstrap & right walnut panel
    const palmBack = new THREE.Mesh(
      createRoundedBoxGeo(0.036, 0.072, 0.056, 0.012, 0.006),
      this.mats.gloveBase
    );
    palmBack.position.set(0.019, -0.048, 0.034);
    palmBack.rotation.set(-0.24, -0.18, 0.08);
    palmBack.castShadow = true;
    palmBack.receiveShadow = true;
    g.add(palmBack);

    // Sculpted beveled armored back-of-hand pad
    const palmPad = new THREE.Mesh(
      createRoundedBoxGeo(0.012, 0.052, 0.042, 0.008, 0.0035),
      this.mats.glovePad
    );
    palmPad.position.set(0.035, -0.046, 0.032);
    palmPad.rotation.set(-0.24, -0.18, 0.08);
    g.add(palmPad);

    // Seamless Right Thumb wrapping neatly over the left side of the grip under beaver-tail
    const rThumb = new THREE.Group();
    rThumb.position.set(-0.008, -0.014, 0.032);
    rThumb.rotation.set(0.06, 0.30, -0.08);
    g.add(rThumb);

    const rt1 = this._makeSegment(0.0118, 0.030, this.mats.gloveBase);
    rt1.rotation.x = Math.PI / 2;
    rt1.position.z = -0.013;
    rThumb.add(rt1);

    const rtJoint = new THREE.Group();
    rtJoint.position.set(-0.002, 0.001, -0.024);
    rtJoint.rotation.set(0.05, -0.22, 0);
    rThumb.add(rtJoint);

    const rt2 = this._makeSegment(0.010, 0.030, this.mats.skin);
    rt2.rotation.x = Math.PI / 2;
    rt2.position.z = -0.013;
    rtJoint.add(rt2);

    // Right Trigger Finger
    this.rightTriggerFinger = new THREE.Group();
    this.rightTriggerFinger.position.set(0.025, -0.014, 0.006);
    g.add(this.rightTriggerFinger);

    const idxCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.010, 0.0105, 0.014, 10),
      this.mats.gloveBase
    );
    idxCuff.rotation.x = Math.PI / 2;
    idxCuff.position.z = -0.006;
    this.rightTriggerFinger.add(idxCuff);

    const idx1 = this._makeSegment(0.009, 0.036, this.mats.skin);
    idx1.rotation.x = Math.PI / 2;
    idx1.position.set(0.001, 0, -0.020);
    this.rightTriggerFinger.add(idx1);

    const idx2 = this._makeSegment(0.0082, 0.026, this.mats.skin);
    idx2.rotation.x = Math.PI / 2;
    idx2.rotation.y = 0.72;
    idx2.position.set(-0.008, -0.002, -0.044);
    this.rightTriggerFinger.add(idx2);

    // Right Middle, Ring, Pinky hugging frontstrap cleanly
    const fingerSpecs = [
      { y: -0.034, z: 0.004, r: 0.0092, len: [0.029, 0.027, 0.019] },
      { y: -0.054, z: 0.010, r: 0.0088, len: [0.028, 0.025, 0.018] },
      { y: -0.073, z: 0.016, r: 0.0080, len: [0.025, 0.022, 0.016] },
    ];

    fingerSpecs.forEach((f) => {
      const built = this._buildWrappedFinger(
        new THREE.Vector3(0.024, f.y, f.z),
        f.r,
        f.len,
        [
          { x: 0, y: 0.25, z: 0 },
          { x: 0, y: 1.18, z: 0 },
          { x: 0, y: 0.78, z: 0 },
        ]
      );
      g.add(built.root);
    });
  }

  _buildLeftHand() {
    const g = this.leftHand;

    // Smooth beveled left palm cupping cleanly on the left side of the grip
    const palm = new THREE.Mesh(
      createRoundedBoxGeo(0.032, 0.070, 0.056, 0.012, 0.006),
      this.mats.gloveBase
    );
    palm.position.set(-0.035, -0.050, 0.014);
    palm.rotation.set(-0.22, 0.24, -0.14);
    palm.castShadow = true;
    palm.receiveShadow = true;
    g.add(palm);

    // Sculpted beveled armored back-of-hand pad facing the camera
    const pad = new THREE.Mesh(
      createRoundedBoxGeo(0.011, 0.050, 0.042, 0.008, 0.0035),
      this.mats.glovePad
    );
    pad.position.set(-0.049, -0.048, 0.014);
    pad.rotation.set(-0.22, 0.24, -0.14);
    g.add(pad);

    // Seamless Left Thumb pointing straight forward along the left dust cover
    const lThumb = new THREE.Group();
    lThumb.position.set(-0.028, -0.018, -0.008);
    lThumb.rotation.set(0.14, -0.05, 0.08);
    g.add(lThumb);

    const lt1 = this._makeSegment(0.0118, 0.030, this.mats.gloveBase);
    lt1.rotation.x = Math.PI / 2;
    lt1.position.z = -0.014;
    lThumb.add(lt1);

    const ltJoint = new THREE.Group();
    ltJoint.position.set(0.002, 0.003, -0.026);
    ltJoint.rotation.set(0.04, -0.04, 0);
    lThumb.add(ltJoint);

    const lt2 = this._makeSegment(0.010, 0.032, this.mats.skin);
    lt2.rotation.x = Math.PI / 2;
    lt2.position.z = -0.014;
    ltJoint.add(lt2);

    // Left Fingers wrapping cleanly OUTSIDE the right fingers (zero clipping!)
    const leftFingers = [
      { y: -0.035, z: -0.014, r: 0.0092, len: [0.029, 0.025, 0.019] },
      { y: -0.054, z: -0.009, r: 0.0090, len: [0.030, 0.026, 0.019] },
      { y: -0.072, z: -0.003, r: 0.0084, len: [0.028, 0.024, 0.017] },
      { y: -0.089, z: 0.003, r: 0.0076, len: [0.024, 0.020, 0.015] },
    ];

    leftFingers.forEach((f) => {
      const built = this._buildWrappedFinger(
        new THREE.Vector3(-0.036, f.y, f.z),
        f.r,
        f.len,
        [
          { x: 0, y: -0.35, z: 0 },
          { x: 0, y: -1.18, z: 0 },
          { x: 0, y: -0.58, z: 0 },
        ]
      );
      g.add(built.root);
    });
  }

  /**
   * Builds the clean glove wrist collar + tapered forearm + optional wristwatch +
   * chunky rolled-up olive canvas sleeve as ONE coaxial assembly (ZERO jagged cuff clipping!).
   */
  _buildForearmAndSleeve(includeWatch) {
    const arm = new THREE.Group();

    // 1. Clean coaxial glove wrist cuff & rounded hem (strictly wider than the wrist!)
    const cuffBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0345, 0.033, 0.024, 14),
      this.mats.gloveStrap
    );
    cuffBody.position.y = 0.004;
    cuffBody.castShadow = true;
    arm.add(cuffBody);

    const cuffHem = new THREE.Mesh(
      new THREE.TorusGeometry(0.034, 0.0042, 8, 16),
      this.mats.gloveBase
    );
    cuffHem.rotation.x = Math.PI / 2;
    cuffHem.position.y = 0.016;
    arm.add(cuffHem);

    // 2. Smooth tapered sun-tanned forearm (y = 0.012 to y = 0.145)
    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.0285, 0.145, 14),
      this.mats.skin
    );
    forearm.position.y = 0.082;
    forearm.castShadow = true;
    forearm.receiveShadow = true;
    arm.add(forearm);

    // 3. Tactical Wristwatch on Left Forearm (positioned cleanly right behind the glove cuff!)
    if (includeWatch) {
      const watchGroup = new THREE.Group();
      watchGroup.position.y = 0.044;

      const strap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0345, 0.0332, 0.022, 14),
        this.mats.watchBand
      );
      watchGroup.add(strap);

      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0185, 0.0195, 0.011, 14),
        this.mats.watchBezel
      );
      bezel.rotation.z = Math.PI / 2;
      bezel.position.set(-0.031, 0, -0.006);
      watchGroup.add(bezel);

      const dial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0145, 0.0145, 0.003, 14),
        this.mats.watchDial
      );
      dial.rotation.z = Math.PI / 2;
      dial.position.set(-0.0365, 0, -0.006);
      watchGroup.add(dial);

      const hand = new THREE.Mesh(
        new THREE.BoxGeometry(0.002, 0.010, 0.0024),
        this.mats.watchGlow
      );
      hand.position.set(-0.0382, 0.003, -0.006);
      watchGroup.add(hand);

      const buckle = new THREE.Mesh(
        new THREE.BoxGeometry(0.009, 0.025, 0.012),
        this.mats.buckle
      );
      buckle.position.set(0.030, 0, 0.012);
      watchGroup.add(buckle);

      arm.add(watchGroup);
    }

    // 4. Chunky rolled-up olive-sage canvas cuff folds (visible in both lower corners!)
    const cuffLip = new THREE.Mesh(
      new THREE.TorusGeometry(0.046, 0.011, 7, 10),
      this.mats.sleeveFold
    );
    cuffLip.rotation.x = Math.PI / 2;
    cuffLip.position.y = 0.132;
    arm.add(cuffLip);

    const cuffOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.051, 0.068, 10),
      this.mats.sleeve
    );
    cuffOuter.position.y = 0.165;
    cuffOuter.castShadow = true;
    arm.add(cuffOuter);

    const upperSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.055, 0.36, 10),
      this.mats.sleeve
    );
    upperSleeve.position.y = 0.37;
    upperSleeve.castShadow = true;
    arm.add(upperSleeve);

    return arm;
  }

  attachArmsToScene(vmScene) {
    vmScene.add(this.rightArm);
    vmScene.add(this.leftArm);
  }

  setTriggerFingerPull(amount) {
    this.rightTriggerFinger.rotation.y = amount * 0.22;
    this.rightTriggerFinger.position.z = 0.006 + amount * 0.006;
  }

  updateArms() {
    this._alignArm(this.rightArm, this.rightWristAnchor, this.rightElbowTarget);
    this._alignArm(this.leftArm, this.leftWristAnchor, this.leftElbowTarget);
  }

  _alignArm(armMesh, wristAnchor, elbowTarget) {
    wristAnchor.getWorldPosition(this._vWrist);
    this._vElbow.copy(elbowTarget);
    this._vDir.subVectors(this._vElbow, this._vWrist);
    const dist = this._vDir.length();
    if (dist > 0.001) {
      this._vDir.divideScalar(dist);
      armMesh.position.copy(this._vWrist);
      armMesh.quaternion.setFromUnitVectors(this._up, this._vDir);
    }
  }
}
