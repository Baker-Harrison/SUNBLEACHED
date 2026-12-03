import * as THREE from 'three';
import { createWorldTextures } from './WorldTextures.js';

function createSkyDome() {
  const geo = new THREE.SphereGeometry(860, 28, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x3a5696) },      // Crisp Fortnite dusk cobalt-indigo zenith
      midColor: { value: new THREE.Color(0xde8e6c) },      // Rich sunset coral mid-sky
      horizonColor: { value: new THREE.Color(0xfcd288) },  // Luminous golden horizon
      sunDir: { value: new THREE.Vector3(0.45, 0.30, -0.84).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.24, 0.72, h));
        float sunAmt = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.90, 0.68) * pow(sunAmt, 16.0) * 0.50;
        col += vec3(1.0, 0.98, 0.90) * smoothstep(0.9965, 0.9992, sunAmt) * 0.95;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function createCloudMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      topCol: { value: new THREE.Color(0xfff3dc) },
      botCol: { value: new THREE.Color(0xc996ab) },
      rimCol: { value: new THREE.Color(0xffd08c) },
    },
    vertexShader: `
      varying vec3 vNorm;
      void main() {
        vNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topCol;
      uniform vec3 botCol;
      uniform vec3 rimCol;
      varying vec3 vNorm;
      void main() {
        float up = clamp(vNorm.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(botCol, topCol, smoothstep(0.25, 0.85, up));
        float sunSide = clamp(dot(vNorm, normalize(vec3(0.45, 0.3, -0.84))), 0.0, 1.0);
        col = mix(col, rimCol, sunSide * 0.35);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createSoftBeaconMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xffcc58) },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float vFade = pow(1.0 - vUv.y, 1.8) * smoothstep(0.0, 0.06, vUv.y);
        float pulse = 0.24 + 0.06 * sin(uTime * 2.4 + vUv.y * 6.0);
        gl_FragColor = vec4(uColor, vFade * pulse);
      }
    `,
  });
}

/**
 * Helper: sculpted sloped-hood, sloped-windshield car profile via ExtrudeGeometry (zero box bricks!)
 */
function createCarBodyGeo(style = 'sedan') {
  const s = new THREE.Shape();
  if (style === 'pickup') {
    s.moveTo(-2.3, 0.38);
    s.lineTo(2.3, 0.38);
    s.lineTo(2.3, 1.05);
    s.lineTo(0.45, 1.05);
    s.lineTo(0.32, 1.72);
    s.lineTo(-0.78, 1.72);
    s.lineTo(-1.18, 1.12);
    s.lineTo(-2.22, 1.02);
    s.lineTo(-2.3, 0.78);
    s.closePath();
  } else if (style === 'wagon') {
    s.moveTo(-2.35, 0.38);
    s.lineTo(2.35, 0.38);
    s.lineTo(2.35, 0.96);
    s.lineTo(2.12, 1.68);
    s.lineTo(-0.68, 1.68);
    s.lineTo(-1.15, 1.10);
    s.lineTo(-2.25, 1.00);
    s.lineTo(-2.35, 0.78);
    s.closePath();
  } else {
    s.moveTo(-2.25, 0.38);
    s.lineTo(2.25, 0.38);
    s.lineTo(2.25, 0.94);
    s.lineTo(1.55, 1.04);
    s.lineTo(1.05, 1.64);
    s.lineTo(-0.62, 1.64);
    s.lineTo(-1.12, 1.08);
    s.lineTo(-2.18, 0.98);
    s.lineTo(-2.25, 0.76);
    s.closePath();
  }

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.88,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateY(Math.PI / 2); // Orient nose toward -Z
  return geo;
}

/**
 * Helper: true pitched Gable Roof prism with clean overhangs
 */
function createGableRoofGeo(widthX, lengthZ, peakH) {
  const s = new THREE.Shape();
  const hw = widthX / 2;
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.lineTo(0, peakH);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: lengthZ,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -lengthZ / 2);
  return geo;
}

export class SuburbWorld {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;

    this.startZ = 14;
    this.ridgeStartZ = -610;
    this.extractZ = -755;
    this.extractY = 14.0;
    this.corridorHalfW = 44;

    this.colliders = [];
    this.houses = [];
    this.chests = [];
    this.medkits = [];
    this.helicopter = null;
    this.beaconMat = null;
    this.dustPoints = null;
    this.poleTops = [];
    this.swayingTrees = [];
    this.clouds = [];

    this.textures = createWorldTextures(renderer);
    this.materials = this._createMaterials();
    this.carGeos = {
      sedan: createCarBodyGeo('sedan'),
      wagon: createCarBodyGeo('wagon'),
      pickup: createCarBodyGeo('pickup'),
    };

    this._setupAtmosphere();
    this._buildTerrainAndRoad();
    this._buildHousesAndPOIs();
    this._buildPowerLines();
    this._buildLushHillsAndClouds();
    this._buildInstancedGrassTufts();
    this._buildAmbientDust();
    this._buildExtractionHilltop();
  }

  getRoadX(z) {
    return Math.sin(z * 0.0115) * 13.5 + Math.sin(z * 0.026) * 4.2;
  }

  getGroundY(z) {
    if (z >= this.ridgeStartZ) return 0;
    const t = Math.max(0, Math.min(1, (this.ridgeStartZ - z) / (this.ridgeStartZ - this.extractZ)));
    const s = t * t * (3 - 2 * t);
    return s * this.extractY;
  }

  getExtractionPos() {
    return new THREE.Vector3(this.getRoadX(this.extractZ), this.extractY, this.extractZ);
  }

  getZoneProgress(z) {
    return THREE.MathUtils.clamp((this.startZ - z) / (this.startZ - this.extractZ), 0, 1);
  }

  isInsideAnyHouse(x, z) {
    for (let i = 0; i < this.houses.length; i++) {
      const b = this.houses[i].innerBox;
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        return this.houses[i];
      }
    }
    return null;
  }

  _createMaterials() {
    const t = this.textures;
    return {
      grassGround: new THREE.MeshStandardMaterial({ map: t.grassTex, vertexColors: true, roughness: 0.94 }),
      road: new THREE.MeshStandardMaterial({ map: t.roadTex, bumpMap: t.roadTex, bumpScale: 0.04, roughness: 0.88 }),
      sidewalk: new THREE.MeshStandardMaterial({ map: t.sidewalkTex, bumpMap: t.sidewalkTex, bumpScale: 0.03, roughness: 0.86 }),
      driveway: new THREE.MeshStandardMaterial({ color: 0xd4cdc0, roughness: 0.90 }),
      flagstone: new THREE.MeshStandardMaterial({ color: 0xc8c0b4, roughness: 0.88 }),
      trimWhite: new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.78 }),
      brick: new THREE.MeshStandardMaterial({ map: t.brickTex, bumpMap: t.brickTex, bumpScale: 0.08, roughness: 0.84 }),
      roofCool: new THREE.MeshStandardMaterial({ map: t.shingleTex, bumpMap: t.shingleTex, bumpScale: 0.07, color: 0x626c7a, roughness: 0.82 }),
      roofWarm: new THREE.MeshStandardMaterial({ map: t.shingleTex, bumpMap: t.shingleTex, bumpScale: 0.07, color: 0x8f6656, roughness: 0.82 }),
      roofGreen: new THREE.MeshStandardMaterial({ map: t.shingleTex, bumpMap: t.shingleTex, bumpScale: 0.07, color: 0x567364, roughness: 0.82 }),
      interiorFloor: new THREE.MeshStandardMaterial({ color: 0x916a47, roughness: 0.82 }),
      rug: new THREE.MeshStandardMaterial({ color: 0xc45e4e, roughness: 0.95 }),
      woodPlank: new THREE.MeshStandardMaterial({ color: 0xb27e50, roughness: 0.85 }),
      picketWhite: new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.82 }),
      darkWood: new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.85 }),
      windowGlass: new THREE.MeshStandardMaterial({ color: 0x4b6e8a, roughness: 0.20, metalness: 0.35 }),
      poleWood: new THREE.MeshStandardMaterial({ map: t.barkTex, color: 0x9c7b60, emissive: 0x2b1f16, emissiveIntensity: 0.36, roughness: 0.88 }),
      lampMetal: new THREE.MeshStandardMaterial({ color: 0x454c57, emissive: 0x161a21, emissiveIntensity: 0.32, roughness: 0.45, metalness: 0.50 }),
      lampGlow: new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffc862, emissiveIntensity: 2.2 }),
      hydrantRed: new THREE.MeshStandardMaterial({ color: 0xd94538, roughness: 0.42, metalness: 0.25 }),
      bollardYellow: new THREE.MeshStandardMaterial({ color: 0xf0b83a, roughness: 0.48 }),
      coneOrange: new THREE.MeshStandardMaterial({ color: 0xf26d29, roughness: 0.55 }),
      stopSign: new THREE.MeshStandardMaterial({ map: t.stopSignTex, roughness: 0.45 }),
      wire: new THREE.LineBasicMaterial({ color: 0x2f333b }),
      // Crisp Fortnite foliage contrast (reduced flat emissive so cool-indigo shadows vs warm sunlit faces pop!)
      foliageRich: new THREE.MeshStandardMaterial({
        map: t.foliageTex, color: 0x58b048, emissive: 0x163315, emissiveIntensity: 0.22, roughness: 0.84,
      }),
      foliageBright: new THREE.MeshStandardMaterial({
        map: t.foliageTex, color: 0x74c852, emissive: 0x1d4018, emissiveIntensity: 0.24, roughness: 0.84,
      }),
      foliageDeep: new THREE.MeshStandardMaterial({
        map: t.foliageTex, color: 0x3e8c3c, emissive: 0x112b12, emissiveIntensity: 0.20, roughness: 0.86,
      }),
      hedge: new THREE.MeshStandardMaterial({
        map: t.foliageTex, color: 0x4c9e44, emissive: 0x153314, emissiveIntensity: 0.22, roughness: 0.86,
      }),
      trunk: new THREE.MeshStandardMaterial({ map: t.barkTex, color: 0x9c7556, emissive: 0x22170e, emissiveIntensity: 0.24, roughness: 0.88 }),
      cliffRock: new THREE.MeshStandardMaterial({ color: 0x7b7882, roughness: 0.90, flatShading: true }),
      medkitWhite: new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.45 }),
      medkitGreen: new THREE.MeshStandardMaterial({ color: 0x4be07d, emissive: 0x2ec462, emissiveIntensity: 1.4 }),
      boulder: new THREE.MeshStandardMaterial({ color: 0xa69d92, emissive: 0x24201c, emissiveIntensity: 0.22, roughness: 0.90, flatShading: true }),
      contactShadow: new THREE.MeshBasicMaterial({ map: t.contactShadowTex, transparent: true, opacity: 0.72, depthWrite: false }),
      lampPool: new THREE.MeshBasicMaterial({ map: t.dustSpriteTex, color: 0xffd078, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }),
      storeGlass: new THREE.MeshStandardMaterial({ color: 0x7fb3d5, transparent: true, opacity: 0.36, roughness: 0.12, metalness: 0.25 }),
      cloud: createCloudMaterial(),
      chestWood: new THREE.MeshStandardMaterial({ color: 0x94582e, roughness: 0.70 }),
      chestTrim: new THREE.MeshStandardMaterial({ color: 0x3b3e45, roughness: 0.45, metalness: 0.55 }),
      chestGlow: new THREE.MeshStandardMaterial({
        color: 0xffd562, emissive: 0xffaa24, emissiveIntensity: 2.2, roughness: 0.2,
      }),
      carGlass: new THREE.MeshStandardMaterial({ color: 0x3d5870, roughness: 0.18, metalness: 0.48 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xdce2ea, roughness: 0.22, metalness: 0.85 }),
      headlight: new THREE.MeshStandardMaterial({ color: 0xfff6d4, emissive: 0xffdf8a, emissiveIntensity: 0.8 }),
      taillight: new THREE.MeshStandardMaterial({ color: 0xe64539, emissive: 0xc92c20, emissiveIntensity: 0.7 }),
      tire: new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.90 }),
      gasRed: new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.40, metalness: 0.15 }),
      gasBlue: new THREE.MeshStandardMaterial({ color: 0x2a6dad, roughness: 0.42, metalness: 0.15 }),
      gasSign: new THREE.MeshStandardMaterial({ map: t.gasSignTex, emissive: 0x382a1a, emissiveIntensity: 0.30, roughness: 0.38 }),
      towerWhite: new THREE.MeshStandardMaterial({ color: 0xf0eae0, roughness: 0.58 }),
      towerRed: new THREE.MeshStandardMaterial({ color: 0xd64a3a, roughness: 0.58 }),
      helipad: new THREE.MeshStandardMaterial({ color: 0x525760, roughness: 0.86 }),
      helipadPaint: new THREE.MeshStandardMaterial({ color: 0xffd466, emissive: 0xf0a22e, emissiveIntensity: 0.55 }),
      pastels: [
        new THREE.MeshStandardMaterial({ map: t.sidingTex, bumpMap: t.sidingTex, bumpScale: 0.05, color: 0x86d4b8, roughness: 0.80 }),
        new THREE.MeshStandardMaterial({ map: t.sidingTex, bumpMap: t.sidingTex, bumpScale: 0.05, color: 0xe27c6e, roughness: 0.80 }),
        new THREE.MeshStandardMaterial({ map: t.sidingTex, bumpMap: t.sidingTex, bumpScale: 0.05, color: 0xf0d67a, roughness: 0.80 }),
        new THREE.MeshStandardMaterial({ map: t.sidingTex, bumpMap: t.sidingTex, bumpScale: 0.05, color: 0x89bede, roughness: 0.80 }),
        new THREE.MeshStandardMaterial({ map: t.sidingTex, bumpMap: t.sidingTex, bumpScale: 0.05, color: 0xeba97e, roughness: 0.80 }),
        new THREE.MeshStandardMaterial({ map: t.sidingTex, bumpMap: t.sidingTex, bumpScale: 0.05, color: 0xb2cc96, roughness: 0.80 }),
      ],
      carColors: [
        new THREE.MeshStandardMaterial({ color: 0x499c68, roughness: 0.38, metalness: 0.25 }),
        new THREE.MeshStandardMaterial({ color: 0x4580b8, roughness: 0.36, metalness: 0.28 }),
        new THREE.MeshStandardMaterial({ color: 0xd65b4d, roughness: 0.38, metalness: 0.22 }),
        new THREE.MeshStandardMaterial({ color: 0xe5bc54, roughness: 0.40, metalness: 0.20 }),
      ],
    };
  }

  _setupAtmosphere() {
    this.scene.background = new THREE.Color(0xf5c882);
    this.scene.fog = new THREE.FogExp2(0xe6be96, 0.00135);

    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome);

    // Rich warm sky + cool cobalt-lavender ground bounce
    this.hemiLight = new THREE.HemisphereLight(0xffecc8, 0x627ab0, 1.08);
    this.scene.add(this.hemiLight);

    // Angled golden sun (higher + more side-angled so trees & houses catch rich sunlit sculpting!)
    this.sunLight = new THREE.DirectionalLight(0xffd48c, 1.95);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 180;
    const d = 60;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  updateFocus(playerPos, dt, time) {
    this.skyDome.position.set(playerPos.x, 0, playerPos.z);

    const sx = Math.round(playerPos.x / 2) * 2;
    const sz = Math.round(playerPos.z / 2) * 2;
    this.sunLight.target.position.set(sx, playerPos.y, sz);
    this.sunLight.position.set(sx + 52, playerPos.y + 42, sz - 38);

    this.materials.chestGlow.emissiveIntensity = 1.65 + Math.sin(time * 3.4) * 0.55;

    if (this.beaconMat) {
      this.beaconMat.uniforms.uTime.value = time;
    }

    if (this.helicopter) {
      this.helicopter.mainRotor.rotation.y += dt * 16.0;
      this.helicopter.tailRotor.rotation.x += dt * 24.0;
    }

    for (let i = 0; i < this.swayingTrees.length; i++) {
      const tr = this.swayingTrees[i];
      tr.canopy.rotation.z = Math.sin(time * 1.1 + tr.phase) * 0.022;
      tr.canopy.rotation.x = Math.cos(time * 0.85 + tr.phase) * 0.016;
    }

    // Gentle cloud drift across the sunset sky
    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].position.x += dt * 0.65;
    }

    if (this.dustPoints) {
      this.dustPoints.position.set(playerPos.x, playerPos.y, playerPos.z);
      this.dustPoints.rotation.y += dt * 0.022;
    }
  }

  setShadowQuality(quality) {
    const size = quality === 'high' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(size, size);
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  _addCollider(minX, maxX, minZ, maxZ, maxY = 10) {
    this.colliders.push({ minX, maxX, minZ, maxZ, maxY });
  }

  _buildTerrainAndRoad() {
    const segZ = 160;
    const segX = 24;
    const width = 260;
    const zMin = -850;
    const zMax = 60;
    const length = zMax - zMin;

    const geo = new THREE.PlaneGeometry(width, length, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const colLawn = new THREE.Color(0xffffff);
    const colDirt = new THREE.Color(0xcab692);
    const colCliff = new THREE.Color(0x88848c);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i) + (zMin + zMax) * 0.5;
      pos.setZ(i, lz);
      const rc = this.getRoadX(lz);
      let y = this.getGroundY(lz);

      const distFromRoad = Math.abs(lx - rc);
      tmpCol.copy(colLawn);

      // Subtle warm dirt wear shoulder right beside the sidewalks
      if (distFromRoad < 9.5) {
        tmpCol.lerp(colDirt, 0.35);
      }

      if (distFromRoad > this.corridorHalfW + 2) {
        const hillT = Math.min(1, (distFromRoad - (this.corridorHalfW + 2)) / 56);
        const ridgeWave = Math.sin(lz * 0.032 + lx * 0.04) * 5.0 + Math.cos(lz * 0.016) * 4.0;
        y += hillT * hillT * 28 + hillT * Math.max(0, ridgeWave);
        // Transition steep hillside flanks into stylized rocky slate-ochre cliff faces!
        tmpCol.lerp(colCliff, Math.min(0.85, hillT * 1.15));
      }
      pos.setY(i, y);
      colors[i * 3 + 0] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(geo, this.materials.grassGround);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // Winding asphalt road ribbon
    const roadSegs = 150;
    const roadW = 10.6;
    const roadGeo = new THREE.PlaneGeometry(roadW, length - 40, 1, roadSegs);
    roadGeo.rotateX(-Math.PI / 2);
    const rPos = roadGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const lx = rPos.getX(i);
      const lz = rPos.getZ(i) + (zMin + 40 + zMax) * 0.5;
      rPos.setX(i, this.getRoadX(lz) + lx);
      rPos.setZ(i, lz);
      rPos.setY(i, this.getGroundY(lz) + 0.05);
    }
    roadGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(roadGeo, this.materials.road);
    roadMesh.receiveShadow = true;
    this.scene.add(roadMesh);

    // Painted crosswalks at key intersections/POIs
    [-12, -102, -270, -445].forEach((cz) => {
      const rc = this.getRoadX(cz);
      for (let sx = -3.8; sx <= 3.8; sx += 1.52) {
        const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 2.4), this.materials.trimWhite);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(rc + sx, 0.07, cz);
        bar.receiveShadow = true;
        this.scene.add(bar);
      }
    });

    // Sidewalks with raised 3D curbs
    [-1, 1].forEach((side) => {
      const swLen = this.startZ + 20 - this.ridgeStartZ;
      const swGeo = new THREE.BoxGeometry(2.5, 0.22, swLen, 1, 1, 95);
      const sPos = swGeo.attributes.position;
      for (let i = 0; i < sPos.count; i++) {
        const lx = sPos.getX(i);
        const ly = sPos.getY(i);
        const lz = sPos.getZ(i) + (this.startZ + 20 + this.ridgeStartZ) * 0.5;
        sPos.setX(i, this.getRoadX(lz) + side * (roadW * 0.5 + 1.35) + lx);
        sPos.setZ(i, lz);
        sPos.setY(i, this.getGroundY(lz) + ly + 0.11);
      }
      swGeo.computeVertexNormals();
      const sw = new THREE.Mesh(swGeo, this.materials.sidewalk);
      sw.receiveShadow = true;
      sw.castShadow = true;
      this.scene.add(sw);
    });
  }

  _buildHousesAndPOIs() {
    let houseIdx = 0;
    let chestIdx = 0;

    // 1. Starter Cul-de-Sac Props right in front of spawn
    const sRc = this.getRoadX(-4);
    this._createDetailedCar(sRc - 3.6, 0, -7, 0.14, 0, 'wagon');
    this._createSupplyChest(chestIdx++, sRc - 8.2, 0, -6.2, false, 0.35);
    this._createLushTree(sRc + 11.8, 0, -2, 1.25, 0);
    this._createLushTree(sRc - 14.5, 0, 2, 1.15, 1);
    this._createTrimmedHedge(sRc + 9.2, 0, -9, 5.2, 0);
    this._createParkBench(sRc + 8.6, 0, -5.5, -Math.PI / 2);
    this._createFireHydrant(sRc + 6.9, 0, -10.5);
    this._createMailbox(sRc - 7.8, 0, -14.2);
    this._createStopSign(sRc + 7.2, 0, -13.5);
    this._createTrafficCone(sRc - 5.2, 0, -11.4);
    this._createTrafficCone(sRc - 4.5, 0, -12.6);
    this._createTrashCan(sRc - 8.8, 0, -10.8);

    // 2. Hero POI 1: Pleasant Park Square (z = -102, right side)
    this._buildPleasantParkPOI(-102, chestIdx++);

    // 3. Hero POI 2: Retro 50s Gas Station (z = -270, left side)
    this._buildGasStationPOI(-270, chestIdx++);

    // 4. Hero POI 3: Highway Overpass Roadblock & Jackknifed Semi (z = -445)
    this._buildRoadblockPOI(-445, chestIdx++);

    // 5. Suburban Neighborhood Lots
    const carStyles = ['wagon', 'sedan', 'pickup'];
    for (let z = -24; z >= -585; z -= 34) {
      const rc = this.getRoadX(z);

      [-1, 1].forEach((side) => {
        const hz = z + (side > 0 ? -14 : 0);
        if (hz < -592) return;

        if (side > 0 && hz < -76 && hz > -134) return;
        if (side < 0 && hz < -244 && hz > -298) return;
        if (hz < -428 && hz > -464) return;

        const hrc = this.getRoadX(hz);
        const hx = hrc + side * 17.5;

        const pastelMat = this.materials.pastels[houseIdx % this.materials.pastels.length];
        const roofMats = [this.materials.roofCool, this.materials.roofWarm, this.materials.roofGreen];
        const roofMat = roofMats[houseIdx % roofMats.length];
        const isTwoStory = houseIdx % 3 === 1;
        const useGable = houseIdx % 2 === 0;

        const houseData = this._createDetailedHouse(
          houseIdx, hx, hz, side, pastelMat, roofMat, isTwoStory, useGable, hrc
        );
        this.houses.push(houseData);

        // Guaranteed indoor supply chest inside every house + Medkit pickup in every 2nd house!
        this._createSupplyChest(
          chestIdx++,
          hx + side * 2.2,
          0.26,
          hz + (houseIdx % 2 === 0 ? -2.0 : 2.0),
          true,
          side > 0 ? Math.PI / 2 : -Math.PI / 2
        );
        if (houseIdx % 2 === 1) {
          this._createMedkit(hx - side * 1.2, 0.32, hz + (houseIdx % 4 === 1 ? 2.4 : -2.4));
        }

        // Yard dressing: trees, hedges, enclosed picket fence, mailbox, driveway + parked car!
        this._createLushTree(hrc + side * 11.4, 0, hz + 9.2, 1.0 + (houseIdx % 3) * 0.22, houseIdx);
        this._createTrimmedHedge(hrc + side * 10.0, 0, hz - 7.8, 4.8, 0);
        this._createPicketFence(hrc + side * 13.5, 0, hz + 8.6, 7.2, Math.PI / 2);
        this._createMailbox(hrc + side * 7.8, 0, hz - 3.6);

        if (houseIdx % 2 === 0) {
          // Concrete driveway pad connecting street to parked car!
          const driveX = hrc + side * 11.4;
          const driveZ = hz + 6.4;
          const drive = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.2), this.materials.driveway);
          drive.rotation.x = -Math.PI / 2;
          drive.position.set(driveX, 0.06, driveZ);
          drive.receiveShadow = true;
          this.scene.add(drive);

          const carX = hrc + side * 10.6;
          this._createDetailedCar(carX, 0, driveZ, side > 0 ? Math.PI / 2 : -Math.PI / 2, houseIdx, carStyles[houseIdx % 3]);

          if (houseIdx % 4 === 0) {
            this._createSupplyChest(chestIdx++, carX + side * 2.4, 0.06, driveZ - 2.3, false, 0);
          }
        } else if (houseIdx % 3 === 0) {
          this._createSupplyChest(chestIdx++, hrc + side * 10.6, 0, hz - 6.0, false, 0);
        }

        if (houseIdx % 3 === 2) {
          this._createFireHydrant(hrc + side * 6.9, 0, hz + 4.5);
        }

        houseIdx++;
      });

      const poleX = rc + 7.4;
      this._createUtilityPole(poleX, 0, z);
      if (Math.abs(z) % 68 < 34) {
        this._createStreetLamp(rc - 7.4, 0, z - 8, 1);
      } else {
        this._createStreetLamp(rc + 7.4, 0, z - 16, -1);
      }
    }

    // Ridge ascent trees, boulders & final supply chest
    for (let z = -615; z >= -735; z -= 18) {
      const rc = this.getRoadX(z);
      const y = this.getGroundY(z);
      this._createLushTree(rc - 12 - (Math.abs(z) % 6), y, z, 1.35, Math.abs(z));
      this._createLushTree(rc + 12 + (Math.abs(z) % 5), y, z - 8, 1.25, Math.abs(z) + 3);
      this._createBoulder(rc - 9.5, y, z - 11, 1.5);
      this._createBoulder(rc + 10.5, y, z + 5, 1.3);
    }

    const ridgeMidZ = -675;
    this._createSupplyChest(
      chestIdx++,
      this.getRoadX(ridgeMidZ) + 6.8,
      this.getGroundY(ridgeMidZ),
      ridgeMidZ,
      false,
      -0.4
    );
  }

  _createDetailedHouse(id, cx, cz, side, wallMat, roofMat, isTwoStory, useGable, roadX) {
    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    this.scene.add(group);

    const W = 9.4;
    const D = 10.8;
    const H = isTwoStory ? 6.6 : 4.0;
    const T = 0.44;
    const doorW = 2.4;
    const doorH = 2.65;

    // Concrete front walkway linking porch directly to sidewalk!
    const porchEdgeWorldX = cx - side * (W * 0.5 + 2.2);
    const sidewalkEdgeWorldX = roadX + side * 7.8;
    const walkLen = Math.max(1.0, Math.abs(porchEdgeWorldX - sidewalkEdgeWorldX));
    const walkMidX = (porchEdgeWorldX + sidewalkEdgeWorldX) * 0.5;
    const walkway = new THREE.Mesh(new THREE.PlaneGeometry(walkLen + 0.6, 2.0), this.materials.driveway);
    walkway.rotation.x = -Math.PI / 2;
    walkway.position.set(walkMidX, 0.06, cz);
    walkway.receiveShadow = true;
    this.scene.add(walkway);

    // Brick foundation plinth
    const found = new THREE.Mesh(new THREE.BoxGeometry(W + 0.25, 0.34, D + 0.25), this.materials.brick);
    found.position.y = 0.17;
    found.receiveShadow = true;
    group.add(found);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(W - 0.15, 0.14, D - 0.15), this.materials.interiorFloor);
    floor.position.y = 0.26;
    floor.receiveShadow = true;
    group.add(floor);

    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.2), this.materials.rug);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.34, 0);
    rug.receiveShadow = true;
    group.add(rug);

    // Covered porch deck + steps + white columns + awning roof
    const porchX = -side * (W * 0.5 + 1.15);
    const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.30, 5.2), this.materials.woodPlank);
    porchDeck.position.set(porchX, 0.15, 0);
    porchDeck.receiveShadow = true;
    porchDeck.castShadow = true;
    group.add(porchDeck);

    const step = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.15, 2.4), this.materials.woodPlank);
    step.position.set(porchX - side * 1.35, 0.075, 0);
    group.add(step);

    [-2.2, 2.2].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.1, 0.22), this.materials.trimWhite);
      post.position.set(porchX - side * 0.9, 1.75, pz);
      post.castShadow = true;
      group.add(post);
    });

    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 5.8), roofMat);
    porchRoof.position.set(porchX - side * 0.15, 3.35, 0);
    porchRoof.rotation.z = side * 0.12;
    porchRoof.castShadow = true;
    group.add(porchRoof);

    const addWall = (lx, ly, lz, sx, sy, sz, mat = wallMat, collide = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      m.position.set(lx, ly, lz);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      if (collide) {
        this._addCollider(cx + lx - sx / 2, cx + lx + sx / 2, cz + lz - sz / 2, cz + lz + sz / 2, ly + sy / 2);
      }
    };

    const frontX = -side * (W / 2 - T / 2);
    const backX = side * (W / 2 - T / 2);
    const sideSegD = (D - doorW) / 2;

    addWall(frontX, H / 2 + 0.2, -(doorW / 2 + sideSegD / 2), T, H, sideSegD);
    addWall(frontX, H / 2 + 0.2, +(doorW / 2 + sideSegD / 2), T, H, sideSegD);
    addWall(frontX, doorH + (H - doorH) / 2 + 0.2, 0, T, H - doorH, doorW, wallMat, false);

    // White door jamb trim framing the open entry cleanly
    [-doorW / 2, doorW / 2].forEach((dz) => {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.52, doorH, 0.14), this.materials.trimWhite);
      jamb.position.set(frontX, doorH / 2 + 0.2, dz);
      group.add(jamb);
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, doorW + 0.24), this.materials.trimWhite);
    lintel.position.set(frontX, doorH + 0.24, 0);
    group.add(lintel);

    addWall(backX, H / 2 + 0.2, 0, T, H, D);
    addWall(0, H / 2 + 0.2, -D / 2 + T / 2, W, H, T);
    addWall(0, H / 2 + 0.2, +D / 2 - T / 2, W, H, T);

    // Corner trim pilasters & roofline fascia
    [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]].forEach(([tx, tz]) => {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.28, H + 0.2, 0.28), this.materials.trimWhite);
      trim.position.set(tx, H / 2 + 0.2, tz);
      group.add(trim);
    });
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(W + 0.9, 0.26, D + 0.9), this.materials.trimWhite);
    fascia.position.y = H + 0.25;
    group.add(fascia);

    const addWindow = (wy, wz, boarded) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.55, 2.05), this.materials.trimWhite);
      frame.position.set(frontX - side * 0.20, wy, wz);
      group.add(frame);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.20, 1.28, 1.78), this.materials.windowGlass);
      glass.position.set(frontX - side * 0.22, wy, wz);
      group.add(glass);
      if (boarded) {
        [-0.28, 0.24].forEach((py, pi) => {
          const plank = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.24, 2.25), this.materials.woodPlank);
          plank.position.set(frontX - side * 0.30, wy + py, wz);
          plank.rotation.x = pi === 0 ? 0.14 : -0.11;
          plank.castShadow = true;
          group.add(plank);
        });
      }
    };

    [-3.2, 3.2].forEach((wz) => addWindow(2.1, wz, true));
    if (isTwoStory) {
      [-3.1, 0, 3.1].forEach((wz) => addWindow(5.05, wz, false));
    }

    // Side-wall windows with decorative shutters (eliminates blank flat house side walls!)
    [-D / 2, D / 2].forEach((sideZ) => {
      const sgn = Math.sign(sideZ);
      [-1.8, 1.8].forEach((wx) => {
        const sFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 0.16), this.materials.trimWhite);
        sFrame.position.set(wx, 2.2, sideZ + sgn * 0.04);
        group.add(sFrame);
        const sGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.20, 0.20), this.materials.windowGlass);
        sGlass.position.set(wx, 2.2, sideZ + sgn * 0.06);
        group.add(sGlass);
        // Decorative wooden shutters flanking each side window
        [-1.08, 1.08].forEach((shx) => {
          const shut = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.45, 0.10), this.materials.darkWood);
          shut.position.set(wx + shx, 2.2, sideZ + sgn * 0.08);
          group.add(shut);
        });
      });
    });

    // Warm glowing porch lantern beside the front door (naturally draws the eye to enterable safe houses!)
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.22), this.materials.lampGlow);
    lantern.position.set(frontX - side * 0.32, 2.55, 1.55);
    group.add(lantern);
    const porchPool = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), this.materials.lampPool);
    porchPool.rotation.x = -Math.PI / 2;
    porchPool.position.set(porchX, 0.32, 0);
    group.add(porchPool);

    // Varied Architecture: True Pitched Gable Roof vs Hip Roof + Chimney!
    if (useGable) {
      const gable = new THREE.Mesh(createGableRoofGeo(W + 1.1, D + 1.0, 2.8), roofMat);
      gable.position.y = H + 0.35;
      gable.castShadow = true;
      gable.receiveShadow = true;
      group.add(gable);
    } else {
      const roofGeo = new THREE.ConeGeometry(Math.max(W, D) * 0.84, 2.8, 4);
      roofGeo.rotateY(Math.PI / 4);
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.y = H + 1.65;
      roof.scale.set(0.95, 1, 1.08);
      roof.castShadow = true;
      roof.receiveShadow = true;
      group.add(roof);
    }

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.8, 1.15), this.materials.brick);
    chimney.position.set(side * 2.4, H + 1.9, -2.6);
    chimney.castShadow = true;
    group.add(chimney);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 3.4), this.materials.darkWood);
    counter.position.set(side * 3.1, 0.78, -2.6);
    counter.castShadow = true;
    group.add(counter);

    const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 2.0), this.materials.woodPlank);
    table.position.set(side * 1.4, 0.72, 2.6);
    table.castShadow = true;
    group.add(table);

    return {
      id,
      centerX: cx,
      centerZ: cz,
      doorX: cx + frontX,
      doorZ: cz,
      innerBox: {
        minX: cx - W / 2 + 0.35,
        maxX: cx + W / 2 - 0.35,
        minZ: cz - D / 2 + 0.35,
        maxZ: cz + D / 2 - 0.35,
      },
    };
  }

  /**
   * HERO POI 1: Pleasant Park Square — Flagstone walkways, railed Gazebo with steps, hedges, benches, lush trees!
   */
  _buildPleasantParkPOI(cz, chestId) {
    const roadX = this.getRoadX(cz);
    const cx = roadX + 21;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    this.scene.add(g);

    // Flagstone park plaza & walkway connecting straight to the street sidewalk!
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 0.08, 16), this.materials.flagstone);
    plaza.position.y = 0.05;
    plaza.receiveShadow = true;
    g.add(plaza);

    const path = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), this.materials.flagstone);
    path.rotation.x = -Math.PI / 2;
    path.position.set(-7, 0.06, 0);
    path.receiveShadow = true;
    g.add(path);

    // Central Wooden Gazebo with steps & railings
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.5, 0.45, 8), this.materials.woodPlank);
    deck.position.y = 0.24;
    deck.receiveShadow = true;
    g.add(deck);

    const steps = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.24, 2.8), this.materials.woodPlank);
    steps.position.set(-5.6, 0.12, 0);
    g.add(steps);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.4, 8), this.materials.trimWhite);
      post.position.set(Math.cos(a) * 4.4, 2.0, Math.sin(a) * 4.4);
      post.castShadow = true;
      g.add(post);

      // Railings on every side except the street-facing entrance
      if (i !== 2 && i !== 3) {
        const nextA = ((i + 1) / 6) * Math.PI * 2;
        const mx = (Math.cos(a) + Math.cos(nextA)) * 2.2;
        const mz = (Math.sin(a) + Math.sin(nextA)) * 2.2;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 0.12), this.materials.trimWhite);
        rail.position.set(mx, 1.35, mz);
        rail.rotation.y = -((a + nextA) * 0.5) + Math.PI / 2;
        g.add(rail);
      }
    }

    const gazeboRoof = new THREE.Mesh(new THREE.ConeGeometry(6.1, 2.5, 8), this.materials.roofGreen);
    gazeboRoof.position.y = 4.85;
    gazeboRoof.castShadow = true;
    g.add(gazeboRoof);

    this._createTrimmedHedge(cx - 10, 0, cz - 9, 8.2, 0);
    this._createTrimmedHedge(cx - 10, 0, cz + 9, 8.2, 0);
    this._createParkBench(cx - 8.6, 0, cz - 4.8, -Math.PI / 2);
    this._createParkBench(cx - 8.6, 0, cz + 4.8, -Math.PI / 2);

    this._createLushTree(cx + 9.5, 0, cz - 11, 1.55, 11);
    this._createLushTree(cx + 10.5, 0, cz + 10, 1.45, 12);
    this._createLushTree(cx - 7, 0, cz - 16, 1.35, 13);
    this._createLushTree(cx - 7, 0, cz + 16, 1.30, 14);

    this._createSupplyChest(chestId, cx, 0.48, cz, true, -Math.PI / 2);
  }

  /**
   * HERO POI 2: True Commercial 50s Gas Station (Parapet flat-roof convenience store, glass storefront,
   * pump islands with bollards, hose arches, and 3D GAS sign with giant red gas canister & wheel!)
   */
  _buildGasStationPOI(cz, chestId) {
    const cx = this.getRoadX(cz) - 20;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    this.scene.add(g);

    // Concrete forecourt apron
    const pad = new THREE.Mesh(new THREE.BoxGeometry(20, 0.16, 28), this.materials.driveway);
    pad.position.set(2.5, 0.08, 0);
    pad.receiveShadow = true;
    g.add(pad);

    // Iconic tall GAS pole sign + 3D red gas canister + mounted tire (pure Fortnite Pleasant Park homage!)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 11.0, 10), this.materials.lampMetal);
    pole.position.set(11.6, 5.5, 10.8);
    pole.castShadow = true;
    g.add(pole);

    const signBox = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.4, 0.55), this.materials.gasSign);
    signBox.position.set(11.6, 9.8, 10.8);
    signBox.castShadow = true;
    g.add(signBox);

    // Sculpted 3D red gas canister with top handle & angled pour spout beside the sign
    const canister = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.85, 0.80), this.materials.gasRed);
    canister.position.set(14.8, 9.7, 10.8);
    canister.rotation.z = -0.08;
    canister.castShadow = true;
    g.add(canister);

    const canHandle = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.24), this.materials.gasRed);
    canHandle.position.set(14.7, 10.85, 10.8);
    canHandle.rotation.z = -0.08;
    g.add(canHandle);

    const canSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.72, 8), this.materials.bollardYellow);
    canSpout.position.set(15.55, 10.75, 10.8);
    canSpout.rotation.z = -0.58;
    g.add(canSpout);

    // Connect the wheel ornament cleanly to the sign pole with a steel bracket arm!
    const wheelBracket = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.16, 0.16), this.materials.lampMetal);
    wheelBracket.position.set(13.0, 8.2, 10.8);
    g.add(wheelBracket);

    const signWheel = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.24, 8, 14), this.materials.tire);
    signWheel.position.set(14.5, 8.2, 10.8);
    g.add(signWheel);

    // Steel-column pump canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.85, 13.8), this.materials.trimWhite);
    canopy.position.set(6.5, 4.85, 0);
    canopy.castShadow = true;
    g.add(canopy);

    const canopyStripe = new THREE.Mesh(new THREE.BoxGeometry(7.35, 0.36, 13.95), this.materials.gasRed);
    canopyStripe.position.set(6.5, 5.0, 0);
    g.add(canopyStripe);

    // Raised concrete pump island + yellow protective bollards + detailed fuel pumps
    const island = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.24, 11.2), this.materials.sidewalk);
    island.position.set(6.5, 0.22, 0);
    g.add(island);

    [-5.0, 5.0].forEach((bz) => {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.1, 8), this.materials.bollardYellow);
      bollard.position.set(6.5, 0.78, bz);
      bollard.castShadow = true;
      g.add(bollard);
    });

    [-4.2, 4.2].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 0.45), this.materials.gasRed);
      col.position.set(6.5, 2.35, pz);
      col.castShadow = true;
      g.add(col);
      this._addCollider(cx + 6.5 - 0.35, cx + 6.5 + 0.35, cz + pz - 0.35, cz + pz + 0.35, 4.6);

      const pumpZ = pz + (pz > 0 ? -1.8 : 1.8);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.85, 0.74), this.materials.gasRed);
      pump.position.set(6.5, 1.18, pumpZ);
      pump.castShadow = true;
      g.add(pump);

      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.48, 0.50), this.materials.trimWhite);
      screen.position.set(6.5, 1.62, pumpZ);
      g.add(screen);

      // Curved black fuel hose arch on each pump
      const hose = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 6, 12, Math.PI), this.materials.tire);
      hose.position.set(6.5, 1.22, pumpZ + 0.36);
      hose.rotation.y = Math.PI / 2;
      hose.rotation.z = Math.PI;
      g.add(hose);
    });

    // Blue outdoor ice chest cooler & trash bin beside storefront
    const cooler = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.15, 2.2), this.materials.gasBlue);
    cooler.position.set(1.2, 0.65, 4.4);
    cooler.castShadow = true;
    g.add(cooler);
    this._createTrashCan(cx + 1.4, 0.16, cz - 4.8);

    // True Flat-Roofed Commercial Convenience Store (enterable, glass storefront, parapet trim, rooftop AC!)
    const sx = -3.8;
    const sw = 8.4;
    const sd = 13.0;
    const sh = 4.2;
    const st = 0.42;

    const storeFloor = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.16, sd), this.materials.sidewalk);
    storeFloor.position.set(sx, 0.16, 0);
    g.add(storeFloor);

    const addStoreWall = (lx, ly, lz, wx, wy, wz, mat, collide = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(wx, wy, wz), mat);
      m.position.set(sx + lx, ly, lz);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      if (collide) {
        this._addCollider(cx + sx + lx - wx / 2, cx + sx + lx + wx / 2, cz + lz - wz / 2, cz + lz + wz / 2, ly + wy / 2);
      }
    };

    // Back, left, right walls
    addStoreWall(-sw / 2 + st / 2, sh / 2, 0, st, sh, sd, this.materials.brick);
    addStoreWall(0, sh / 2, -sd / 2 + st / 2, sw, sh, st, this.materials.brick);
    addStoreWall(0, sh / 2, sd / 2 - st / 2, sw, sh, st, this.materials.brick);

    // Front glass storefront split around wide 2.8m double-door opening!
    addStoreWall(sw / 2 - st / 2, sh / 2, -4.1, st, sh, 4.8, this.materials.trimWhite);
    addStoreWall(sw / 2 - st / 2, sh / 2, 4.1, st, sh, 4.8, this.materials.trimWhite);
    addStoreWall(sw / 2 - st / 2, 3.55, 0, st, 1.3, 3.4, this.materials.trimWhite, false);

    // Transparent commercial storefront windows revealing interior shelves!
    [-4.1, 4.1].forEach((wz) => {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 3.8), this.materials.storeGlass);
      glass.position.set(sx + sw / 2 + 0.04, 2.0, wz);
      g.add(glass);

      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.8, 3.0), this.materials.woodPlank);
      shelf.position.set(sx + 1.2, 1.05, wz);
      g.add(shelf);
    });

    // Flat roof + red parapet stripe + rooftop HVAC unit
    const flatRoof = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.6, 0.45, sd + 0.6), this.materials.trimWhite);
    flatRoof.position.set(sx, sh + 0.22, 0);
    flatRoof.castShadow = true;
    g.add(flatRoof);

    const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.7, 0.28, sd + 0.7), this.materials.gasBlue);
    roofStripe.position.set(sx, sh + 0.32, 0);
    g.add(roofStripe);

    const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 2.2), this.materials.chrome);
    hvac.position.set(sx - 1.2, sh + 0.9, -2.5);
    hvac.castShadow = true;
    g.add(hvac);

    this.houses.push({
      id: 900,
      centerX: cx + sx,
      centerZ: cz,
      doorX: cx + sx + sw / 2,
      doorZ: cz,
      innerBox: {
        minX: cx + sx - sw / 2 + 0.35,
        maxX: cx + sx + sw / 2 - 0.35,
        minZ: cz - sd / 2 + 0.35,
        maxZ: cz + sd / 2 - 0.35,
      },
    });

    this._createSupplyChest(chestId, cx + sx - 1.4, 0.24, cz, true, Math.PI / 2);
    this._createDetailedCar(cx + 8.8, 0, cz - 8.5, 0.28, 2, 'pickup');
  }

  _buildRoadblockPOI(cz, chestId) {
    const rx = this.getRoadX(cz);
    const g = new THREE.Group();
    g.position.set(rx, 0, cz);
    this.scene.add(g);

    const trailer = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.2, 10.5), this.materials.trimWhite);
    trailer.position.set(-2.4, 2.1, 0);
    trailer.rotation.y = 0.42;
    trailer.castShadow = true;
    trailer.receiveShadow = true;
    g.add(trailer);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.65, 10.55), this.materials.gasBlue);
    stripe.position.set(-2.4, 2.1, 0);
    stripe.rotation.y = 0.42;
    g.add(stripe);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.6, 3.6), this.materials.gasRed);
    cab.position.set(1.2, 1.5, -5.8);
    cab.rotation.y = -0.35;
    cab.castShadow = true;
    g.add(cab);

    this._addCollider(rx - 4.4, rx - 0.2, cz - 4.4, cz + 4.4, 3.8);
    this._addCollider(rx - 0.4, rx + 2.8, cz - 7.6, cz - 3.8, 3.0);

    this._createSupplyChest(chestId, rx - 6.8, 0, cz + 2.2, false, 0.6);
    this._createLushTree(rx + 12, 0, cz - 4, 1.4, 31);
    this._createLushTree(rx - 13, 0, cz + 6, 1.3, 32);
  }

  /**
   * Sculpted multi-branch tree with flared roots, textured bark, and vibrant backlit foliage clusters!
   */
  _createLushTree(x, y, z, scale = 1.0, seed = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.set(scale, scale, scale);
    this.scene.add(g);

    // Flared trunk base + main trunk
    const rootFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.68, 0.85, 8), this.materials.trunk);
    rootFlare.position.y = 0.42;
    rootFlare.castShadow = true;
    g.add(rootFlare);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 3.1, 8), this.materials.trunk);
    trunk.position.y = 2.0;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);

    // Angled upper branches feeding into the canopy
    [[-0.55, 0.45, 0.42], [0.55, -0.45, -0.38]].forEach(([bx, rz, rx]) => {
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.20, 1.6, 6), this.materials.trunk);
      branch.position.set(bx, 3.2, 0);
      branch.rotation.set(rx, 0, rz);
      g.add(branch);
    });

    const canopy = new THREE.Group();
    canopy.position.y = 3.35;
    g.add(canopy);

    const folMats = [this.materials.foliageRich, this.materials.foliageBright, this.materials.foliageDeep];
    const mat = folMats[seed % folMats.length];
    const topMat = this.materials.foliageBright;

    const blobs = [
      [0, 1.25, 0, 2.2, mat],
      [-1.15, 0.45, 0.72, 1.55, mat],
      [1.18, 0.55, -0.62, 1.62, mat],
      [-0.35, 0.7, -1.05, 1.4, mat],
      [0.15, 2.45, 0.15, 1.4, topMat],
    ];
    blobs.forEach(([bx, by, bz, br, mtr]) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 1), mtr);
      m.position.set(bx, by, bz);
      m.scale.set(1.06, 0.86, 1.06);
      m.castShadow = true;
      m.receiveShadow = true;
      canopy.add(m);
    });

    // Soft ground contact shadow / mulch ring under tree base
    const shadowDecal = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), this.materials.contactShadow);
    shadowDecal.rotation.x = -Math.PI / 2;
    shadowDecal.position.y = 0.05;
    g.add(shadowDecal);

    this.swayingTrees.push({ canopy, phase: seed * 1.37 });
    this._addCollider(x - 0.55 * scale, x + 0.55 * scale, z - 0.55 * scale, z + 0.55 * scale, 4 * scale);
  }

  /**
   * Sculpted organic rounded hedge row (overlapping leafy clusters instead of a cylinder log on a box!)
   */
  _createTrimmedHedge(x, y, z, length = 4.8, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.scene.add(g);

    const puffs = Math.max(3, Math.round(length / 1.15));
    for (let i = 0; i < puffs; i++) {
      const pz = -length / 2 + 0.55 + (i / Math.max(1, puffs - 1)) * (length - 1.1);
      const m = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.86, 1),
        i % 2 === 0 ? this.materials.hedge : this.materials.foliageRich
      );
      m.position.set(0, 0.72 + (i % 2) * 0.06, pz);
      m.scale.set(0.88, 0.92, 0.95);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }

    this._addCollider(x - 0.78, x + 0.78, z - length / 2, z + length / 2, 1.5);
  }

  _createPicketFence(x, y, z, length = 6.0, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.scene.add(g);

    [0.35, 0.92].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, length), this.materials.picketWhite);
      rail.position.y = ry;
      g.add(rail);
    });

    const count = Math.floor(length / 0.42);
    for (let i = 0; i <= count; i++) {
      const pz = -length / 2 + (i / count) * length;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.22, 0.22), this.materials.picketWhite);
      slat.position.set(0, 0.61, pz);
      slat.castShadow = true;
      g.add(slat);
    }
  }

  _createMailbox(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    this.scene.add(g);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.12), this.materials.darkWood);
    post.position.y = 0.58;
    post.castShadow = true;
    g.add(post);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.52), this.materials.lampMetal);
    box.position.y = 1.24;
    box.castShadow = true;
    g.add(box);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.06), this.materials.hydrantRed);
    flag.position.set(0.16, 1.30, 0.08);
    g.add(flag);
  }

  _createParkBench(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.scene.add(g);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.62), this.materials.darkWood);
    seat.position.y = 0.52;
    seat.castShadow = true;
    g.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.10), this.materials.darkWood);
    back.position.set(0, 0.88, -0.26);
    back.rotation.x = -0.18;
    back.castShadow = true;
    g.add(back);

    [-0.85, 0.85].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.58), this.materials.lampMetal);
      leg.position.set(lx, 0.26, 0);
      g.add(leg);
    });
  }

  _createFireHydrant(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    this.scene.add(g);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.72, 8), this.materials.hydrantRed);
    body.position.y = 0.36;
    body.castShadow = true;
    g.add(body);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), this.materials.hydrantRed);
    cap.position.y = 0.72;
    g.add(cap);
    const nozzles = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.48, 6), this.materials.chrome);
    nozzles.rotation.z = Math.PI / 2;
    nozzles.position.y = 0.55;
    g.add(nozzles);
  }

  _createStreetLamp(x, y, z, faceDir = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    this.scene.add(g);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 6.2, 8), this.materials.lampMetal);
    post.position.y = 3.1;
    post.castShadow = true;
    g.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.10, 0.10), this.materials.lampMetal);
    arm.position.set(faceDir * 0.75, 6.1, 0);
    g.add(arm);

    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.26), this.materials.lampGlow);
    bulb.position.set(faceDir * 1.4, 5.98, 0);
    g.add(bulb);

    // Warm translucent halo sprite + warm golden light pool on the sidewalk/road beneath!
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.dustSpriteTex,
        color: 0xffd278,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(faceDir * 1.4, 5.92, 0);
    halo.scale.set(2.2, 2.2, 1);
    g.add(halo);

    const pool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), this.materials.lampPool);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(faceDir * 1.4, 0.14, 0);
    g.add(pool);
  }

  _createStopSign(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.z = 0.06; // Slightly tilted apocalyptic touch
    this.scene.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 6), this.materials.chrome);
    pole.position.y = 1.4;
    pole.castShadow = true;
    g.add(pole);
    const sign = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 8), this.materials.stopSign);
    sign.rotation.x = Math.PI / 2;
    sign.rotation.z = Math.PI / 8;
    sign.position.y = 2.65;
    g.add(sign);
  }

  _createTrafficCone(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    this.scene.add(g);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), this.materials.coneOrange);
    base.position.y = 0.03;
    g.add(base);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.62, 8), this.materials.coneOrange);
    cone.position.y = 0.34;
    cone.castShadow = true;
    g.add(cone);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.12, 8), this.materials.trimWhite);
    stripe.position.y = 0.42;
    g.add(stripe);
  }

  _createTrashCan(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    this.scene.add(g);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.85, 10), this.materials.chrome);
    can.position.y = 0.42;
    can.castShadow = true;
    g.add(can);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 10), this.materials.chrome);
    lid.position.y = 0.86;
    g.add(lid);
  }

  /**
   * Sculpted car using beveled sloped-windshield/hood ExtrudeGeometry (sedan, wagon, pickup!)
   */
  _createDetailedCar(x, y, z, rotY, seed, style = 'sedan') {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.scene.add(g);

    const bodyMat = this.materials.carColors[seed % this.materials.carColors.length];
    const body = new THREE.Mesh(this.carGeos[style] || this.carGeos.sedan, bodyMat);
    body.position.y = 1.02;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Flush cabin side glass + sloped front windshield + chrome grille + ground contact shadow
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(1.94, 0.40, style === 'pickup' ? 1.05 : 2.02),
      this.materials.carGlass
    );
    glass.position.set(0, 1.36, style === 'pickup' ? -0.18 : 0.28);
    g.add(glass);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.08), this.materials.chrome);
    grille.position.set(0, 0.72, -2.35);
    g.add(grille);

    const carShadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.6), this.materials.contactShadow);
    carShadow.rotation.x = -Math.PI / 2;
    carShadow.position.y = 0.07;
    g.add(carShadow);

    // Chrome bumpers & lights
    [-2.36, 2.36].forEach((bz) => {
      const bump = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.18, 0.18), this.materials.chrome);
      bump.position.set(0, 0.48, bz);
      g.add(bump);
    });
    [-0.70, 0.70].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), this.materials.headlight);
      hl.position.set(hx, 0.78, -2.35);
      g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.08), this.materials.taillight);
      tl.position.set(hx, 0.78, 2.35);
      g.add(tl);
    });

    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.30, 8);
    hubGeo.rotateZ(Math.PI / 2);
    [
      [-1.04, 0.38, -1.38], [1.04, 0.38, -1.38],
      [-1.04, 0.38, 1.38], [1.04, 0.38, 1.38],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, this.materials.tire);
      w.position.set(wx, wy, wz);
      w.castShadow = true;
      g.add(w);
      const h = new THREE.Mesh(hubGeo, this.materials.chrome);
      h.position.set(wx, wy, wz);
      g.add(h);
    });

    this._addCollider(x - 1.4, x + 1.4, z - 2.3, z + 2.3, 1.75);
  }

  _createMedkit(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    this.scene.add(g);

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 0.46), this.materials.medkitWhite);
    box.position.y = 0.14;
    box.castShadow = true;
    g.add(box);

    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.09), this.materials.medkitGreen);
    cross1.position.y = 0.29;
    g.add(cross1);
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.28), this.materials.medkitGreen);
    cross2.position.y = 0.29;
    g.add(cross2);

    this.medkits.push({ x, y, z, taken: false, group: g });
  }

  _createSupplyChest(id, x, y, z, isIndoor, rotY = 0) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;
    this.scene.add(group);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.56, 0.68), this.materials.chestWood);
    base.position.y = 0.28;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    [-0.36, 0.36].forEach((sx) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.58, 0.72), this.materials.chestTrim);
      strap.position.set(sx, 0.29, 0);
      group.add(strap);
    });

    const glow = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.10, 0.60), this.materials.chestGlow);
    glow.position.y = 0.57;
    group.add(glow);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.58, -0.34);
    group.add(lidPivot);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.20, 0.72), this.materials.chestWood);
    lid.position.set(0, 0.10, 0.34);
    lid.castShadow = true;
    lidPivot.add(lid);

    const chestObj = {
      id, x, y, z, isIndoor,
      zoneProgress: this.getZoneProgress(z),
      opened: false, group, lidPivot, glow,
    };
    this.chests.push(chestObj);
    return chestObj;
  }

  _createUtilityPole(x, y, z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 9.6, 7), this.materials.poleWood);
    pole.position.set(x, y + 4.8, z);
    pole.castShadow = true;
    this.scene.add(pole);

    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 0.16), this.materials.poleWood);
    cross.position.set(x, y + 8.9, z);
    this.scene.add(cross);

    this.poleTops.push(new THREE.Vector3(x, y + 8.9, z));
  }

  _buildPowerLines() {
    for (let i = 0; i < this.poleTops.length - 1; i++) {
      const a = this.poleTops[i];
      const b = this.poleTops[i + 1];
      [-0.95, 0.95].forEach((offX) => {
        const pts = [];
        for (let s = 0; s <= 10; s++) {
          const t = s / 10;
          const sag = Math.sin(t * Math.PI) * 1.15;
          pts.push(
            new THREE.Vector3(
              THREE.MathUtils.lerp(a.x, b.x, t) + offX,
              THREE.MathUtils.lerp(a.y, b.y, t) - sag,
              THREE.MathUtils.lerp(a.z, b.z, t)
            )
          );
        }
        this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.materials.wire));
      });
    }
  }

  _createBoulder(x, y, z, scale = 1.0) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(scale, 0), this.materials.boulder);
    m.position.set(x, y + scale * 0.45, z);
    m.scale.set(1.3, 0.78, 1.08);
    m.rotation.set(0.2, x * 0.3, 0.1);
    m.castShadow = true;
    m.receiveShadow = true;
    this.scene.add(m);
  }

  /**
   * Tall stylized layered Fortnite Pine / Conifer tree for rich evergreen hillside skylines!
   */
  _createPineTree(x, y, z, scale = 1.0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.set(scale, scale, scale);
    this.scene.add(g);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 3.0, 7), this.materials.trunk);
    trunk.position.y = 1.5;
    trunk.castShadow = true;
    g.add(trunk);

    const tiers = [
      { y: 3.6, r: 2.5, h: 3.4, m: this.materials.foliageDeep },
      { y: 5.6, r: 2.0, h: 3.0, m: this.materials.foliageRich },
      { y: 7.4, r: 1.35, h: 2.5, m: this.materials.foliageBright },
    ];
    tiers.forEach((t) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 7), t.m);
      cone.position.y = t.y;
      cone.castShadow = true;
      g.add(cone);
    });
  }

  _buildLushHillsAndClouds() {
    // Dense layered Evergreen Pine + Oak hillside forest + rocky cliff boulders on BOTH flanks!
    for (let z = 14; z >= -745; z -= 11) {
      const rc = this.getRoadX(z);
      const baseY = this.getGroundY(z);
      [-1, 1].forEach((side) => {
        const o1 = 30 + ((Math.abs(z) * 5) % 10);
        const o2 = 44 + ((Math.abs(z) * 9) % 14);
        const o3 = 60 + ((Math.abs(z) * 13) % 16);
        if (Math.abs(z) % 22 === 0) {
          this._createLushTree(rc + side * o1, baseY + 0.6, z + side * 4, 1.35, Math.abs(z) + side);
          // Stepped faceted stylized cliff rock outcropping framing the valley flanks!
          const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(4.8, 0), this.materials.cliffRock);
          cliff.position.set(rc + side * (o1 + 10), baseY + 3.2, z - 4);
          cliff.scale.set(1.6, 1.15, 2.2);
          cliff.rotation.set(0.15, z * 0.1, 0.08);
          cliff.castShadow = true;
          cliff.receiveShadow = true;
          this.scene.add(cliff);
        } else {
          this._createPineTree(rc + side * o1, baseY + 0.8, z, 1.15 + (Math.abs(z) % 3) * 0.22);
        }
        this._createPineTree(rc + side * o2, baseY + 4.8, z - 5, 1.55);
        if (Math.abs(z) % 22 === 0) {
          this._createPineTree(rc + side * o3, baseY + 12.0, z + 3, 2.1);
        }
      });
    }

    // Randomized road manhole covers along the street (breaks up asphalt cleanly!)
    for (let z = -18; z >= -580; z -= 42) {
      const rc = this.getRoadX(z);
      const mh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 12), this.materials.lampMetal);
      mh.position.set(rc + ((z % 84 === 0) ? 2.4 : -2.4), 0.06, z);
      this.scene.add(mh);
    }

    // High-altitude soft painterly sunset cloud billboards (replaces low-flying pancake discs!)
    const cloudMat = new THREE.SpriteMaterial({
      map: this.textures.cloudSpriteTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    for (let i = 0; i < 18; i++) {
      const sp = new THREE.Sprite(cloudMat);
      const cz = -i * 58 + 20;
      const cx = Math.sin(i * 2.1) * 180 + this.getRoadX(cz);
      sp.position.set(cx, 105 + (i % 4) * 18, cz);
      const w = 95 + (i % 3) * 32;
      sp.scale.set(w, w * 0.48, 1);
      this.scene.add(sp);
      this.clouds.push(sp);
    }
  }

  /**
   * 2,200 instanced crossed alpha-cutout multi-blade grass & wildflower clusters (Fortnite ground richness!)
   */
  _buildInstancedGrassTufts() {
    const count = 8000;
    // Crossed X-plane geometry (2 perpendicular planes per tuft = 4 triangles, zero cone look!)
    const p1 = new THREE.PlaneGeometry(0.85, 0.68);
    p1.translate(0, 0.32, 0);
    const p2 = new THREE.PlaneGeometry(0.85, 0.68);
    p2.rotateY(Math.PI / 2);
    p2.translate(0, 0.32, 0);

    // Merge p1 and p2 into a single lightweight BufferGeometry
    const merged = new THREE.BufferGeometry();
    const posArr = new Float32Array(p1.attributes.position.array.length * 2);
    posArr.set(p1.attributes.position.array, 0);
    posArr.set(p2.attributes.position.array, p1.attributes.position.array.length);
    const uvArr = new Float32Array(p1.attributes.uv.array.length * 2);
    uvArr.set(p1.attributes.uv.array, 0);
    uvArr.set(p2.attributes.uv.array, p1.attributes.uv.array.length);
    const normArr = new Float32Array(p1.attributes.normal.array.length * 2);
    normArr.set(p1.attributes.normal.array, 0);
    normArr.set(p2.attributes.normal.array, p1.attributes.normal.array.length);

    const idx1 = p1.index.array;
    const idxArr = new Uint16Array(idx1.length * 2);
    idxArr.set(idx1, 0);
    for (let i = 0; i < idx1.length; i++) idxArr[idx1.length + i] = idx1[i] + 4;

    merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    merged.setIndex(new THREE.BufferAttribute(idxArr, 1));

    const tuftMat = new THREE.MeshStandardMaterial({
      map: this.textures.grassCardTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      emissive: 0x163012,
      emissiveIntensity: 0.18,
      roughness: 0.88,
    });

    const inst = new THREE.InstancedMesh(merged, tuftMat, count);
    inst.receiveShadow = true;
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const z = this.startZ - Math.random() * (this.startZ - this.ridgeStartZ);
      const rc = this.getRoadX(z);
      const side = Math.random() < 0.5 ? -1 : 1;
      const dist = 8.1 + Math.random() * 26;
      const x = rc + side * dist;
      if (this.isInsideAnyHouse(x, z)) {
        dummy.scale.set(0, 0, 0);
      } else {
        dummy.position.set(x, this.getGroundY(z), z);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        const s = 0.72 + Math.random() * 0.75;
        dummy.scale.set(s, s, s);
      }
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this.scene.add(inst);
  }

  _buildAmbientDust() {
    // Soft glowing circular pollen motes (ZERO hard square pixels!)
    const count = 160;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = (Math.random() - 0.2) * 11;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.dustSpriteTex,
      color: 0xffe8a8,
      size: 0.16,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  _buildExtractionHilltop() {
    const ex = this.getRoadX(this.extractZ);
    const ey = this.extractY;
    const ez = this.extractZ;

    const group = new THREE.Group();
    group.position.set(ex, ey, ez);
    this.scene.add(group);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 0.6, 16), this.materials.helipad);
    pad.position.y = 0.2;
    pad.receiveShadow = true;
    group.add(pad);

    const ring = new THREE.Mesh(new THREE.RingGeometry(8.6, 9.4, 24), this.materials.helipadPaint);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.52;
    group.add(ring);

    const hLeft = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 6.2), this.materials.helipadPaint);
    hLeft.position.set(-2.2, 0.52, 0);
    group.add(hLeft);
    const hRight = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 6.2), this.materials.helipadPaint);
    hRight.position.set(2.2, 0.52, 0);
    group.add(hRight);
    const hMid = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.05, 1.1), this.materials.helipadPaint);
    hMid.position.set(0, 0.52, 0);
    group.add(hMid);

    // Soft vertical-fade atmospheric extraction light pillar (no hard solid stick!)
    const beamGeo = new THREE.CylinderGeometry(3.2, 8.5, 220, 16, 1, true);
    this.beaconMat = createSoftBeaconMaterial();
    const beam = new THREE.Mesh(beamGeo, this.beaconMat);
    beam.position.y = 110;
    group.add(beam);

    const tower = new THREE.Group();
    tower.position.set(-16, 0, -6);
    group.add(tower);
    for (let s = 0; s < 8; s++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(1.9 - s * 0.20, 2.15 - s * 0.20, 6.5, 4),
        s % 2 === 0 ? this.materials.towerRed : this.materials.towerWhite
      );
      seg.position.y = s * 6.5 + 3.25;
      seg.castShadow = true;
      tower.add(seg);
    }

    this.helicopter = this._buildHelicopter();
    this.helicopter.root.position.set(ex, ey + 0.6, ez - 2.5);
    this.scene.add(this.helicopter.root);
  }

  _buildHelicopter() {
    const root = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xe68b35, roughness: 0.40, metalness: 0.22 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.50 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.48, metalness: 0.52 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x2f495e, roughness: 0.16, metalness: 0.68 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.2, 5.8), hullMat);
    body.position.set(0, 2.0, 0);
    body.castShadow = true;
    root.add(body);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.44, 5.85), stripeMat);
    stripe.position.set(0, 1.85, 0);
    root.add(stripe);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.25, 2.0), glassMat);
    cockpit.position.set(0, 2.2, 2.4);
    cockpit.rotation.x = 0.22;
    root.add(cockpit);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.72, 5.6), hullMat);
    tail.position.set(0, 2.35, -5.2);
    tail.castShadow = true;
    root.add(tail);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.8, 1.1), stripeMat);
    tailFin.position.set(0, 3.0, -7.7);
    root.add(tailFin);

    [-1.4, 1.4].forEach((sx) => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 5.2, 8), darkMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.15, 0.2);
      root.add(skid);

      [-1.4, 1.4].forEach((sz) => {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6), darkMat);
        strut.position.set(sx * 0.85, 0.65, sz);
        strut.rotation.z = sx > 0 ? 0.22 : -0.22;
        root.add(strut);
      });
    });

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 3.45, 0.2);
    root.add(mainRotor);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.6, 8), darkMat);
    mast.position.y = -0.25;
    mainRotor.add(mast);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 5.6), darkMat);
      blade.rotation.y = (i * Math.PI) / 2;
      blade.position.set(Math.sin(blade.rotation.y) * 2.8, 0, Math.cos(blade.rotation.y) * 2.8);
      mainRotor.add(blade);
    }

    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.45, 3.1, -7.8);
    root.add(tailRotor);
    for (let i = 0; i < 2; i++) {
      const tb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.7, 0.18), darkMat);
      tb.rotation.x = (i * Math.PI) / 2;
      tailRotor.add(tb);
    }

    return { root, mainRotor, tailRotor };
  }
}
