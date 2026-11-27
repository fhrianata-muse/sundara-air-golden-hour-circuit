// main.js — boots Sundara Air: golden-hour light, the island, the Kestrel,
// the circuit, and the loop that ties pilot input to the flight model.
// Also stages deterministic frames for the entry screenshots (?shot=name),
// which are plain renders of this same game, frozen mid-flight.

const SUN_DIRECTION = new THREE.Vector3(-0.82, 0.185, -0.46).normalize();

function buildSkyDome() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      sunDirection: { value: SUN_DIRECTION },
      zenith: { value: new THREE.Color(0x1f6fb4) },
      horizon: { value: new THREE.Color(0xffc978) },
      sunTint: { value: new THREE.Color(0xffdf9e) },
    },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDirection;
      uniform vec3 sunDirection;
      uniform vec3 zenith;
      uniform vec3 horizon;
      uniform vec3 sunTint;
      void main() {
        float lift = pow(max(vDirection.y, 0.0), 0.55);
        vec3 colour = mix(horizon, zenith, lift);
        float sunAmount = max(dot(normalize(vDirection), normalize(sunDirection)), 0.0);
        colour += sunTint * (pow(sunAmount, 1600.0) * 1.15 + pow(sunAmount, 7.0) * 0.22);
        if (vDirection.y < 0.0) colour = mix(colour, horizon * 0.82, min(1.0, -vDirection.y * 4.0));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(6200, 32, 18), material);
  dome.name = 'sky-dome';
  return dome;
}

function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  return renderer;
}

function createGoldenHourLights(scene) {
  const sun = new THREE.DirectionalLight(0xffb36b, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -150; sun.shadow.camera.right = 150;
  sun.shadow.camera.top = 150; sun.shadow.camera.bottom = -150;
  sun.shadow.camera.near = 10; sun.shadow.camera.far = 1100;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(sun.target);
  const hemi = new THREE.HemisphereLight(0xffe3b3, 0x4a6741, 0.72);
  scene.add(hemi);
  return sun;
}

// --- boot -------------------------------------------------------------------

const canvas = document.getElementById('scene-canvas');
const renderer = createRenderer(canvas);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf2b879, 1000, 5600);

const skyDome = buildSkyDome();
scene.add(skyDome);
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(buildSkyDome());
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
}
const sunLight = createGoldenHourLights(scene);
const worldParts = SundaraWorld.buildWorld(scene);
const kestrel = buildKestrel();
scene.add(kestrel.group);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 12000);
let cameraMode = 'chase';
const fixedCamera = { position: [0, 63, 922], lookAt: [0, 60, 900] };

let flight = createFlightState(SundaraWorld.layout.runway);
let mission = createMission(scene);
let running = false;
let propAngle = 0;

function resetSortie() {
  for (const group of mission.ringGroups) scene.remove(group);
  flight = createFlightState(SundaraWorld.layout.runway);
  mission = createMission(scene);
  cameraMode = 'chase';
  applyCameraMode();
}

function applyCameraMode() {
  kestrel.cockpit.visible = cameraMode === 'cockpit';
  kestrel.canopy.visible = cameraMode !== 'cockpit';
  // In cockpit view the pilot sits inside the shell: hide the fuselage tube
  // and let the cockpit group's own hood stand in for the cowling.
  kestrel.fuselage.visible = cameraMode !== 'cockpit';
  camera.fov = cameraMode === 'cockpit' ? 62 : 55;
  camera.updateProjectionMatrix();
}

// --- input ------------------------------------------------------------------

const keysDown = new Set();
let dragSteer = null;
window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  keysDown.add(event.code);
  if (event.code === 'KeyC') {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    applyCameraMode();
  }
  if (event.code === 'KeyR') {
    resetSortie();
    hideOverlay();
    running = true;
  }
});
window.addEventListener('keyup', (event) => keysDown.delete(event.code));
canvas.addEventListener('pointerdown', (event) => {
  dragSteer = { x: event.clientX, y: event.clientY, pitch: 0, roll: 0 };
  startEngineSound();
  if (!running) { hideOverlay(); running = true; }
});
window.addEventListener('pointermove', (event) => {
  if (!dragSteer) return;
  dragSteer.roll = THREE.MathUtils.clamp((event.clientX - dragSteer.x) / 220, -1, 1);
  dragSteer.pitch = THREE.MathUtils.clamp((dragSteer.y - event.clientY) / 220, -1, 1);
});
window.addEventListener('pointerup', () => { dragSteer = null; });
document.getElementById('overlay').addEventListener('click', () => {
  startEngineSound();
  hideOverlay();
  running = true;
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function readPilotInput() {
  const input = { pitch: 0, roll: 0, rudder: 0, throttleUp: false, throttleDown: false, brake: false };
  if (keysDown.has('ArrowUp')) input.pitch += 1;
  if (keysDown.has('ArrowDown')) input.pitch -= 1;
  if (keysDown.has('ArrowLeft')) input.roll += 1;
  if (keysDown.has('ArrowRight')) input.roll -= 1;
  if (keysDown.has('KeyA')) input.rudder += 1;
  if (keysDown.has('KeyD')) input.rudder -= 1;
  if (keysDown.has('KeyW') || keysDown.has('ShiftLeft')) input.throttleUp = true;
  if (keysDown.has('KeyS') || keysDown.has('ControlLeft')) input.throttleDown = true;
  if (keysDown.has('Space')) input.brake = true;
  if (dragSteer) {
    input.pitch += dragSteer.pitch;
    input.roll -= dragSteer.roll;
  }
  input.pitch = THREE.MathUtils.clamp(input.pitch, -1, 1);
  input.roll = THREE.MathUtils.clamp(input.roll, -1, 1);
  return input;
}

// --- engine sound (tiny, synthesized, starts on first interaction) ---------

let engineAudio = null;
function startEngineSound() {
  if (engineAudio) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = ctx.createOscillator();
    oscillator.type = 'sawtooth';
    oscillator.frequency.value = 46;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    oscillator.connect(filter).connect(gain).connect(ctx.destination);
    oscillator.start();
    engineAudio = { ctx, oscillator, gain };
  } catch (err) {
    engineAudio = null;
  }
}

// --- cameras ----------------------------------------------------------------

const chaseScratch = { desired: new THREE.Vector3(), look: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };
function updateCamera(dt, snap = false) {
  if (cameraMode === 'fixed') {
    camera.position.set(...fixedCamera.position);
    camera.lookAt(...fixedCamera.lookAt);
    return;
  }
  if (cameraMode === 'cockpit') {
    const eye = kestrel.group.localToWorld(new THREE.Vector3(0, 0.68, 0.86));
    const look = kestrel.group.localToWorld(new THREE.Vector3(0, 0.26, -12));
    camera.position.copy(eye);
    camera.lookAt(look);
    return;
  }
  chaseScratch.forward.copy(flightForward(flight));
  // Rear three-quarter, slightly high: the fuselage, canopy and fin read in
  // profile against the wing, not as a wing with a dot behind it.
  chaseScratch.right.crossVectors(chaseScratch.forward, new THREE.Vector3(0, 1, 0)).normalize();
  chaseScratch.desired.copy(flight.position)
    .addScaledVector(chaseScratch.forward, -11.5)
    .addScaledVector(chaseScratch.right, 3.4)
    .add(new THREE.Vector3(0, 4.1, 0));
  const groundClear = SundaraWorld.heightAt(chaseScratch.desired.x, chaseScratch.desired.z) + 2.2;
  if (chaseScratch.desired.y < groundClear) chaseScratch.desired.y = groundClear;
  if (snap) camera.position.copy(chaseScratch.desired);
  else camera.position.lerp(chaseScratch.desired, 1 - Math.pow(0.002, dt));
  chaseScratch.look.copy(flight.position).addScaledVector(chaseScratch.forward, 12).add(new THREE.Vector3(0, 0.8, 0));
  camera.lookAt(chaseScratch.look);
}

// --- screenshot staging -----------------------------------------------------

function yawPitchToward(from, to) {
  const f = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize();
  return { yaw: Math.atan2(-f.x, -f.z), pitch: Math.asin(THREE.MathUtils.clamp(f.y, -1, 1)) };
}

function stageShot(name) {
  const shots = {
    cover: { pos: [-425, 104, 182], look: [-560, 85, 130], speed: 41, throttle: 0.8, fuel: 84, roll: 0.14, cam: 'chase', ringsFlown: 3, phase: 'rings' },
    cockpit: { pos: [60, 105, 60], look: [-140, 95, 300], speed: 38, throttle: 0.85, fuel: 76, roll: 0.08, cam: 'cockpit', ringsFlown: 4, phase: 'rings' },
    approach: { pos: [652, 34, 655], look: [640, 8, 100], speed: 26, throttle: 0.25, fuel: 31, roll: 0.03, cam: 'chase', ringsFlown: 8, phase: 'final' },
    ringpass: { pos: [-395, 126, -215], look: [-480, 120, -300], speed: 44, throttle: 0.8, fuel: 63, roll: 0.22, cam: 'chase', ringsFlown: 2, phase: 'rings' },
  };
  if (name === 'profile') {
    flight.position.set(0, 60, 900);
    flight.yaw = -Math.PI / 2;
    flight.pitch = 0; flight.roll = 0;
    flight.speed = 40; flight.throttle = 0.8; flight.fuel = 90;
    flight.onGround = false;
    flight.quaternion.setFromEuler(new THREE.Euler(0, flight.yaw, 0, 'YXZ'));
    fixedCamera.position = [0, 63, 922];
    fixedCamera.lookAt = [0, 60, 900];
    cameraMode = 'fixed';
    hideOverlay();
    running = true;
    return true;
  }
  const shot = shots[name];
  if (!shot) return false;
  const { yaw, pitch } = yawPitchToward(shot.pos, shot.look);
  flight.position.set(...shot.pos);
  flight.yaw = yaw;
  flight.pitch = pitch;
  flight.roll = shot.roll;
  flight.speed = shot.speed;
  flight.throttle = shot.throttle;
  flight.fuel = shot.fuel;
  flight.onGround = false;
  flight.airborneOnce = true;
  flight.quaternion.setFromEuler(new THREE.Euler(flight.pitch, flight.yaw, flight.roll, 'YXZ'));
  mission.phase = shot.phase;
  mission.ringsFlown = shot.ringsFlown;
  mission.ringIndex = shot.ringsFlown;
  cameraMode = shot.cam;
  applyCameraMode();
  hideOverlay();
  running = true;
  return true;
}

const shotName = new URLSearchParams(window.location.search).get('shot');
const isStaged = shotName ? stageShot(shotName) : false;

// --- the loop ---------------------------------------------------------------

const clock = new THREE.Clock();
let framesRendered = 0;

function animate() {
  // Staged frames render a short warm-up burst, then hold perfectly still so
  // the capture is deterministic and the page can go idle.
  if (!(isStaged && framesRendered > 8)) requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (running && !isStaged) {
    const input = readPilotInput();
    const subSteps = 2;
    let events = {};
    for (let i = 0; i < subSteps; i++) {
      events = stepFlight(flight, input, dt / subSteps, SundaraWorld);
      mission.update(flight, events, dt / subSteps);
    }
    if (events.crashed) {
      showOverlay(`<span style="font-size:30px">Down — ${events.crashed}.</span><br>The Kestrel is bent, the pilot walks away.<br><span class="overlay-key">R</span> to fly the circuit again.`);
      running = false;
    } else if (mission.phase === 'done' && flight.stopped) {
      showOverlay(`<span style="font-size:30px">Sortie complete — score ${mission.score}</span><br>Eight rings, one landing, ${Math.round(flight.fuel)} fuel left in the tank.<br><span class="overlay-key">R</span> to fly it again.`);
      running = false;
    }
  } else if (isStaged) {
    mission.elapsed += dt;
    const active = mission.ringGroups[mission.ringIndex];
    if (active && mission.phase === 'rings') active.scale.setScalar(1 + Math.sin(mission.elapsed * 4.2) * 0.045);
    for (let i = 0; i < mission.ringGroups.length; i++) {
      const torus = mission.ringGroups[i].userData.torus;
      if (i < mission.ringsFlown) torus.material.color.setHex(0x2fae5f);
      else if (i === mission.ringIndex && mission.phase === 'rings') torus.material.color.setHex(0xffd23e);
      else torus.material.color.setHex(0x8a6d2f);
    }
  }

  kestrel.group.position.copy(flight.position);
  kestrel.group.quaternion.copy(flight.quaternion);
  propAngle += dt * (4 + flight.throttle * 55 + flight.speed * 0.12);
  kestrel.prop.rotation.z = propAngle;
  kestrel.prop.userData.disc.visible = flight.throttle > 0.25;

  const readings = flightReadings(flight);
  updateInstrumentNeedles(kestrel.needles, readings);
  updateHud(readings, mission, flight, null, dt);

  worldParts.clouds.position.x = Math.sin(clock.elapsedTime * 0.004) * 60;
  sunLight.position.copy(flight.position).addScaledVector(SUN_DIRECTION, 620);
  sunLight.target.position.copy(flight.position);

  updateCamera(dt, isStaged || !running);
  if (engineAudio) {
    engineAudio.gain.gain.value = running ? 0.015 + flight.throttle * 0.05 : 0.0;
    engineAudio.oscillator.frequency.value = 42 + flight.throttle * 52;
  }
  renderer.render(scene, camera);
  framesRendered++;
  if (isStaged && framesRendered > 8) window.__shotReady = true;
}
animate();
