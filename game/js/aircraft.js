// aircraft.js — the Kestrel M-2 "Sundara", built from smooth authored forms:
// a lathe-turned fuselage, bevelled extruded wings and tail, a bubble canopy,
// and a cockpit whose six gauge needles are real meshes driven by the flight
// state. No raw boxes anywhere the camera can reach.

function buildKestrelMaterials() {
  return {
    body: new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.34, metalness: 0.18 }),
    accent: new THREE.MeshStandardMaterial({ color: 0xe86a2a, roughness: 0.42, metalness: 0.12 }),
    deepSea: new THREE.MeshStandardMaterial({ color: 0x175d7d, roughness: 0.45, metalness: 0.12 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x18242e, roughness: 0.06, metalness: 0.9, envMapIntensity: 1.6 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.55, metalness: 0.6 }),
    tyre: new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.95, metalness: 0 }),
    interior: new THREE.MeshStandardMaterial({ color: 0x35322c, roughness: 0.92, metalness: 0.02 }),
    needle: new THREE.MeshBasicMaterial({ color: 0xffd23e }),
  };
}

function buildLatheFuselage(materials) {
  // Profile from tail tip (y = -4.1) to nose (y = +4.15); the lathe axis is
  // then laid along Z with the nose toward -Z.
  const profile = [
    [0.03, -4.10], [0.19, -3.60], [0.32, -2.60], [0.46, -1.20], [0.57, 0.20],
    [0.59, 1.20], [0.54, 2.20], [0.46, 3.20], [0.35, 3.90], [0.14, 4.15],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geometry = new THREE.LatheGeometry(profile, 30);
  geometry.rotateX(-Math.PI / 2);
  const fuselage = new THREE.Mesh(geometry, materials.body);
  fuselage.castShadow = true;
  return fuselage;
}

// A wing built as a lofted airfoil, not an extrusion: NACA-profile sections
// (cambered, with a real thickness distribution) swept along the span with
// chord taper, thickness taper, washout and baked dihedral. From above it
// catches light along a curved camber line; from the side it has a rounded
// leading edge and a knife trailing edge — the two things a flat plate
// can never fake.
function airfoilLoop(chord, thicknessRatio, camber, camberPos, K) {
  // Returns the section loop as [chordFraction, height] pairs, upper surface
  // leading→trailing then lower surface trailing→leading.
  const pts = [];
  const halfThick = (x) => 5 * thicknessRatio * (0.2969 * Math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
  const camberY = (x) => x < camberPos
    ? camber / (camberPos * camberPos) * (2 * camberPos * x - x * x)
    : camber / ((1 - camberPos) * (1 - camberPos)) * ((1 - 2 * camberPos) + 2 * camberPos * x - x * x);
  for (let k = 0; k <= K; k++) {
    const x = 0.5 * (1 - Math.cos(Math.PI * k / K));
    pts.push([x, (camberY(x) + halfThick(x)) * chord]);
  }
  for (let k = K - 1; k >= 1; k--) {
    const x = 0.5 * (1 - Math.cos(Math.PI * k / K));
    pts.push([x, (camberY(x) - halfThick(x)) * chord]);
  }
  return pts;
}

function buildLoftedWingGeometry(opts) {
  const {
    span, rootChord, tipChord, rootThick, tipThick,
    leZRoot, leZTip, dihedral, spanFrom = 0, spanTo = 1, shrinkTip = false,
  } = opts;
  const K = 12;
  const loopN = 2 * K; // upper K+1 points + lower K-1 points per section
  const stations = [];
  const nSt = 9;
  for (let i = 0; i < nSt; i++) {
    stations.push(spanFrom + (spanTo - spanFrom) * (i / (nSt - 1)));
  }
  if (shrinkTip) stations.push(spanTo + 0.045); // one pinched station = a rounded tip
  const positions = [], uvs = [], indices = [];
  stations.forEach((s) => {
    const t = THREE.MathUtils.clamp(s, 0, 1);
    let chord = THREE.MathUtils.lerp(rootChord, tipChord, Math.pow(t, 0.9));
    let thick = THREE.MathUtils.lerp(rootThick, tipThick, t);
    if (s > 1) { chord *= 0.55; thick *= 0.55; }
    const section = airfoilLoop(chord, thick, 0.025, 0.4, K);
    const leZ = THREE.MathUtils.lerp(leZRoot, leZTip, t);
    const yBase = dihedral * Math.pow(t, 1.3);
    const wash = -0.028 * t;
    const qcZ = leZ + 0.25 * chord, qcY = yBase + 0.01 * chord;
    for (const [xc, yh] of section) {
      let z = leZ + xc * chord;
      let y = yBase + yh;
      const dz = z - qcZ, dy = y - qcY;
      z = qcZ + dz * Math.cos(wash) - dy * Math.sin(wash);
      y = qcY + dz * Math.sin(wash) + dy * Math.cos(wash);
      const x = s * span;
      positions.push(x, y, z);
      uvs.push(x, 0.15 - z);
    }
  });
  const rows = stations.length;
  for (let si = 0; si < rows - 1; si++) {
    for (let k = 0; k < loopN; k++) {
      const a = si * loopN + k, b = si * loopN + (k + 1) % loopN;
      const c = (si + 1) * loopN + k, d = (si + 1) * loopN + (k + 1) % loopN;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const WING_PLAN = {
  span: 5.6, rootChord: 1.97, tipChord: 0.92, rootThick: 0.145, tipThick: 0.09,
  leZRoot: -0.80, leZTip: -0.16, dihedral: 0.42,
};

function buildWingGeometry() {
  return buildLoftedWingGeometry({ ...WING_PLAN, spanFrom: 0, spanTo: 0.82 });
}

function buildWingTipGeometry() {
  return buildLoftedWingGeometry({ ...WING_PLAN, spanFrom: 0.82, spanTo: 1, shrinkTip: true });
}

function buildTailFinGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0.0, 0.0);
  shape.quadraticCurveTo(0.25, 0.85, 0.75, 1.18);
  shape.quadraticCurveTo(1.05, 1.28, 1.12, 0.9);
  shape.quadraticCurveTo(1.16, 0.4, 1.05, 0.0);
  shape.lineTo(0.0, 0.0);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.15, bevelEnabled: true, bevelThickness: 0.065, bevelSize: 0.055, bevelSegments: 2, steps: 1,
  });
  geometry.rotateY(-Math.PI / 2); // shape X (chord) -> +Z (toward tail), thickness -> X
  return geometry;
}

function buildPropeller(materials) {
  const prop = new THREE.Group();
  const spinnerGeometry = new THREE.ConeGeometry(0.17, 0.52, 20);
  spinnerGeometry.rotateX(-Math.PI / 2);
  const spinner = new THREE.Mesh(spinnerGeometry, materials.deepSea);
  prop.add(spinner);
  // A faint blurred disc so a still frame still reads as a spinning prop.
  const discGeometry = new THREE.CircleGeometry(1.0, 28);
  const disc = new THREE.Mesh(discGeometry, new THREE.MeshBasicMaterial({
    color: 0x22201c, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false,
  }));
  disc.position.z = -0.06;
  prop.add(disc);
  prop.userData.disc = disc;
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.0, 0.10);
  bladeShape.quadraticCurveTo(0.13, 0.35, 0.10, 0.78);
  bladeShape.quadraticCurveTo(0.08, 0.95, 0.0, 0.97);
  bladeShape.quadraticCurveTo(-0.08, 0.95, -0.10, 0.78);
  bladeShape.quadraticCurveTo(-0.13, 0.35, 0.0, 0.10);
  const bladeGeometry = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.045, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, steps: 1,
  });
  for (let i = 0; i < 2; i++) {
    const blade = new THREE.Mesh(bladeGeometry, materials.darkMetal);
    blade.rotation.z = i * Math.PI;
    blade.castShadow = true;
    prop.add(blade);
  }
  prop.position.set(0, 0, -4.32);
  return prop;
}

function buildLandingGear(materials) {
  const gear = new THREE.Group();
  const legGeometry = new THREE.CylinderGeometry(0.045, 0.06, 0.62, 10);
  const wheelGeometry = new THREE.TorusGeometry(0.21, 0.085, 10, 20);
  const hubGeometry = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14);
  hubGeometry.rotateX(Math.PI / 2);
  const addLeg = (x, y, z) => {
    const leg = new THREE.Mesh(legGeometry, materials.darkMetal);
    leg.position.set(x, y + 0.28, z);
    gear.add(leg);
    const wheel = new THREE.Mesh(wheelGeometry, materials.tyre);
    wheel.position.set(x, y, z);
    gear.add(wheel);
    const hub = new THREE.Mesh(hubGeometry, materials.darkMetal);
    hub.position.set(x, y, z);
    gear.add(hub);
  };
  addLeg(-0.60, -0.62, 0.55);
  addLeg(0.60, -0.62, 0.55);
  addLeg(0, -0.58, -2.55);
  return gear;
}

function buildCockpit(materials) {
  const cockpit = new THREE.Group();

  // The engine hood the pilot looks over: a smooth hump ahead of the panel,
  // standing in for the cowling while the fuselage shell is hidden in
  // cockpit view.
  const hood = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), materials.body);
  hood.scale.set(0.38, 0.11, 1.25);
  hood.position.set(0, 0.14, -2.30);
  cockpit.add(hood);
  const cockpitFloor = new THREE.Mesh(new THREE.CircleGeometry(0.95, 22), materials.interior);
  cockpitFloor.rotation.x = -Math.PI / 2;
  cockpitFloor.scale.set(1, 1.9, 1);
  cockpitFloor.position.set(0, -0.02, 0.1);
  cockpit.add(cockpitFloor);

  // The instrument panel as one tilted group: backing, painted face, needles.
  const panelGroup = new THREE.Group();
  panelGroup.position.set(0, 0.31, -0.42);
  panelGroup.rotation.x = -0.10;
  cockpit.add(panelGroup);
  const panelW = 0.98, panelH = 0.50;
  // The glareshield: a dark half-shell over the panel's top edge, so the
  // panel reads as housed in a cockpit, not floating over the nose.
  const shield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, panelW + 0.16, 18, 1, true, 0, Math.PI),
    materials.interior,
  );
  shield.rotation.z = Math.PI / 2;
  shield.rotation.y = Math.PI / 2;
  shield.position.set(0, 0.585, -0.40);
  cockpit.add(shield);
  const backing = new THREE.Mesh(new THREE.BoxGeometry(panelW + 0.08, panelH + 0.08, 0.05), materials.interior);
  backing.position.z = -0.032;
  panelGroup.add(backing);
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(panelW, panelH),
    new THREE.MeshBasicMaterial({ map: paintPanelTexture() }),
  );
  panelGroup.add(panel);

  // Gauge needles: thin planes pivoting over the painted faces. Panel texture
  // is 1024x512; convert its pixel centres into panel-local metres.
  const gaugePixels = {
    airspeed: [150, 150], attitude: [400, 150], altimeter: [650, 150], heading: [875, 150],
    vspeed: [275, 385], rpm: [520, 385], fuel: [745, 385],
  };
  const needles = {};
  for (const [name, [gx, gy]] of Object.entries(gaugePixels)) {
    if (name === 'attitude') continue;
    const geometry = new THREE.PlaneGeometry(0.011, 0.082);
    geometry.translate(0, 0.032, 0);
    const needle = new THREE.Mesh(geometry, materials.needle);
    needle.position.set((gx / 1024 - 0.5) * panelW, (0.5 - gy / 512) * panelH, 0.006);
    panelGroup.add(needle);
    needles[name] = needle;
  }
  // The attitude ball: a small disc that rolls and pitches with the aircraft.
  const ballCanvas = makePaintCanvas(128, 128);
  const bctx = ballCanvas.getContext('2d');
  bctx.fillStyle = '#3a7ca5'; bctx.fillRect(0, 0, 128, 64);
  bctx.fillStyle = '#7a5a38'; bctx.fillRect(0, 64, 128, 64);
  bctx.fillStyle = '#ffd23e'; bctx.fillRect(10, 61, 108, 5);
  const ballTexture = new THREE.CanvasTexture(ballCanvas);
  const ball = new THREE.Mesh(new THREE.CircleGeometry(0.052, 24), new THREE.MeshBasicMaterial({ map: ballTexture }));
  ball.position.set((400 / 1024 - 0.5) * panelW, (0.5 - 150 / 512) * panelH, 0.006);
  panelGroup.add(ball);
  needles.attitudeBall = ball;

  // Yoke: a half-torus on a column, in front of the pilot.
  const yokeColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.34, 10), materials.darkMetal);
  yokeColumn.rotation.x = Math.PI / 3.2;
  yokeColumn.position.set(0, -0.14, -0.38);
  cockpit.add(yokeColumn);
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.02, 8, 20, Math.PI), materials.darkMetal);
  yoke.position.set(0, -0.05, -0.40);
  yoke.rotation.z = Math.PI;
  cockpit.add(yoke);

  return { cockpit, needles };
}

function buildKestrel() {
  const materials = buildKestrelMaterials();
  const aircraft = new THREE.Group();
  const fuselage = buildLatheFuselage(materials);
  aircraft.add(fuselage);

  const wingGeometry = buildWingGeometry();
  const wingMaterial = new THREE.MeshStandardMaterial({
    map: paintWingTexture(), roughness: 0.38, metalness: 0.12, side: THREE.DoubleSide,
  });
  // Dihedral is baked into the loft, so the wings mount flat.
  const rightWing = new THREE.Mesh(wingGeometry, wingMaterial);
  rightWing.position.set(0, -0.14, 0);
  rightWing.castShadow = true;
  aircraft.add(rightWing);
  const leftWing = new THREE.Mesh(wingGeometry, wingMaterial);
  leftWing.scale.x = -1;
  leftWing.position.set(0, -0.14, 0);
  leftWing.castShadow = true;
  aircraft.add(leftWing);
  const tipBandGeometry = buildWingTipGeometry();
  const rightTipBand = new THREE.Mesh(tipBandGeometry, materials.accent);
  rightTipBand.position.set(0, -0.14, 0);
  rightTipBand.castShadow = true;
  aircraft.add(rightTipBand);
  const leftTipBand = new THREE.Mesh(tipBandGeometry, materials.accent);
  leftTipBand.scale.x = -1;
  leftTipBand.position.set(0, -0.14, 0);
  aircraft.add(leftTipBand);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff4444 : 0x44ff77 }));
    tip.position.set(side * 5.55, 0.28, 0.05);
    aircraft.add(tip);
  }

  const fin = new THREE.Mesh(buildTailFinGeometry(), materials.accent);
  fin.position.set(0.045, 0.18, 2.95);
  fin.castShadow = true;
  aircraft.add(fin);
  const stabGeometry = buildLoftedWingGeometry({
    span: 2.3, rootChord: 1.15, tipChord: 0.72, rootThick: 0.11, tipThick: 0.09,
    leZRoot: 0.80, leZTip: 1.02, dihedral: 0.05, spanFrom: 0, spanTo: 1, shrinkTip: true,
  });
  const stab = new THREE.Mesh(stabGeometry, wingMaterial);
  stab.position.set(0, 0.16, 2.15);
  stab.castShadow = true;
  aircraft.add(stab);
  const stabLeft = new THREE.Mesh(stabGeometry, wingMaterial);
  stabLeft.scale.x = -1;
  stabLeft.position.set(0, 0.16, 2.15);
  aircraft.add(stabLeft);

  const canopyGeometry = new THREE.SphereGeometry(1, 26, 18);
  const canopy = new THREE.Mesh(canopyGeometry, materials.glass);
  canopy.scale.set(0.48, 0.40, 1.38);
  canopy.position.set(0, 0.40, -0.35);
  canopy.castShadow = true;
  aircraft.add(canopy);

  // The sunset band around the rear fuselage: the livery's signature, read
  // from behind and from the side.
  const bandProfile = [
    [0.36, -2.30], [0.41, -1.90], [0.45, -1.50],
  ].map(([r, y]) => new THREE.Vector2(r + 0.008, y));
  const bandGeometry = new THREE.LatheGeometry(bandProfile, 30);
  bandGeometry.rotateX(-Math.PI / 2);
  const band = new THREE.Mesh(bandGeometry, materials.accent);
  aircraft.add(band);

  const prop = buildPropeller(materials);
  aircraft.add(prop);
  aircraft.add(buildLandingGear(materials));

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 10), materials.darkMetal);
  exhaust.rotation.x = Math.PI / 2.3;
  exhaust.position.set(0.40, -0.30, -3.3);
  aircraft.add(exhaust);

  const { cockpit, needles } = buildCockpit(materials);
  cockpit.visible = false;
  aircraft.add(cockpit);

  return { group: aircraft, prop, canopy, cockpit, needles, materials, fuselage };
}

// Point the cockpit needles from live flight state. Angles follow the painted
// dial layouts: -225deg..+45deg sweeps for the round gauges.
function updateInstrumentNeedles(needles, flight) {
  const sweep = (value01) => (225 - value01 * 270) * Math.PI / 180;
  needles.airspeed.rotation.z = sweep(THREE.MathUtils.clamp(flight.speedKmh / 260, 0, 1));
  needles.altimeter.rotation.z = sweep(THREE.MathUtils.clamp(flight.altitudeM / 1200, 0, 1));
  needles.heading.rotation.z = THREE.MathUtils.degToRad(flight.headingDeg);
  needles.vspeed.rotation.z = sweep(THREE.MathUtils.clamp((flight.verticalSpeed + 12) / 24, 0, 1));
  needles.rpm.rotation.z = sweep(THREE.MathUtils.clamp(flight.throttle, 0, 1));
  needles.fuel.rotation.z = sweep(THREE.MathUtils.clamp(flight.fuel / 100, 0, 1));
  needles.attitudeBall.rotation.z = -flight.rollRad;
  needles.attitudeBall.position.y = 0.0828 + THREE.MathUtils.clamp(-flight.pitchRad, -0.3, 0.3) * 0.09;
}
