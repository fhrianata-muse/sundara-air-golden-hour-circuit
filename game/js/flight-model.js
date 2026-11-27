// flight-model.js — an arcade-honest flight model for the Kestrel M-2:
// throttle discipline matters (climb bleeds speed), banks turn the aircraft
// (coordinated-turn rate), slow flight stalls and sinks, and the ground is
// judged by where and how gently you meet it.

const FLIGHT_CONSTANTS = {
  maxThrustAccel: 12.5,      // m/s^2 at full throttle
  dragCoefficient: 0.0011,   // quadratic drag
  gravityPathFactor: 0.85,   // how much a climb costs in speed
  stallSpeed: 17,            // m/s
  rotateSpeed: 21,           // m/s before the nose may lift
  maxSpeed: 68,              // m/s
  gearClearance: 0.85,       // metres from origin to wheels-down rest
  fuelBurnBase: 0.10,        // per second at idle
  fuelBurnThrottle: 0.30,    // extra per second at full throttle
};

function createFlightState(runway) {
  return {
    position: new THREE.Vector3(runway.x, runway.elevation + 1.0, 300),
    yaw: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0,
    verticalSpeed: 0,
    fuel: 100, hull: 100,
    onGround: true, crashed: false, stopped: false,
    airborneOnce: false,
    quaternion: new THREE.Quaternion(),
  };
}

function flightForward(state) {
  return new THREE.Vector3(0, 0, -1).applyQuaternion(state.quaternion);
}

function flightHeadingDeg(state) {
  const f = flightForward(state);
  const deg = Math.atan2(f.x, -f.z) * 180 / Math.PI;
  return (deg + 360) % 360;
}

function stepFlight(state, input, dt, world) {
  const C = FLIGHT_CONSTANTS;
  const events = {};
  if (state.crashed) {
    state.speed = Math.max(0, state.speed - 22 * dt);
    state.position.addScaledVector(flightForward(state), state.speed * dt);
    return events;
  }

  // Throttle and fuel: an empty tank means a glider, like it or not.
  if (input.throttleUp) state.throttle = Math.min(1, state.throttle + dt * 0.55);
  if (input.throttleDown) state.throttle = Math.max(0, state.throttle - dt * 0.55);
  const engineAlive = state.fuel > 0;
  const effectiveThrottle = engineAlive ? state.throttle : 0;
  if (engineAlive) state.fuel = Math.max(0, state.fuel - dt * (C.fuelBurnBase + C.fuelBurnThrottle * state.throttle));

  // Attitude: pitch and roll chase the pilot's inputs; roll self-levels gently.
  const pitchRate = state.onGround && state.speed < C.rotateSpeed ? 0 : 0.85;
  state.pitch += input.pitch * pitchRate * dt;
  state.pitch = THREE.MathUtils.clamp(state.pitch, -0.42, 0.46);
  if (state.onGround) state.pitch = Math.max(0, state.pitch - 0.6 * dt * (state.speed < C.rotateSpeed ? 1 : 0));
  state.roll += input.roll * 1.7 * dt;
  if (!input.roll) state.roll -= state.roll * Math.min(1, 0.55 * dt);
  state.roll = THREE.MathUtils.clamp(state.roll, -1.05, 1.05);

  // Coordinated turn: bank angle and speed set the yaw rate; rudder trims it.
  if (!state.onGround) {
    const turnRate = THREE.MathUtils.clamp(Math.tan(state.roll) * 9.81 / Math.max(state.speed, 12), -0.62, 0.62);
    state.yaw += turnRate * dt + input.rudder * 0.22 * dt * Math.min(1, state.speed / 25);
  } else {
    state.yaw += input.rudder * 0.35 * dt * Math.min(1, state.speed / 10);
    state.roll -= state.roll * Math.min(1, 6 * dt);
  }

  state.quaternion.setFromEuler(new THREE.Euler(state.pitch, state.yaw, state.roll, 'YXZ'));

  // Speed along the flight path: thrust, drag, and the price of climbing.
  const forward = flightForward(state);
  let accel = effectiveThrottle * C.maxThrustAccel
    - C.dragCoefficient * state.speed * state.speed * 10
    - Math.sin(state.pitch) * 9.81 * C.gravityPathFactor * (state.onGround ? 0 : 1);
  if (state.onGround) {
    accel -= state.throttle < 0.05 ? 1.1 : 0.25;
    if (input.brake) accel -= 6.5;
  }
  state.speed = THREE.MathUtils.clamp(state.speed + accel * dt, 0, C.maxSpeed);

  // Move; below the stall the wing stops holding the nose up and she sinks.
  const prevY = state.position.y;
  state.position.addScaledVector(forward, state.speed * dt);
  if (!state.onGround && state.speed < C.stallSpeed) {
    state.position.y -= (C.stallSpeed - state.speed) * 0.42 * dt;
    state.pitch = Math.max(-0.5, state.pitch - 0.18 * dt);
    state.quaternion.setFromEuler(new THREE.Euler(state.pitch, state.yaw, state.roll, 'YXZ'));
  }
  state.verticalSpeed = dt > 0 ? (state.position.y - prevY) / dt : 0;

  // The ground: runway deck, island terrain, or the sea.
  const rw = world.layout.runway;
  const overRunway = Math.abs(state.position.x - rw.x) < rw.halfWidth + 3 && Math.abs(state.position.z - rw.z) < rw.halfLength + 6;
  const groundHeight = overRunway ? rw.elevation + 0.14 : world.heightAt(state.position.x, state.position.z);
  const restY = groundHeight + C.gearClearance;
  if (state.position.y <= restY) {
    state.position.y = restY;
    if (!state.onGround) {
      const impact = state.verticalSpeed;
      const aligned = Math.abs(Math.sin(state.yaw)) < 0.30 && Math.abs(state.roll) < 0.30;
      if (overRunway && impact > -7.5 && aligned) {
        events.touchedDown = { quality: impact > -2.2 ? 'smooth' : impact > -4.5 ? 'firm' : 'hard' };
        if (events.touchedDown.quality === 'hard') state.hull -= 22;
        state.onGround = true;
      } else if (!overRunway && groundHeight <= 0.4) {
        state.crashed = true; events.crashed = 'ditched in the sea';
      } else if (impact < -8.5 || Math.abs(state.roll) > 0.55) {
        state.crashed = true; events.crashed = 'came down too hard off the runway';
      } else {
        state.hull -= 30;
        events.touchedDown = { quality: 'rough-field' };
        state.onGround = true;
      }
      if (state.hull <= 0) { state.hull = 0; state.crashed = true; events.crashed = 'the airframe gave up'; }
    }
  } else if (state.onGround && state.position.y > restY + 0.4) {
    state.onGround = false;
    state.airborneOnce = true;
    events.tookOff = true;
  }
  if (state.onGround) {
    state.position.y = restY;
    if (state.speed < 0.4 && state.throttle < 0.05) state.stopped = true; else state.stopped = false;
  }
  return events;
}

function flightReadings(state) {
  return {
    speedKmh: state.speed * 3.6,
    altitudeM: Math.max(0, state.position.y),
    headingDeg: flightHeadingDeg(state),
    verticalSpeed: state.verticalSpeed,
    throttle: state.throttle,
    fuel: state.fuel,
    hull: state.hull,
    rollRad: state.roll,
    pitchRad: state.pitch,
  };
}
