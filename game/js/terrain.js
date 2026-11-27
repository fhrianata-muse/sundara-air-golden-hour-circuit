// terrain.js — the island of Sundara: one smooth heightfield with a carved
// river, a flattened town terrace and a flattened runway strip, painted by
// world-textures.js. The same heightAt() drives the mesh, the texture paint
// and the flight model's ground collision, so what you see is what you hit.

const SundaraWorld = (() => {
  const layout = {
    minX: -1500, maxX: 1500, minZ: -1100, maxZ: 1100,
    runway: { x: 640, z: 0, halfLength: 360, halfWidth: 19, elevation: 6 },
    town: { x: 330, z: 430 },
    riverPoints: [[-420, -300], [-260, -120], [-60, 40], [140, 200], [260, 340], [330, 470]],
  };

  function distanceToSegment(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    let t = lenSq === 0 ? 0 : ((px - ax) * dx + (pz - az) * dz) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + t * dx, cz = az + t * dz;
    return Math.hypot(px - cx, pz - cz);
  }

  function distanceToRiver(x, z) {
    let best = Infinity;
    const pts = layout.riverPoints;
    for (let i = 0; i < pts.length - 1; i++) {
      best = Math.min(best, distanceToSegment(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
    }
    return best;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function heightAt(x, z) {
    const ex = x / 1180, ez = z / 820;
    const d2 = ex * ex + ez * ez;
    const island = smoothstep(1.15, 0.55, d2);
    let h = -7 + island * 27;
    const hills =
      34 * Math.exp(-((x + 430) ** 2 + (z + 250) ** 2) / (230 * 230)) +
      26 * Math.exp(-((x - 140) ** 2 + (z + 470) ** 2) / (190 * 190)) +
      20 * Math.exp(-((x + 240) ** 2 + (z - 560) ** 2) / (210 * 210));
    h += island * hills;
    const riverDist = distanceToRiver(x, z);
    const channel = Math.exp(-((riverDist / 34) ** 2));
    h = h * (1 - channel * 0.92) + 0.6 * (channel * 0.92);
    const townDist = Math.hypot(x - layout.town.x, z - layout.town.z);
    const townBlend = smoothstep(180, 95, townDist);
    h = h * (1 - townBlend) + 3.5 * townBlend;
    const rw = layout.runway;
    const runwayBlend =
      smoothstep(95, 42, Math.abs(x - rw.x)) * smoothstep(rw.halfLength + 95, rw.halfLength + 25, Math.abs(z - rw.z));
    h = h * (1 - runwayBlend) + rw.elevation * runwayBlend;
    return h;
  }

  function buildTerrainMesh() {
    const geometry = new THREE.PlaneGeometry(3000, 2200, 200, 146);
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      positions.setY(i, heightAt(positions.getX(i), positions.getZ(i)));
    }
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      map: paintIslandTexture(heightAt, layout),
      roughness: 0.96,
      metalness: 0.0,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.name = 'sundara-island';
    return mesh;
  }

  function buildSeaMesh() {
    const geometry = new THREE.CircleGeometry(4200, 48);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshStandardMaterial({
      color: 0x1a6a8a, roughness: 0.38, metalness: 0.0, transparent: true, opacity: 0.94,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = 0;
    mesh.name = 'sundara-sea';
    return mesh;
  }

  function buildRunwayDeck() {
    const rw = layout.runway;
    const group = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.PlaneGeometry(rw.halfWidth * 2, rw.halfLength * 2 + 20),
      new THREE.MeshStandardMaterial({ map: paintRunwayTexture(), roughness: 0.9, metalness: 0 }),
    );
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(rw.x, rw.elevation + 0.14, rw.z);
    deck.receiveShadow = true;
    group.add(deck);
    const lightGeometry = new THREE.SphereGeometry(0.42, 10, 8);
    const edgeLightMaterial = new THREE.MeshBasicMaterial({ color: 0xffd76a });
    const edgeLights = new THREE.InstancedMesh(lightGeometry, edgeLightMaterial, 26);
    const dummy = new THREE.Object3D();
    let n = 0;
    for (let i = 0; i < 13; i++) {
      const z = -rw.halfLength + i * (rw.halfLength * 2 / 12);
      dummy.position.set(rw.x - rw.halfWidth - 2.5, rw.elevation + 0.5, z);
      dummy.updateMatrix();
      edgeLights.setMatrixAt(n++, dummy.matrix);
      dummy.position.set(rw.x + rw.halfWidth + 2.5, rw.elevation + 0.5, z);
      dummy.updateMatrix();
      edgeLights.setMatrixAt(n++, dummy.matrix);
    }
    group.add(edgeLights);
    return group;
  }

  function roundedBuildingGeometry(width, depth, height) {
    const r = Math.min(2.2, width * 0.18);
    const s = new THREE.Shape();
    const w = width / 2, d = depth / 2;
    s.moveTo(-w + r, -d);
    s.lineTo(w - r, -d); s.quadraticCurveTo(w, -d, w, -d + r);
    s.lineTo(w, d - r); s.quadraticCurveTo(w, d, w - r, d);
    s.lineTo(-w + r, d); s.quadraticCurveTo(-w, d, -w, d - r);
    s.lineTo(-w, -d + r); s.quadraticCurveTo(-w, -d, -w + r, -d);
    const geometry = new THREE.ExtrudeGeometry(s, {
      depth: height, bevelEnabled: true, bevelThickness: 1.1, bevelSize: 1.1, bevelSegments: 2, steps: 1,
    });
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }

  function buildTown() {
    const group = new THREE.Group();
    const rand = seededRandom(4242);
    const wallTones = [0xe8ddc8, 0xd9c9a8, 0xcbb59a, 0xe2d4ba, 0xbfb49c];
    const roofTones = [0xb0563a, 0x7a8894, 0xc97b4a, 0x8a6a4e];
    for (let gx = -4; gx <= 4; gx++) {
      for (let gz = -3; gz <= 3; gz++) {
        if (rand() < 0.2) continue;
        const bx = layout.town.x + gx * 34 + (rand() - 0.5) * 9;
        const bz = layout.town.z + gz * 34 + (rand() - 0.5) * 9;
        const height = 8 + rand() * 17;
        const wall = new THREE.MeshStandardMaterial({ color: wallTones[(rand() * wallTones.length) | 0], roughness: 0.9 });
        const building = new THREE.Mesh(roundedBuildingGeometry(17 + rand() * 7, 14 + rand() * 6, height), wall);
        building.position.set(bx, heightAt(bx, bz) - 0.6, bz);
        building.castShadow = true;
        building.receiveShadow = true;
        group.add(building);
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(13.5, 4.5, 4),
          new THREE.MeshStandardMaterial({ color: roofTones[(rand() * roofTones.length) | 0], roughness: 0.85, flatShading: true }),
        );
        roof.position.set(bx, heightAt(bx, bz) + height + 1.9, bz);
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        group.add(roof);
      }
    }
    // The harbour lighthouse on the point south of town.
    const lhBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 3.4, 15, 20),
      new THREE.MeshStandardMaterial({ color: 0xf0ead8, roughness: 0.7 }),
    );
    lhBase.position.set(478, heightAt(478, 588) + 7.5, 588);
    lhBase.castShadow = true;
    group.add(lhBase);
    const lhBand = new THREE.Mesh(
      new THREE.CylinderGeometry(2.75, 3.0, 3.4, 20),
      new THREE.MeshStandardMaterial({ color: 0xc23b2a, roughness: 0.7 }),
    );
    lhBand.position.set(478, heightAt(478, 588) + 9.5, 588);
    group.add(lhBand);
    const lhLamp = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe9a0 }),
    );
    lhLamp.position.set(478, heightAt(478, 588) + 16.4, 588);
    group.add(lhLamp);
    return group;
  }

  // Displace a geometry's vertices radially with seeded noise, keyed by
  // position so shared corners move together: an organic, lumpy silhouette
  // instead of a perfect primitive sphere.
  function jitterGeometry(geometry, amount, seed) {
    const rand = seededRandom(seed);
    const factors = new Map();
    const pos = geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
      if (!factors.has(key)) factors.set(key, 1 + (rand() - 0.5) * amount);
      v.multiplyScalar(factors.get(key));
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  function buildTreeCover() {
    // Real trees, not lollipops: a thick tapered trunk you can actually see,
    // then either a broadleaf crown (two stacked, noise-lumped masses) or a
    // pine cone.
    const group = new THREE.Group();
    const canopyMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
    const crownGeometry = jitterGeometry(new THREE.IcosahedronGeometry(2.6, 1), 0.55, 777);
    crownGeometry.scale(1, 1.15, 1);
    const crownTopGeometry = jitterGeometry(new THREE.IcosahedronGeometry(1.7, 1), 0.6, 778);
    const pineGeometry = new THREE.ConeGeometry(2.35, 6.8, 9);
    const trunkGeometry = new THREE.CylinderGeometry(0.30, 0.52, 3.6, 7);
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x5d3f27, roughness: 1 });
    const count = 560;
    const crowns = new THREE.InstancedMesh(crownGeometry, canopyMaterial, count);
    const crownTops = new THREE.InstancedMesh(crownTopGeometry, canopyMaterial, count);
    const pines = new THREE.InstancedMesh(pineGeometry, canopyMaterial, count);
    const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, count);
    const dummy = new THREE.Object3D();
    const rand = seededRandom(1357);
    const toneA = new THREE.Color(0x2e6128), toneB = new THREE.Color(0x527a2c), tone = new THREE.Color();
    const pineA = new THREE.Color(0x24512a), pineB = new THREE.Color(0x38662f);
    let placed = 0, nCrown = 0, nPine = 0, guard = 0;
    while (placed < count && guard++ < 9000) {
      // Clustered groves read as woodland; uniform scatter reads as noise.
      const groveX = -1250 + rand() * 2500, groveZ = -950 + rand() * 1900;
      const inGrove = 2 + (rand() * 4 | 0);
      for (let k = 0; k < inGrove && placed < count; k++) {
        const x = groveX + (rand() - 0.5) * 90, z = groveZ + (rand() - 0.5) * 90;
        const h = heightAt(x, z);
        if (h < 2.5 || h > 34) continue;
        if (Math.hypot(x - layout.town.x, z - layout.town.z) < 190) continue;
        if (Math.abs(x - layout.runway.x) < 110 && Math.abs(z) < 470) continue;
        if (distanceToRiver(x, z) < 26) continue;
        const s = 0.8 + rand() * 0.9;
        const rot = rand() * Math.PI * 2;
        dummy.rotation.set(0, rot, 0);
        dummy.position.set(x, h + 1.7 * s, z);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        trunks.setMatrixAt(placed, dummy.matrix);
        if (rand() < 0.45) {
          // Pine: one tall cone seated on the trunk.
          dummy.position.set(x, h + (3.2 + 3.4) * s, z);
          dummy.scale.set(s, s, s);
          dummy.updateMatrix();
          pines.setMatrixAt(nPine, dummy.matrix);
          tone.copy(pineA).lerp(pineB, rand());
          pines.setColorAt(nPine, tone);
          nPine++;
        } else {
          // Broadleaf: a wide crown plus a smaller blob on top.
          dummy.position.set(x, h + (3.4 + 2.1) * s, z);
          dummy.scale.set(s * (0.9 + rand() * 0.35), s, s * (0.9 + rand() * 0.35));
          dummy.updateMatrix();
          crowns.setMatrixAt(nCrown, dummy.matrix);
          tone.copy(toneA).lerp(toneB, rand());
          crowns.setColorAt(nCrown, tone);
          dummy.position.set(x + 0.7 * s, h + (3.4 + 3.9) * s, z + 0.4 * s);
          dummy.scale.setScalar(s * 0.8);
          dummy.updateMatrix();
          crownTops.setMatrixAt(nCrown, dummy.matrix);
          crownTops.setColorAt(nCrown, tone);
          nCrown++;
        }
        placed++;
      }
    }
    crowns.count = nCrown;
    crownTops.count = nCrown;
    pines.count = nPine;
    trunks.count = placed;
    crowns.castShadow = true;
    pines.castShadow = true;
    group.add(trunks);
    group.add(crowns);
    group.add(crownTops);
    group.add(pines);
    return group;
  }

  function buildCloudBank() {
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({
      color: 0xfff6e6, roughness: 1, transparent: true, opacity: 0.88, emissive: 0xffd9a8, emissiveIntensity: 0.3,
    });
    const rand = seededRandom(2026);
    for (let i = 0; i < 16; i++) {
      const cloud = new THREE.Group();
      const puffs = 4 + (rand() * 4 | 0);
      for (let p = 0; p < puffs; p++) {
        const r = 26 + rand() * 30;
        // Noise-lumped, flattened puffs: a cloud mass, not a ball cluster.
        const puffGeometry = jitterGeometry(new THREE.IcosahedronGeometry(r, 2), 0.34, 900 + i * 31 + p);
        const puff = new THREE.Mesh(puffGeometry, material);
        puff.position.set((rand() - 0.5) * 110, (rand() - 0.5) * 20, (rand() - 0.5) * 52);
        puff.scale.y = 0.42 + rand() * 0.2;
        cloud.add(puff);
      }
      cloud.position.set(-2400 + rand() * 4800, 290 + rand() * 150, -1800 + rand() * 3600);
      group.add(cloud);
    }
    group.name = 'cloud-bank';
    return group;
  }

  function buildWorld(scene) {
    scene.add(buildTerrainMesh());
    scene.add(buildSeaMesh());
    scene.add(buildRunwayDeck());
    scene.add(buildTown());
    scene.add(buildTreeCover());
    const clouds = buildCloudBank();
    scene.add(clouds);
    return { clouds };
  }

  return { layout, heightAt, distanceToRiver, buildWorld };
})();
