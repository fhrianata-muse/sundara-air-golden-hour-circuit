// world-textures.js — every texture in the game is painted on a canvas at load:
// the island's ground paint, the runway markings, the cockpit panel and the
// aircraft livery. Nothing is fetched, so the game runs fully offline.

function makePaintCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The island ground paint. A per-pixel base pass colours by height and slope
// (sea, shallows, sand, grass, dry gold, rock, forest), then vector details go
// over it at full resolution: field patchwork, roads, the town grid, the river.
function paintIslandTexture(heightAt, layout) {
  const W = 2048, H = 1536;
  const base = makePaintCanvas(1024, 768);
  const bctx = base.getContext('2d');
  const img = bctx.createImageData(1024, 768);
  const worldX = (u) => layout.minX + (u / 1024) * (layout.maxX - layout.minX);
  const worldZ = (v) => layout.minZ + (v / 768) * (layout.maxZ - layout.minZ);
  const grain = seededRandom(5150);
  const grainRow = new Float32Array(1024);
  for (let v = 0; v < 768; v++) {
    for (let u = 0; u < 1024; u++) grainRow[u] = grain() * 2 - 1;
    for (let u = 0; u < 1024; u++) {
      const x = worldX(u), z = worldZ(v);
      const h = heightAt(x, z);
      const slope = Math.abs(heightAt(x + 14, z) - h) + Math.abs(heightAt(x, z + 14) - h);
      const patch = Math.sin(x * 0.011 + z * 0.004) * Math.cos(z * 0.009 - x * 0.003);
      let r, g, b;
      if (h < -2.5) { r = 23; g = 97; b = 125; }                    // deep sea
      else if (h < 0.4) { r = 47; g = 163; b = 160; }               // shallows
      else if (h < 1.6) { r = 236; g = 217; b = 160; }              // sand
      else if (slope > 9) { r = 128; g = 116; b = 98; }             // rock
      else if (h > 30) { r = 61; g = 112; b = 56; }                 // forest highland
      else if (h > 13 && patch > 0.25) { r = 74; g = 128; b = 58; } // woodland patches
      else if (h > 14) { r = 105; g = 168; b = 79; }                // grass
      else { r = 143; g = 191; b = 90; }                            // lowland green
      const n = grainRow[u] * 8 + grain() * 6 - 3;
      const i = (v * 1024 + u) * 4;
      img.data[i] = r + n; img.data[i + 1] = g + n; img.data[i + 2] = b + n; img.data[i + 3] = 255;
    }
  }
  bctx.putImageData(img, 0, 0);

  const canvas = makePaintCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(base, 0, 0, W, H);
  const px = (x) => ((x - layout.minX) / (layout.maxX - layout.minX)) * W;
  const pz = (z) => ((z - layout.minZ) / (layout.maxZ - layout.minZ)) * H;
  const rand = seededRandom(20261127);

  // Field patchwork across the southern and western lowlands: saturated
  // blocks with dark hedge borders, so the patchwork reads from altitude.
  const fieldTones = ['#6da544', '#b7a13e', '#7c9a3f', '#96684a', '#5d8f3e', '#c2b356', '#87a83b'];
  for (let i = 0; i < 300; i++) {
    const cx = -1080 + rand() * 1750, cz = -60 + rand() * 780;
    if (heightAt(cx, cz) < 2 || heightAt(cx, cz) > 15) continue;
    const w = 60 + rand() * 130, d = 45 + rand() * 100;
    const fx = px(cx - w / 2), fz = pz(cz - d / 2);
    const fw = (w / (layout.maxX - layout.minX)) * W, fd = (d / (layout.maxZ - layout.minZ)) * H;
    ctx.fillStyle = fieldTones[(rand() * fieldTones.length) | 0];
    ctx.globalAlpha = 0.88 + rand() * 0.12;
    ctx.fillRect(fx, fz, fw, fd);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(38,58,28,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeRect(fx, fz, fw, fd);
  }

  // The river: sandy banks, a wide saturated water ribbon, a light centre
  // line — wide and blue enough to read as a river from circuit altitude.
  const drawRiver = (width, style) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    layout.riverPoints.forEach(([x, z], i) => { if (i === 0) ctx.moveTo(px(x), pz(z)); else ctx.lineTo(px(x), pz(z)); });
    ctx.stroke();
  };
  drawRiver(44, '#d9c491');
  drawRiver(27, '#1f7fd1');
  drawRiver(9, '#63b8e8');

  // Roads: a coastal road around the island and a spur to the runway.
  ctx.strokeStyle = '#6d6a61';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const rx = Math.cos(a) * 830, rz = Math.sin(a) * 560;
    if (heightAt(rx, rz) < 1.2) continue;
    if (i === 0) ctx.moveTo(px(rx), pz(rz)); else ctx.lineTo(px(rx), pz(rz));
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px(layout.town.x), pz(layout.town.z));
  ctx.lineTo(px(layout.runway.x), pz(layout.runway.z));
  ctx.stroke();

  // The town sits on a pale ground plate with a dark road grid, so the
  // settlement reads as a town from the air before the houses resolve.
  ctx.fillStyle = '#c9bda6';
  ctx.fillRect(px(layout.town.x - 165), pz(layout.town.z - 135), (330 / (layout.maxX - layout.minX)) * W, (270 / (layout.maxZ - layout.minZ)) * H);
  ctx.strokeStyle = '#5d594f';
  ctx.lineWidth = 6;
  for (let g = -4; g <= 4; g++) {
    ctx.beginPath();
    ctx.moveTo(px(layout.town.x + g * 34), pz(layout.town.z - 130));
    ctx.lineTo(px(layout.town.x + g * 34), pz(layout.town.z + 130));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px(layout.town.x - 160), pz(layout.town.z + g * 34));
    ctx.lineTo(px(layout.town.x + 160), pz(layout.town.z + g * 34));
    ctx.stroke();
  }

  // The town: a tight grid of pale blocks with terracotta and slate roofs.
  const roofTones = ['#b0563a', '#7a8894', '#c97b4a', '#8a6a4e', '#a34a34'];
  for (let gx = -4; gx <= 4; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      if (rand() < 0.18) continue;
      const bx = layout.town.x + gx * 34 + (rand() - 0.5) * 8;
      const bz = layout.town.z + gz * 34 + (rand() - 0.5) * 8;
      ctx.fillStyle = roofTones[(rand() * roofTones.length) | 0];
      ctx.fillRect(px(bx - 11), pz(bz - 8), 15, 11);
    }
  }

  // The runway strip painted under its crisp geometry deck.
  ctx.fillStyle = '#43474b';
  ctx.fillRect(px(layout.runway.x - 20), pz(layout.runway.z - 370), (40 / (layout.maxX - layout.minX)) * W, (740 / (layout.maxZ - layout.minZ)) * H);

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.encoding = THREE.sRGBEncoding;
  return texture;
}

// The wing skin: warm white with panel lines, rib stitching, a root walkway
// and an orange cheatline — so the wing reads as a built, painted surface
// from above instead of a blank slab. Painted in planform space (u = span
// root→tip, v = chord trailing→leading); the extrude UVs are shape coords,
// so the material sets repeat/offset to map them onto this canvas.
function paintWingTexture() {
  const canvas = makePaintCanvas(1024, 512);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#efe9db');
  grad.addColorStop(0.55, '#f5f1e6');
  grad.addColorStop(1, '#f8f4ea');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);
  // Rib stitching: fine spanwise lines.
  ctx.strokeStyle = 'rgba(70,70,76,0.16)';
  ctx.lineWidth = 2;
  for (let x = 42; x < 1024; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
  }
  // Panel lines across the chord.
  ctx.strokeStyle = 'rgba(60,60,66,0.38)';
  ctx.lineWidth = 3;
  for (const v of [0.25, 0.55, 0.80]) {
    const y = (1 - v) * 512;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
  }
  // The orange cheatline along the leading edge.
  ctx.fillStyle = 'rgba(232,106,42,0.9)';
  ctx.fillRect(0, (1 - 0.90) * 512, 1024, 12);
  // Root walkway: the dark non-slip strip beside the fuselage.
  ctx.fillStyle = 'rgba(42,42,46,0.55)';
  ctx.fillRect(0, 60, 105, 392);
  ctx.strokeStyle = 'rgba(30,30,34,0.7)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 60, 105, 392);
  // faint grime streaks blown back from the leading edge.
  const rand = seededRandom(4242);
  ctx.fillStyle = 'rgba(90,84,70,0.05)';
  for (let i = 0; i < 46; i++) {
    const x = rand() * 1024, y = rand() * 120, len = 60 + rand() * 150;
    ctx.fillRect(x, y, 5, len);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / 5.62, 1 / 1.97);
  texture.offset.set(0, 0.518);
  texture.anisotropy = 8;
  texture.encoding = THREE.sRGBEncoding;
  return texture;
}

// The runway deck: dark asphalt, threshold bars, centreline dashes, numerals.
function paintRunwayTexture() {
  const canvas = makePaintCanvas(256, 1024);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#3c4043';
  ctx.fillRect(0, 0, 256, 1024);
  const rand = seededRandom(77);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(rand() * 256, rand() * 1024, 2.4, 2.4);
  }
  ctx.fillStyle = '#f5f2e8';
  for (let i = 0; i < 8; i++) ctx.fillRect(18 + i * 28, 26, 15, 62);          // threshold bars, south end
  for (let i = 0; i < 8; i++) ctx.fillRect(18 + i * 28, 936, 15, 62);         // threshold bars, north end
  for (let z = 130; z < 900; z += 84) ctx.fillRect(121, z, 14, 46);          // centreline
  ctx.save();
  ctx.translate(128, 190);
  ctx.font = 'bold 92px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('27', 0, 0);
  ctx.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.encoding = THREE.sRGBEncoding;
  return texture;
}

// The cockpit panel: dark crinkle finish, six lit gauge faces, placards.
// Needles are separate 3D meshes laid over the faces (see aircraft.js).
function paintPanelTexture() {
  const canvas = makePaintCanvas(1024, 512);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#22262b';
  ctx.fillRect(0, 0, 1024, 512);
  const rand = seededRandom(9);
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.2)';
    ctx.fillRect(rand() * 1024, rand() * 512, 2, 2);
  }
  const gauges = [
    { x: 150, y: 150, r: 104, label: 'AIRSPEED', unit: 'km/h' },
    { x: 400, y: 150, r: 104, label: 'ATTITUDE', unit: '' },
    { x: 650, y: 150, r: 104, label: 'ALTIMETER', unit: 'm' },
    { x: 875, y: 150, r: 92, label: 'HEADING', unit: 'deg' },
    { x: 275, y: 385, r: 84, label: 'VERT SPEED', unit: 'm/s' },
    { x: 520, y: 385, r: 84, label: 'RPM', unit: 'x100' },
    { x: 745, y: 385, r: 84, label: 'FUEL', unit: 'gal' },
  ];
  for (const g of gauges) {
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.r + 9, 0, Math.PI * 2);
    ctx.fillStyle = '#c8ccd2';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
    ctx.fillStyle = '#10151b';
    ctx.fill();
    ctx.strokeStyle = '#e8f2fa';
    ctx.fillStyle = '#e8f2fa';
    ctx.lineWidth = 3;
    for (let t = 0; t < 12; t++) {
      const a = (t / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(g.x + Math.cos(a) * (g.r - 16), g.y + Math.sin(a) * (g.r - 16));
      ctx.lineTo(g.x + Math.cos(a) * (g.r - 4), g.y + Math.sin(a) * (g.r - 4));
      ctx.stroke();
    }
    if (g.label === 'ATTITUDE') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r - 6, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#3a7ca5';
      ctx.fillRect(g.x - g.r, g.y - g.r, g.r * 2, g.r);
      ctx.fillStyle = '#7a5a38';
      ctx.fillRect(g.x - g.r, g.y, g.r * 2, g.r);
      ctx.restore();
    }
    ctx.font = 'bold 21px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(g.label, g.x, g.y + g.r - 26);
    ctx.font = '16px Arial';
    ctx.fillStyle = '#ffb02e';
    ctx.fillText(g.unit, g.x, g.y + 34);
  }
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 25px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('KESTREL M-2', 28, 46);
  ctx.fillStyle = '#e8f2fa';
  ctx.font = '19px Arial';
  ctx.fillText('SUNDARA AIR', 28, 486);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.encoding = THREE.sRGBEncoding;
  return texture;
}

// The livery band for the fuselage: warm white with a sunset-orange cheatline
// and a deep-sea tail band, drawn once and wrapped around the lathe body.
function paintLiveryTexture() {
  const canvas = makePaintCanvas(1024, 256);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2ede2';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = '#e86a2a';
  ctx.fillRect(0, 148, 1024, 30);
  ctx.fillStyle = '#175d7d';
  ctx.fillRect(0, 186, 1024, 12);
  ctx.fillStyle = '#2b2f36';
  for (let i = 0; i < 9; i++) ctx.fillRect(430 + i * 44, 96, 26, 30);          // cabin windows
  for (let i = 0; i < 3; i++) ctx.fillRect(180 + i * 44, 96, 26, 30);
  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  return texture;
}
