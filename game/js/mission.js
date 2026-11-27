// mission.js — the Golden Hour Circuit: take off, fly eight golden rings in
// order around the island, then land back on the runway. Fuel and hull are
// finite, so the sortie is a chain of decisions, not a joyride.

const CIRCUIT_RINGS = [
  { position: [470, 95, -330], name: 'North Cape' },
  { position: [60, 140, -560], name: 'High Hills' },
  { position: [-480, 120, -300], name: 'West Ridge' },
  { position: [-560, 85, 130], name: 'Sunset Coast' },
  { position: [-140, 95, 300], name: 'River Bend' },
  { position: [330, 80, 470], name: 'Harbour Town' },
  { position: [590, 110, 260], name: 'South Fields' },
  { position: [640, 44, 480], name: 'Final Gate' },
];

function buildRingMesh(ring, index) {
  const group = new THREE.Group();
  const torus = new THREE.Mesh(
    new THREE.TorusGeometry(14, 1.2, 14, 48),
    new THREE.MeshBasicMaterial({ color: 0xff9500, fog: false, toneMapped: false }),
  );
  group.add(torus);
  // A soft halo so the ring holds its own against the sunset glare.
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(14, 2.6, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xff9500, transparent: true, opacity: 0.16, fog: false, depthWrite: false, toneMapped: false }),
  );
  group.add(halo);
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 1, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff9500, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false }),
  );
  const pillarHeight = ring.position[1] + 40;
  pillar.scale.y = pillarHeight;
  pillar.position.y = -pillarHeight / 2;
  group.add(pillar);
  group.position.set(...ring.position);
  group.userData = { torus, halo, index };
  return group;
}

function createMission(scene) {
  const ringGroups = CIRCUIT_RINGS.map((ring, i) => {
    const group = buildRingMesh(ring, i);
    const next = CIRCUIT_RINGS[i + 1];
    const target = next ? new THREE.Vector3(...next.position) : new THREE.Vector3(640, 8, 200);
    group.lookAt(target);
    scene.add(group);
    return group;
  });

  const mission = {
    phase: 'takeoff',           // takeoff -> rings -> final -> done | over
    ringIndex: 0,
    ringsFlown: 0,
    elapsed: 0,
    score: null,
    message: '',
    ringGroups,
    activeRingPosition() {
      if (this.phase === 'rings') return new THREE.Vector3(...CIRCUIT_RINGS[this.ringIndex].position);
      if (this.phase === 'final') return new THREE.Vector3(640, 10, 330);
      return null;
    },
    objectiveText() {
      if (this.phase === 'takeoff') return 'Take off to the north';
      if (this.phase === 'rings') return `Ring ${this.ringIndex + 1} of 8 — ${CIRCUIT_RINGS[this.ringIndex].name}`;
      if (this.phase === 'final') return 'Land on the runway';
      if (this.phase === 'done') return 'Sortie complete';
      return 'Sortie over';
    },
    update(state, events, dt) {
      if (this.phase !== 'done' && this.phase !== 'over') this.elapsed += dt;
      for (let i = 0; i < ringGroups.length; i++) {
        const torus = ringGroups[i].userData.torus;
        const halo = ringGroups[i].userData.halo;
        if (i < this.ringsFlown) { torus.material.color.setHex(0x1f9d4d); halo.material.color.setHex(0x1f9d4d); }
        else if (i === this.ringIndex && this.phase === 'rings') { torus.material.color.setHex(0xff9500); halo.material.color.setHex(0xff9500); }
        else { torus.material.color.setHex(0x8a6d2f); halo.material.color.setHex(0x8a6d2f); }
      }
      if (this.phase === 'rings' && this.ringIndex < CIRCUIT_RINGS.length) {
        const active = ringGroups[this.ringIndex];
        const pulse = 1 + Math.sin(this.elapsed * 4.2) * 0.045;
        active.scale.setScalar(pulse);
        const dist = state.position.distanceTo(active.position);
        if (dist < 13.5) {
          this.ringsFlown++;
          this.ringIndex++;
          this.message = this.ringIndex < CIRCUIT_RINGS.length
            ? `Ring ${this.ringsFlown} cleared — next: ${CIRCUIT_RINGS[this.ringIndex].name}`
            : 'All rings cleared — bring her home and land';
          if (this.ringIndex >= CIRCUIT_RINGS.length) this.phase = 'final';
        }
      }
      if (events.tookOff && this.phase === 'takeoff') {
        this.phase = 'rings';
        this.message = `Airborne — first ring: ${CIRCUIT_RINGS[0].name}`;
      }
      if (events.crashed) {
        this.phase = 'over';
        this.message = `Down: ${events.crashed}. Press R to fly again.`;
      }
      if (events.touchedDown && this.phase === 'final') {
        const qualityBonus = { smooth: 300, firm: 180, hard: 60, 'rough-field': 0 }[events.touchedDown.quality] ?? 0;
        this.score = Math.max(0, Math.round(
          1000 - this.elapsed * 1.6 + state.fuel * 4 + qualityBonus - (100 - state.hull) * 3,
        ));
        this.phase = 'done';
        this.message = `Landed ${events.touchedDown.quality}. Score ${this.score} — press R to fly the circuit again.`;
      } else if (events.touchedDown && this.phase === 'rings') {
        this.message = `Touched down early (${events.touchedDown.quality}) — take off again and keep chasing rings`;
      }
    },
  };
  return mission;
}
