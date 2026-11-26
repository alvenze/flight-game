// shots.js - deterministic scenes for taking the entry's screenshots.
// Opening game/index.html with ?shot=start|play|final|end&seed=1 sets up
// a fixed scene (title, mid-course, final approach, debrief) rendered by
// the game's own code, so a screenshot is always a real render. Normal
// play never passes a shot parameter and is untouched by this file.

export function readShotRequest() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { shot, seed: Number(params.get('seed') || 1) };
}

export function applyShotScene(state, request) {
  const { plane, run } = state;
  if (request.shot === 'start') {
    state.phase = 'title';
    plane.x = -260;
    plane.z = -1750;
    plane.alt = 330;
    plane.heading = 0.25;
    plane.roll = -0.18;
    plane.speed = 57;
    plane.throttle = 0.66;
    return;
  }
  if (request.shot === 'play') {
    state.phase = 'flying';
    run.ringIndex = 2;
    run.ringsFlown = 2;
    run.score = 268;
    run.elapsed = 74;
    plane.x = 150;
    plane.z = -2980;
    plane.alt = 322;
    plane.heading = 0.12;
    plane.roll = -0.26;
    plane.pitch = 0.04;
    plane.speed = 66;
    plane.throttle = 0.78;
    plane.fuel = 71;
    plane.gearDown = false;
    return;
  }
  if (request.shot === 'final') {
    state.phase = 'flying';
    run.ringIndex = run.mission.rings.length;
    run.ringsFlown = run.mission.rings.length;
    run.score = 968;
    run.elapsed = 168;
    plane.x = 26;
    plane.z = -1420;
    plane.alt = 118;
    plane.heading = 0.01;
    plane.pitch = -0.03;
    plane.speed = 35;
    plane.throttle = 0.3;
    plane.fuel = 38;
    plane.gearDown = true;
    plane.flaps = 2;
    return;
  }
  if (request.shot === 'end') {
    state.phase = 'debrief';
    run.ringIndex = run.mission.rings.length;
    run.ringsFlown = run.mission.rings.length;
    run.elapsed = 187;
    run.landingPoints = 612;
    run.timeBonus = 138;
    run.score = 1718;
    run.finished = true;
    run.finishKind = 'landed';
    plane.x = 4;
    plane.z = -330;
    plane.alt = 14.4;
    plane.speed = 0;
    plane.throttle = 0;
    plane.fuel = 34;
    plane.onGround = true;
    plane.touchdown = { sink: 1.8, speed: 33, across: 4, time: 187 };
    return;
  }
  // Unknown shot name: fall back to the title scene.
  state.phase = 'title';
}
