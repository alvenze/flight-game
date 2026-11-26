// main.js - Skyhaul's bootstrap and game loop. Owns the state machine
// (title -> flying -> paused -> debrief), feeds input to the flight
// model, checks rings and landings, and asks render.js and hud.js to
// draw each frame. Everything else lives in its own module.

import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createPlane, stepPlane } from './plane.js';
import { MISSIONS, createRun, windAt, checkRing, finishRun } from './missions.js';
import { drawScene } from './render.js';
import { drawHud, drawTitleScreen, drawPausedScreen, drawDebriefScreen, setWindText } from './hud.js';
import { readShotRequest, applyShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

const state = {
  phase: 'title', // title | flying | paused | debrief
  plane: createPlane(),
  run: createRun(0),
  camera: 'chase', // chase | cockpit
  time: 0,
  toast: null,
  finishTimer: 0,
  bestScore: 0,
};

const shotRequest = readShotRequest();
if (shotRequest) applyShotScene(state, shotRequest);

function startSortie(missionIndex) {
  state.plane = createPlane();
  state.run = createRun(missionIndex);
  state.phase = 'flying';
  state.finishTimer = 0;
  state.toast = { text: state.run.mission.name, at: state.time };
}

function handlePressed(pressed) {
  if (pressed.has('Enter') || pressed.has('MouseDown')) {
    audio.start();
    audio.click();
    if (state.phase === 'title') startSortie(state.run.missionIndex);
    else if (state.phase === 'debrief') {
      const next = state.run.finishKind === 'landed' && state.run.missionIndex < MISSIONS.length - 1
        ? state.run.missionIndex + 1
        : state.run.missionIndex;
      startSortie(next);
    }
  }
  if (pressed.has('KeyP') && (state.phase === 'flying' || state.phase === 'paused')) {
    state.phase = state.phase === 'flying' ? 'paused' : 'flying';
  }
  if (pressed.has('KeyR') && state.phase !== 'title') startSortie(state.run.missionIndex);
  if (state.phase !== 'flying') return;
  if (pressed.has('KeyG')) {
    state.plane.gearDown = !state.plane.gearDown;
    audio.gearClunk();
    state.toast = { text: state.plane.gearDown ? 'GEAR DOWN' : 'GEAR UP', at: state.time };
  }
  if (pressed.has('KeyF')) {
    state.plane.flaps = (state.plane.flaps + 1) % 3;
    state.toast = { text: `FLAPS ${['UP', '1/2', 'FULL'][state.plane.flaps]}`, at: state.time };
  }
  if (pressed.has('KeyB')) {
    state.plane.brake = !state.plane.brake;
    state.toast = { text: state.plane.brake ? 'AIR BRAKE OUT' : 'AIR BRAKE IN', at: state.time };
  }
  if (pressed.has('KeyC')) {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    state.toast = { text: state.camera === 'chase' ? 'CHASE CAMERA' : 'COCKPIT CAMERA', at: state.time };
  }
}

let lastStamp = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastStamp) / 1000);
  lastStamp = now;
  if (shotRequest) dt = Math.min(dt, 1 / 30);
  state.time += dt;

  const pressed = input.drainPressed();
  handlePressed(pressed);
  const controls = input.readControls();
  state.plane.brake = state.plane.brake && state.phase === 'flying' ? state.plane.brake : state.plane.brake;
  controls.brake = state.plane.brake;

  const frameWind = windAt(state.run, state.time);
  setWindText(`${Math.round(frameWind.strength * 1.94)} kt`);
  if (state.phase === 'flying') {
    const plane = state.plane;
    const prev = { x: plane.x, z: plane.z, alt: plane.alt };
    stepPlane(plane, controls, dt, frameWind);
    state.run.elapsed += dt;

    const flown = checkRing(state.run, plane, prev);
    if (flown) {
      audio.ringChime();
      state.toast = { text: flown.note, at: state.time };
      if (state.run.ringIndex >= state.run.mission.rings.length) {
        state.toast = { text: 'ALL RINGS FLOWN - LAND AT THE STRIP', at: state.time };
      }
    }

    if (plane.crashed) {
      audio.crash();
      finishRun(state.run, plane);
      state.finishTimer += dt;
      if (state.finishTimer > 1.4) state.phase = 'debrief';
    } else if (plane.touchdown && plane.onGround && plane.speed < 2.5) {
      const wasFirst = !state.run.finished;
      finishRun(state.run, plane);
      if (wasFirst && state.run.finishKind === 'landed') audio.fanfare();
      if (wasFirst) audio.touchdown();
      state.finishTimer += dt;
      if (state.finishTimer > 1.1) state.phase = 'debrief';
    }
    audio.update(plane.throttle, plane.speed / 118, true);
  } else {
    audio.update(0, 0, false);
  }

  if (state.run.score > state.bestScore) state.bestScore = state.run.score;

  drawScene(ctx, state);
  drawHud(ctx, state);
  if (state.phase === 'title') drawTitleScreen(ctx, state);
  if (state.phase === 'paused') drawPausedScreen(ctx);
  if (state.phase === 'debrief') drawDebriefScreen(ctx, state);
}

requestAnimationFrame(frame);
