import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function finalizeTex(canvas, repeatX = 1, repeatY = 1, anisotropy = 4) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createWorldTextures(renderer) {
  const aniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;

  // 1. Crisp Stylized Weathered Asphalt
  const roadTex = (() => {
    const { c, ctx } = makeCanvas(512, 1024);
    ctx.fillStyle = '#4c515a';
    ctx.fillRect(0, 0, 512, 1024);

    const wearGrad = ctx.createLinearGradient(0, 0, 512, 0);
    wearGrad.addColorStop(0.0, 'rgba(24,27,34,0.22)');
    wearGrad.addColorStop(0.24, 'rgba(240,234,220,0.06)');
    wearGrad.addColorStop(0.5, 'rgba(24,27,34,0.12)');
    wearGrad.addColorStop(0.76, 'rgba(240,234,220,0.06)');
    wearGrad.addColorStop(1.0, 'rgba(24,27,34,0.22)');
    ctx.fillStyle = wearGrad;
    ctx.fillRect(0, 0, 512, 1024);

    for (let i = 0; i < 1400; i++) {
      const rx = hash2(i, 1) * 512;
      const ry = hash2(i, 2) * 1024;
      const rw = 2 + hash2(i, 3) * 5;
      const rh = 6 + hash2(i, 4) * 22;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,232,0.03)' : 'rgba(20,22,28,0.045)';
      ctx.fillRect(rx, ry, rw, rh);
    }

    ctx.fillStyle = 'rgba(244, 238, 224, 0.68)';
    ctx.fillRect(20, 0, 10, 1024);
    ctx.fillRect(482, 0, 10, 1024);

    ctx.fillStyle = 'rgba(246, 200, 90, 0.88)';
    for (let y = 32; y < 1024; y += 128) {
      ctx.fillRect(250, y, 12, 66);
    }

    return finalizeTex(c, 1, 46, aniso);
  })();

  // 2. High-Frequency Crisp Painterly Grass
  const grassTex = (() => {
    const { c, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = '#5da048';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 65; i++) {
      const x = hash2(i, 8) * 512;
      const y = hash2(i, 9) * 512;
      const r = 24 + hash2(i, 10) * 52;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(136, 198, 86, 0.18)' : 'rgba(54, 114, 48, 0.16)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 2400; i++) {
      const x = hash2(i, 11) * 512;
      const y = hash2(i, 12) * 512;
      const w = 2 + hash2(i, 13) * 3;
      const h = 7 + hash2(i, 14) * 14;
      const pick = i % 4;
      ctx.fillStyle =
        pick === 0 ? 'rgba(148, 210, 92, 0.44)' :
        pick === 1 ? 'rgba(62, 124, 52, 0.42)' :
        pick === 2 ? 'rgba(196, 218, 108, 0.28)' :
        'rgba(46, 98, 42, 0.36)';
      ctx.fillRect(x, y, w, h);
    }
    return finalizeTex(c, 34, 110, aniso);
  })();

  // 3. Painted Clapboard Siding
  const sidingTex = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#eceae4';
    ctx.fillRect(0, 0, 256, 256);
    const planks = 10;
    const ph = 256 / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      const g = ctx.createLinearGradient(0, y, 0, y + ph);
      g.addColorStop(0.0, '#ffffff');
      g.addColorStop(0.76, '#eae6dc');
      g.addColorStop(1.0, '#c6c0b4');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, 256, ph);
      ctx.fillStyle = 'rgba(35, 38, 48, 0.24)';
      ctx.fillRect(0, y + ph - 2, 256, 2);
    }
    return finalizeTex(c, 3, 2, aniso);
  })();

  // 4. Roof Shingles
  const shingleTex = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#d4d0cc';
    ctx.fillRect(0, 0, 256, 256);
    const rows = 8;
    const cols = 6;
    const rh = 256 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + offset;
        const y = r * rh;
        const shade = 205 + Math.floor(hash2(col + 10, r + 20) * 32);
        ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 4})`;
        ctx.fillRect(x + 2, y + 2, cw - 3, rh - 3);
        ctx.fillStyle = 'rgba(25, 28, 35, 0.24)';
        ctx.fillRect(x, y + rh - 3, cw, 3);
      }
    }
    return finalizeTex(c, 4, 4, aniso);
  })();

  // 5. Concrete Sidewalk Slabs
  const sidewalkTex = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#e0d9cc';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 120; i++) {
      const x = hash2(i, 31) * 256;
      const y = hash2(i, 32) * 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,252,244,0.20)' : 'rgba(95,90,82,0.12)';
      ctx.fillRect(x, y, 16, 12);
    }
    ctx.fillStyle = 'rgba(72, 68, 62, 0.36)';
    ctx.fillRect(0, 126, 256, 4);
    ctx.fillRect(0, 252, 256, 4);
    ctx.fillRect(0, 0, 4, 256);
    ctx.fillRect(252, 0, 4, 256);
    return finalizeTex(c, 1, 75, aniso);
  })();

  // 6. Stylized Brick
  const brickTex = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#c8bfb2';
    ctx.fillRect(0, 0, 256, 256);
    const rows = 8;
    const cols = 4;
    const rh = 256 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + off;
        const y = r * rh;
        const v = hash2(col + 3, r + 7);
        ctx.fillStyle = `rgb(${168 + Math.floor(v * 34)},${86 + Math.floor(v * 20)},${68 + Math.floor(v * 16)})`;
        ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
      }
    }
    return finalizeTex(c, 5, 3, aniso);
  })();

  // 7. Painted Foliage Texture
  const foliageTex = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#4e9644';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 340; i++) {
      const x = hash2(i, 51) * 256;
      const y = hash2(i, 52) * 256;
      const r = 7 + hash2(i, 53) * 14;
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(132, 206, 86, 0.58)' :
        i % 3 === 1 ? 'rgba(54, 118, 52, 0.45)' :
        'rgba(182, 224, 102, 0.36)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return finalizeTex(c, 2, 2, aniso);
  })();

  // 8. Tree Bark Texture
  const barkTex = (() => {
    const { c, ctx } = makeCanvas(128, 256);
    ctx.fillStyle = '#8b664b';
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 80; i++) {
      const x = hash2(i, 71) * 128;
      const y = hash2(i, 72) * 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(54,36,22,0.32)' : 'rgba(168,128,92,0.28)';
      ctx.fillRect(x, y, 4 + (i % 5), 24 + (i % 35));
    }
    return finalizeTex(c, 2, 2, aniso);
  })();

  // 9. Retro 50s GAS Sign
  const gasSignTex = (() => {
    const { c, ctx } = makeCanvas(512, 256);
    ctx.fillStyle = '#1e5b96';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#f8efe0';
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, 484, 228);
    ctx.fillStyle = '#d9483b';
    ctx.fillRect(28, 28, 456, 62);
    ctx.fillStyle = '#fff8eb';
    ctx.font = '800 132px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GAS', 256, 158);
    ctx.font = '700 30px Plus Jakarta Sans, sans-serif';
    ctx.fillText('SUNBLEACHED SERVICE', 256, 60);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    return tex;
  })();

  // 10. Soft Radial Glow Sprite (pollen motes + streetlamp halos)
  const dustSpriteTex = (() => {
    const { c, ctx } = makeCanvas(64, 64);
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0.0, 'rgba(255, 248, 214, 1.0)');
    g.addColorStop(0.35, 'rgba(255, 224, 146, 0.55)');
    g.addColorStop(1.0, 'rgba(255, 200, 110, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();

  // 11. Alpha-Cutout Multi-Blade Painted Grass & Wildflower Card (replaces green cones!)
  const grassCardTex = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);

    const blades = [
      { bx: 38, tipX: 16, tipY: 95, w: 18, col: '#4a8f3d' },
      { bx: 68, tipX: 52, tipY: 56, w: 20, col: '#63b04a' },
      { bx: 102, tipX: 94, tipY: 36, w: 22, col: '#7ec756' },
      { bx: 132, tipX: 146, tipY: 28, w: 22, col: '#8ad15e' },
      { bx: 162, tipX: 184, tipY: 54, w: 20, col: '#69b54d' },
      { bx: 192, tipX: 218, tipY: 82, w: 18, col: '#529c42' },
      { bx: 214, tipX: 242, tipY: 118, w: 16, col: '#45873a' },
      { bx: 120, tipX: 112, tipY: 88, w: 26, col: '#5aa646' },
    ];

    blades.forEach((b) => {
      const grad = ctx.createLinearGradient(0, 256, 0, b.tipY);
      grad.addColorStop(0, '#366e30');
      grad.addColorStop(1, b.col);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(b.bx - b.w / 2, 256);
      ctx.quadraticCurveTo(b.bx, (256 + b.tipY) * 0.5, b.tipX, b.tipY);
      ctx.quadraticCurveTo(b.bx + b.w * 0.35, (256 + b.tipY) * 0.52, b.bx + b.w / 2, 256);
      ctx.closePath();
      ctx.fill();
    });

    // Tiny sunlit wildflower flecks
    [[64, 112, '#fff5b8'], [178, 96, '#ffe07d'], [126, 72, '#ffffff']].forEach(([fx, fy, col]) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(fx, fy, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();

  // 12. Painterly Feathered Sunset Cloud Billboard Texture (replaces dodecahedron pancake discs!)
  const cloudSpriteTex = (() => {
    const { c, ctx } = makeCanvas(512, 256);
    ctx.clearRect(0, 0, 512, 256);

    const puffs = [
      [140, 155, 82, 0.72],
      [215, 115, 96, 0.88],
      [295, 122, 92, 0.86],
      [372, 156, 76, 0.70],
      [256, 158, 118, 0.82],
    ];

    puffs.forEach(([px, py, pr, a]) => {
      const g = ctx.createRadialGradient(px, py - pr * 0.25, pr * 0.12, px, py, pr);
      g.addColorStop(0.0, `rgba(255, 244, 220, ${a})`);
      g.addColorStop(0.45, `rgba(252, 212, 174, ${a * 0.85})`);
      g.addColorStop(0.78, `rgba(208, 148, 166, ${a * 0.45})`);
      g.addColorStop(1.0, 'rgba(186, 128, 158, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();

  // 13. Soft Ground Contact Shadow & Mulch Ring Decal
  const contactShadowTex = (() => {
    const { c, ctx } = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
    g.addColorStop(0.0, 'rgba(18, 22, 28, 0.58)');
    g.addColorStop(0.55, 'rgba(22, 26, 32, 0.26)');
    g.addColorStop(1.0, 'rgba(22, 26, 32, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    return tex;
  })();

  // 14. STOP Sign Texture
  const stopSignTex = (() => {
    const { c, ctx } = makeCanvas(128, 128);
    ctx.fillStyle = '#cf382e';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#f8f2e6';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 112, 112);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 36px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STOP', 64, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();

  return {
    roadTex,
    grassTex,
    sidingTex,
    shingleTex,
    sidewalkTex,
    brickTex,
    foliageTex,
    barkTex,
    gasSignTex,
    dustSpriteTex,
    grassCardTex,
    cloudSpriteTex,
    contactShadowTex,
    stopSignTex,
  };
}
