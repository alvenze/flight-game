// missions.js - the three sorties of Skyhaul and the state of a run:
// which ring is lit, what has been scored, the wind that pushes you, and
// how a sortie ends (landed, crashed, or out of sky).

import { SCORING } from './config.js';
import { riverCenterX } from './world.js';
import { mulberry32 } from './random.js';

function ring(x, z, alt, radius) {
  return { x, z, alt, radius: radius || 46 };
}

// Ring courses are laid out by hand against the valley's landmarks: the
// first sortie tours the valley, the second threads the river low, the
// third climbs to the summit rim and asks you to come home and land.
export const MISSIONS = [
  {
    id: 'dawn-patrol',
    name: 'Sortie 1 - Dawn Patrol',
    brief: 'Eight golden rings over the valley. Fly them in order, then land on the runway.',
    parSeconds: 210,
    windBase: 1.6,
    rings: [
      ring(120, -1900, 300), ring(700, -2600, 360), ring(300, -3400, 300),
      ring(-600, -3100, 380), ring(-1150, -2300, 300), ring(-700, -1500, 240),
      ring(150, -1050, 260), ring(60, -620, 210, 40),
    ],
    requireLanding: true,
  },
  {
    id: 'river-run',
    name: 'Sortie 2 - River Run',
    brief: 'Ten rings thread the river, low and quick. Stay under 500 ft through a ring for the low-pass bonus.',
    parSeconds: 240,
    windBase: 3.0,
    rings: [
      ring(riverCenterX(-400), -400, 130, 40), ring(riverCenterX(300), 300, 120, 40),
      ring(riverCenterX(1000), 1000, 140, 40), ring(riverCenterX(1700), 1700, 120, 38),
      ring(riverCenterX(2400), 2400, 150, 40), ring(riverCenterX(3100), 3100, 130, 38),
      ring(riverCenterX(3700), 3700, 160, 40), ring(riverCenterX(3000), 3000, 200, 42),
      ring(riverCenterX(2100), 2100, 190, 42), ring(riverCenterX(1200), 1200, 180, 42),
    ],
    requireLanding: true,
  },
  {
    id: 'summit-post',
    name: 'Sortie 3 - Summit Post',
    brief: 'Six rings climb the north rim to the summit beacon, then the long way home to the runway.',
    parSeconds: 280,
    windBase: 4.4,
    rings: [
      ring(-300, -1800, 420), ring(500, -2600, 620), ring(1100, -3400, 830),
      ring(500, -4100, 1010, 52), ring(-500, -3500, 800), ring(-200, -2400, 520),
    ],
    requireLanding: true,
  },
];

export function createRun(missionIndex) {
  const mission = MISSIONS[missionIndex];
  return {
    mission,
    missionIndex,
    ringIndex: 0,
    ringsFlown: 0,
    score: 0,
    events: [], // {text, t} feed for the debrief screen
    startedAt: 0,
    elapsed: 0,
    finished: false,
    finishKind: '', // 'landed' | 'belly' | 'crashed' | 'ditched'
    landingPoints: 0,
    timeBonus: 0,
    windPhase: Math.random() * 10,
  };
}

// Wind: a slow veering breeze plus gusts, stronger on later sorties.
export function windAt(run, time) {
  const base = run.mission.windBase;
  const angle = Math.sin(time * 0.05 + run.windPhase) * 0.7 + Math.sin(time * 0.013) * 0.4;
  const gust = Math.max(0, Math.sin(time * 0.6 + run.windPhase * 3)) * base * 0.55;
  const strength = base + gust;
  return { x: Math.sin(angle) * strength, z: -Math.cos(angle) * strength, strength };
}

// Check the plane against the lit ring. A ring is flown when the plane
// crosses its plane within its radius; the crossing is scored on speed
// and, on the river, on flying it low.
export function checkRing(run, plane, prev) {
  const target = run.mission.rings[run.ringIndex];
  if (!target || plane.crashed) return null;
  const dx = plane.x - target.x;
  const dz = plane.z - target.z;
  const dist = Math.hypot(dx, dz);
  const altGap = Math.abs(plane.alt - target.alt);
  if (dist < target.radius && altGap < target.radius * 0.9) {
    const speedBonus = Math.round(
      Math.min(1, Math.max(0, (plane.speed - 30) / 70)) * SCORING.ringSpeedBonusMax,
    );
    let points = SCORING.ringBase + speedBonus;
    let note = `Ring ${run.ringIndex + 1}: +${points}`;
    if (run.mission.id === 'river-run' && plane.alt * 3.28084 < 500) {
      points += SCORING.lowPassBonus;
      note += ` (low pass +${SCORING.lowPassBonus})`;
    }
    run.score += points;
    run.ringsFlown += 1;
    run.ringIndex += 1;
    run.events.push({ text: note, t: run.elapsed });
    return { points, note };
  }
  void prev;
  return null;
}

export function finishRun(run, plane) {
  if (run.finished) return;
  run.finished = true;
  if (plane.crashed) {
    run.finishKind = 'crashed';
    return;
  }
  if (plane.touchdown) {
    run.finishKind = plane.touchdown.belly ? 'belly' : 'landed';
    if (!plane.touchdown.belly) {
      const centerBonus = Math.max(0, SCORING.landingCenterBonus - Math.abs(plane.touchdown.across) * 9);
      run.landingPoints = SCORING.landingBonus + Math.round(centerBonus);
      const allRings = run.ringsFlown >= run.mission.rings.length;
      if (allRings) {
        run.timeBonus = Math.max(0, Math.round((run.mission.parSeconds - run.elapsed) * SCORING.missionTimeBonusPerSecond));
      }
      run.score += run.landingPoints + run.timeBonus;
    }
  }
}

// A small deterministic helper kept for the debrief's star rating.
export function starRating(run) {
  const total = run.mission.rings.length;
  if (run.finishKind === 'crashed') return 0;
  if (run.ringsFlown >= total && run.finishKind === 'landed') return 3;
  if (run.ringsFlown >= Math.ceil(total * 0.6)) return 2;
  if (run.ringsFlown > 0) return 1;
  return 0;
}

export function seededStartOffset(seed) {
  const rand = mulberry32(seed);
  return Math.floor(rand() * 3);
}
