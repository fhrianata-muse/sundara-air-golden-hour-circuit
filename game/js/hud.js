// hud.js — the cockpit's voice in the browser: altitude, speed and heading
// always on show, fuel and hull as bars, the mission objective, a guide arrow
// to the next ring, and centre-screen messages for the moments that matter.

const hudElements = {
  alt: document.getElementById('hud-alt'),
  spd: document.getElementById('hud-spd'),
  hdg: document.getElementById('hud-hdg'),
  fuelFill: document.getElementById('fuel-fill'),
  hullFill: document.getElementById('hull-fill'),
  objective: document.getElementById('hud-objective'),
  message: document.getElementById('hud-message'),
  ringGuide: document.getElementById('hud-ring-guide'),
  ringArrow: document.getElementById('ring-arrow'),
  ringDistance: document.getElementById('ring-distance'),
  overlay: document.getElementById('overlay'),
  overlayBody: document.getElementById('overlay-body'),
};

let hudMessageTimer = 0;

function showHudMessage(text, holdSeconds = 3.2) {
  hudElements.message.textContent = text;
  hudElements.message.classList.remove('hidden');
  hudMessageTimer = holdSeconds;
}

function updateHud(readings, mission, state, cameraForward, dt) {
  hudElements.alt.textContent = String(Math.round(readings.altitudeM));
  hudElements.spd.textContent = String(Math.round(readings.speedKmh));
  hudElements.hdg.textContent = String(Math.round(readings.headingDeg)).padStart(3, '0');
  hudElements.fuelFill.style.width = `${Math.max(0, readings.fuel)}%`;
  hudElements.fuelFill.style.background = readings.fuel < 22 ? '#e0483e' : '#ffb02e';
  hudElements.hullFill.style.width = `${Math.max(0, readings.hull)}%`;
  hudElements.hullFill.style.background = readings.hull < 45 ? '#e0483e' : '#57e6a3';
  hudElements.objective.textContent = mission.objectiveText();

  if (mission.message) {
    showHudMessage(mission.message, 3.4);
    mission.message = '';
  }
  if (hudMessageTimer > 0) {
    hudMessageTimer -= dt;
    if (hudMessageTimer <= 0) hudElements.message.classList.add('hidden');
  }

  const target = mission.activeRingPosition();
  if (target && !state.onGround) {
    const toTarget = target.clone().sub(state.position);
    const distance = toTarget.length();
    const bearing = (Math.atan2(toTarget.x, -toTarget.z) * 180 / Math.PI + 360) % 360;
    let relative = bearing - readings.headingDeg;
    relative = ((relative + 540) % 360) - 180;
    hudElements.ringGuide.classList.remove('hidden');
    hudElements.ringArrow.style.transform = `rotate(${relative - 90}deg)`;
    hudElements.ringDistance.textContent = `${Math.round(distance)} m`;
  } else {
    hudElements.ringGuide.classList.add('hidden');
  }
}

function showOverlay(html) {
  hudElements.overlayBody.innerHTML = html;
  hudElements.overlay.classList.remove('hidden');
}

function hideOverlay() {
  hudElements.overlay.classList.add('hidden');
}
