// render.js - the chase camera. The valley is drawn as perspective
// ground strips sampled from the heightfield, scenery and rings are
// projected as sprites, and the aeroplane herself is drawn in the lower
// centre of the frame, banking with the stick. Dawn light throughout:
// peach horizon, long shadows, lit instruments.

import { VIEW, WORLD } from './config.js';
import { terrainHeight, surfaceAt, sceneryNear, cloudAt, wrapCoord } from './world.js';
import { forwardVector } from './plane.js';

const FOCAL = 640;
const SKY_TOP = '#274069';
const SKY_MID = '#7f9cc4';
const HORIZON_GLOW = '#f6b26b';
const FOG = '#e9c39b';

const SURFACE_COLORS = {
  water: [52, 96, 138],
  sand: [196, 178, 128],
  fieldGold: [188, 152, 62],
  fieldGreen: [96, 138, 62],
  fieldPale: [148, 168, 92],
  meadow: [110, 148, 74],
  forest: [52, 92, 52],
  rock: [128, 118, 110],
  snow: [232, 236, 240],
  runway: [52, 52, 58],
  apron: [104, 102, 98],
};

export function horizonYFor(plane) {
  return VIEW.horizonBase + plane.pitch * 300;
}

// Project a world point into screen space relative to the plane's nose.
// Returns null when the point is behind the camera.
export function project(plane, wx, wz, walt) {
  const fwd = forwardVector(plane);
  const relX = wrapDelta(wx - plane.x);
  const relZ = wrapDelta(wz - plane.z);
  const depth = relX * fwd.x + relZ * fwd.z;
  if (depth < 6) return null;
  const lateral = relX * fwd.z - relZ * fwd.x * -1; // right vector = (fwd.z, -fwd.x) in xz
  const rightX = Math.cos(plane.heading);
  const rightZ = Math.sin(plane.heading);
  const lat = relX * rightX + relZ * rightZ;
  void lateral;
  const cx = VIEW.width / 2;
  const horizonY = horizonYFor(plane);
  let sx = cx + (lat / depth) * FOCAL;
  let sy = horizonY + ((plane.alt + 6 - walt) / depth) * FOCAL;
  // Bank tilts the whole world a little around the horizon centre.
  const tilt = -plane.roll * 0.42;
  const dx = sx - cx;
  const dy = sy - horizonY;
  sx = cx + dx * Math.cos(tilt) - dy * Math.sin(tilt);
  sy = horizonY + dx * Math.sin(tilt) + dy * Math.cos(tilt);
  return { sx, sy, depth, scale: FOCAL / depth };
}

function wrapDelta(v) {
  const half = WORLD.size / 2;
  while (v > half) v -= WORLD.size;
  while (v < -half) v += WORLD.size;
  return v;
}

export function drawScene(ctx, state) {
  const { plane, time } = state;
  const horizonY = horizonYFor(plane);
  drawSky(ctx, plane, horizonY, time);
  drawClouds(ctx, plane, time, true);
  drawGround(ctx, plane, horizonY);
  drawRunwayMarkings(ctx, plane);
  drawScenery(ctx, plane, time);
  drawRings(ctx, state);
  drawClouds(ctx, plane, time, false);
  if (state.camera === 'chase') {
    drawPlaneShadow(ctx, plane);
    drawAeroplane(ctx, plane, time);
  } else {
    drawCockpitFrame(ctx, plane, time);
  }
  if (plane.damage > 55 && !plane.crashed) drawDamageSmoke(ctx, plane, time);
  if (plane.crashed) drawCrashOverlay(ctx);
}

function drawSky(ctx, plane, horizonY, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 90);
  grad.addColorStop(0, SKY_TOP);
  grad.addColorStop(0.62, SKY_MID);
  grad.addColorStop(1, HORIZON_GLOW);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, horizonY + 90);

  // The sun sits low in the east; it swings across the sky as you turn.
  const sunBearing = 1.15; // world bearing of sunrise
  let rel = sunBearing - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const sunX = VIEW.width / 2 + (rel / 1.25) * (VIEW.width / 2);
  const sunY = horizonY - 120 - Math.sin(time * 0.01) * 2;
  if (sunX > -160 && sunX < VIEW.width + 160) {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255,236,180,0.95)');
    glow.addColorStop(0.18, 'rgba(255,205,120,0.55)');
    glow.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawClouds(ctx, plane, time, farLayer) {
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const cloud = cloudAt(i, time);
    const p = project(plane, cloud.x, cloud.z, cloud.alt);
    if (!p || p.depth > VIEW.viewDistance * 1.25) continue;
    const isFar = p.depth > 1500;
    if (isFar !== farLayer) continue;
    const w = cloud.size * p.scale;
    if (w < 8 || w > 1500) continue;
    ctx.globalAlpha = isFar ? 0.5 : 0.82;
    ctx.fillStyle = '#fdf6ec';
    blob(ctx, p.sx, p.sy, w, w * 0.30);
    ctx.fillStyle = '#e8d9c8';
    blob(ctx, p.sx + w * 0.12, p.sy + w * 0.075, w * 0.8, w * 0.2);
  }
  ctx.restore();
}

function blob(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.28, y + h * 0.1, w * 0.3, h * 0.36, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.3, y + h * 0.08, w * 0.32, h * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
}

// The ground: exponential strips ahead of the nose, each split into
// columns whose colour comes from the surface under that sample.
function drawGround(ctx, plane, horizonY) {
  const fwd = forwardVector(plane);
  const rightX = Math.cos(plane.heading);
  const rightZ = Math.sin(plane.heading);
  const rows = [];
  for (let i = 0; i <= VIEW.stripCount; i++) {
    const t = i / VIEW.stripCount;
    const depth = VIEW.nearDistance * Math.pow(VIEW.viewDistance / VIEW.nearDistance, t);
    const row = [];
    for (let j = 0; j <= VIEW.columnCount; j++) {
      const u = (j / VIEW.columnCount) * 2 - 1;
      const lat = u * depth * VIEW.fovSpread;
      const wx = plane.x + fwd.x * depth + rightX * lat;
      const wz = plane.z + fwd.z * depth + rightZ * lat;
      const h = terrainHeight(wx, wz);
      row.push({ h, wx, wz, depth });
    }
    // Smooth the skyline: at grazing angles one column can tower over
    // its neighbours and read as a spike, so the heights used for
    // projection get two passes of lateral blur (colours stay per-cell).
    for (let pass = 0; pass < 2; pass++) {
      const src = row.map((c) => c.h);
      for (let j = 0; j < row.length; j++) {
        const prev = src[Math.max(0, j - 1)];
        const next = src[Math.min(row.length - 1, j + 1)];
        row[j].h = (prev + src[j] * 2 + next) / 4;
      }
    }
    for (let j = 0; j < row.length; j++) {
      const h = row[j].h;
      const p = project(plane, row[j].wx, row[j].wz, h);
      row[j].sx = p ? p.sx : 0;
      // Cap how far the skyline may rise above the horizon, so distant
      // rim mountains read as a ridge, not as sails.
      row[j].sy = p ? Math.max(p.sy, horizonY - 175) : horizonY;
    }
    rows.push(row);
  }
  for (let i = 0; i < VIEW.stripCount; i++) {
    const near = rows[i];
    const far = rows[i + 1];
    const fogT = Math.min(1, (i / VIEW.stripCount) * 1.18) ** 1.35;
    for (let j = 0; j < VIEW.columnCount; j++) {
      const a = near[j];
      const b = near[j + 1];
      const c = far[j + 1];
      const d = far[j];
      if (d.sy < horizonY - 4 && c.sy < horizonY - 4) continue;
      const midX = (a.wx + c.wx) / 2;
      const midZ = (a.wz + c.wz) / 2;
      const surface = surfaceAt(midX, midZ);
      ctx.fillStyle = shade(SURFACE_COLORS[surface.kind], surface.h, fogT, midX, midZ);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(c.sx, c.sy);
      ctx.lineTo(d.sx, d.sy);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Distance haze over the far valley.
  const haze = ctx.createLinearGradient(0, horizonY - 60, 0, horizonY + 130);
  haze.addColorStop(0, 'rgba(233,195,155,0.5)');
  haze.addColorStop(1, 'rgba(233,195,155,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizonY - 60, VIEW.width, 190);
}

function shade(rgb, h, fogT, x, z) {
  const slopeLight = 0.86 + Math.min(0.3, Math.max(0, (h - 10) / 900));
  const grain = 0.96 + ((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) * 0.05;
  const fog = [233, 195, 155];
  const r = Math.round((rgb[0] * slopeLight * grain) * (1 - fogT) + fog[0] * fogT);
  const g = Math.round((rgb[1] * slopeLight * grain) * (1 - fogT) + fog[1] * fogT);
  const b = Math.round((rgb[2] * slopeLight * grain) * (1 - fogT) + fog[2] * fogT);
  return `rgb(${r},${g},${b})`;
}

function drawRunwayMarkings(ctx, plane) {
  const R = WORLD.runway;
  const corners = [
    project(plane, R.x - R.width / 2, R.z - R.length / 2, 14.6),
    project(plane, R.x + R.width / 2, R.z - R.length / 2, 14.6),
    project(plane, R.x + R.width / 2, R.z + R.length / 2, 14.6),
    project(plane, R.x - R.width / 2, R.z + R.length / 2, 14.6),
  ];
  if (corners.some((c) => !c)) {
    // One end may be behind us while the other shows; draw what we can.
    if (corners.filter(Boolean).length < 3) return;
  }
  ctx.save();
  // Centreline dashes.
  ctx.fillStyle = 'rgba(245,245,240,0.9)';
  for (let s = -R.length / 2 + 26; s < R.length / 2 - 20; s += 46) {
    const a = project(plane, R.x - 1.1, R.z + s, 14.7);
    const b = project(plane, R.x + 1.1, R.z + s, 14.7);
    const c = project(plane, R.x + 1.1, R.z + s + 24, 14.7);
    const d = project(plane, R.x - 1.1, R.z + s + 24, 14.7);
    if (!a || !b || !c || !d) continue;
    quad(ctx, a, b, c, d);
  }
  // Threshold bars at both ends.
  for (const endSign of [-1, 1]) {
    const zBase = R.z + endSign * (R.length / 2 - 14);
    for (let bar = 0; bar < 4; bar++) {
      const bx = R.x - R.width / 2 + 4 + bar * (R.width / 4);
      const a = project(plane, bx, zBase, 14.7);
      const b = project(plane, bx + R.width / 6, zBase, 14.7);
      const c = project(plane, bx + R.width / 6, zBase + endSign * 16, 14.7);
      const d = project(plane, bx, zBase + endSign * 16, 14.7);
      if (!a || !b || !c || !d) continue;
      quad(ctx, a, b, c, d);
    }
  }
  // Edge lights: warm dots down both sides, lit at dawn.
  for (let s = -R.length / 2; s <= R.length / 2; s += 52) {
    for (const side of [-1, 1]) {
      const p = project(plane, R.x + side * (R.width / 2 + 3), R.z + s, 15.4);
      if (!p || p.depth > 2600) continue;
      const r = Math.max(1.2, 3.4 * p.scale * 10);
      ctx.fillStyle = 'rgba(255,196,92,0.95)';
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, Math.min(4.5, r), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // PAPI lights beside the near threshold: two white, two red when on slope.
  const papiZ = R.z - R.length / 2 + 40;
  for (let i = 0; i < 4; i++) {
    const p = project(plane, R.x - R.width / 2 - 9, papiZ + i * 5, 15.6);
    if (!p || p.depth > 2200) continue;
    const agl = plane.alt - 14;
    const onSlope = agl > 0 && Math.abs(Math.atan2(agl, Math.max(30, p.depth)) - 0.052) < 0.02;
    ctx.fillStyle = i < 2 ? '#ffffff' : onSlope ? '#ffffff' : '#ff4444';
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, Math.min(4, Math.max(1.4, 26 * p.scale)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function quad(ctx, a, b, c, d) {
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.lineTo(c.sx, c.sy);
  ctx.lineTo(d.sx, d.sy);
  ctx.closePath();
  ctx.fill();
}

function drawScenery(ctx, plane, time) {
  const items = sceneryNear(plane.x, plane.z, 1500)
    .map((item) => ({ item, p: project(plane, item.x, item.z, item.h) }))
    .filter((e) => e.p && e.p.depth < 1700)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { item, p } of items) {
    const s = item.size * p.scale;
    if (s < 2 || s > 700) continue;
    if (item.kind === 'pine') drawPine(ctx, p.sx, p.sy, s);
    else if (item.kind === 'house') drawHouse(ctx, p.sx, p.sy, s, item.hue);
    else if (item.kind === 'hangar') drawHangar(ctx, p.sx, p.sy, s);
    else if (item.kind === 'tower') drawTower(ctx, p.sx, p.sy, s);
    else if (item.kind === 'windsock') drawWindsock(ctx, p.sx, p.sy, s, time);
  }
}

function drawPine(ctx, x, y, s) {
  ctx.fillStyle = '#5a4230';
  ctx.fillRect(x - s * 0.03, y - s * 0.24, s * 0.06, s * 0.24);
  ctx.fillStyle = '#2e5c34';
  for (let tier = 0; tier < 3; tier++) {
    const w = s * (0.42 - tier * 0.1);
    const ty = y - s * (0.18 + tier * 0.26);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, ty);
    ctx.lineTo(x + w / 2, ty);
    ctx.lineTo(x, ty - s * 0.34);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHouse(ctx, x, y, s, hue) {
  const wall = ['#d9c8a8', '#c9d2d8', '#e0b49a', '#d8d3b8'][Math.floor(hue * 4) % 4];
  ctx.fillStyle = wall;
  ctx.fillRect(x - s * 0.4, y - s * 0.42, s * 0.8, s * 0.42);
  ctx.fillStyle = '#8a4a38';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.48, y - s * 0.42);
  ctx.lineTo(x + s * 0.48, y - s * 0.42);
  ctx.lineTo(x, y - s * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,214,120,0.95)';
  ctx.fillRect(x - s * 0.22, y - s * 0.3, s * 0.13, s * 0.13);
  ctx.fillRect(x + s * 0.1, y - s * 0.3, s * 0.13, s * 0.13);
}

function drawHangar(ctx, x, y, s) {
  ctx.fillStyle = '#7d8894';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.6, y);
  ctx.lineTo(x - s * 0.6, y - s * 0.34);
  ctx.quadraticCurveTo(x, y - s * 0.78, x + s * 0.6, y - s * 0.34);
  ctx.lineTo(x + s * 0.6, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4c565f';
  ctx.fillRect(x - s * 0.3, y - s * 0.36, s * 0.6, s * 0.36);
}

function drawTower(ctx, x, y, s) {
  ctx.fillStyle = '#b9bec4';
  ctx.fillRect(x - s * 0.09, y - s * 0.8, s * 0.18, s * 0.8);
  ctx.fillStyle = '#33506e';
  ctx.fillRect(x - s * 0.24, y - s, s * 0.48, s * 0.22);
  ctx.fillStyle = 'rgba(255,120,90,0.9)';
  ctx.beginPath();
  ctx.arc(x, y - s * 1.04, Math.max(1.5, s * 0.045), 0, Math.PI * 2);
  ctx.fill();
}

function drawWindsock(ctx, x, y, s, time) {
  ctx.strokeStyle = '#dddddd';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - s);
  ctx.stroke();
  const wave = Math.sin(time * 3.1) * s * 0.05;
  ctx.fillStyle = '#e8762c';
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s * 0.52, y - s * 0.9 + wave);
  ctx.lineTo(x, y - s * 0.78);
  ctx.closePath();
  ctx.fill();
}

function drawRings(ctx, state) {
  const { plane, run, time } = state;
  const rings = run.mission.rings;
  // Far rings first so the lit one draws on top.
  const order = rings.map((r, i) => ({ r, i })).sort((a, b) => {
    const da = Math.hypot(a.r.x - plane.x, a.r.z - plane.z);
    const db = Math.hypot(b.r.x - plane.x, b.r.z - plane.z);
    return db - da;
  });
  for (const { r, i } of order) {
    const p = project(plane, r.x, r.z, r.alt);
    if (!p || p.depth > VIEW.viewDistance) continue;
    if (i < run.ringIndex && p.depth > 1600) continue; // flown rings fade out
    const radPx = r.radius * p.scale;
    if (radPx < 3 || radPx > 2600) continue;
    const isNext = i === run.ringIndex;
    const isDone = i < run.ringIndex;
    ctx.save();
    if (isNext) {
      // A pillar of light so the next ring can be found across the valley.
      const base = project(plane, r.x, r.z, terrainHeight(r.x, r.z));
      if (base) {
        const grad = ctx.createLinearGradient(0, p.sy, 0, base.sy);
        grad.addColorStop(0, 'rgba(255,205,84,0.34)');
        grad.addColorStop(1, 'rgba(255,205,84,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(p.sx - radPx * 0.16, Math.min(p.sy, base.sy), radPx * 0.32, Math.abs(base.sy - p.sy));
      }
      const pulse = 1 + Math.sin(time * 4) * 0.045;
      ctx.strokeStyle = '#ffd34f';
      ctx.lineWidth = Math.max(3, radPx * 0.075 * pulse);
      ctx.shadowColor = 'rgba(255,190,60,0.9)';
      ctx.shadowBlur = 22;
    } else if (isDone) {
      ctx.strokeStyle = 'rgba(140,220,160,0.55)';
      ctx.lineWidth = Math.max(1.5, radPx * 0.045);
    } else {
      ctx.strokeStyle = 'rgba(255,205,110,0.5)';
      ctx.lineWidth = Math.max(1.5, radPx * 0.05);
    }
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, radPx, radPx * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// The aeroplane in chase view: a cream-and-red high-wing tourer drawn
// with paths, propeller blurred, nav lights lit, gear and flaps visible.
export function drawAeroplane(ctx, plane, time) {
  const cx = VIEW.width / 2 - plane.roll * 60;
  const cy = VIEW.height * 0.66 + Math.sin(plane.pitch) * -120 + Math.sin(time * 2.2) * 2.5;
  const s = 1.06 + Math.min(0.1, Math.max(0, (60 - plane.speed) * 0.001));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(s, s);

  // Wing (behind the fuselage), slightly swept, red tips.
  ctx.fillStyle = '#e8e2d4';
  roundRect(ctx, -168, -34, 336, 30, 13);
  ctx.fill();
  ctx.fillStyle = '#c33d2e';
  roundRect(ctx, -168, -34, 34, 30, 12);
  ctx.fill();
  roundRect(ctx, 134, -34, 34, 30, 12);
  ctx.fill();
  // Wing struts.
  ctx.strokeStyle = '#9a958a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-58, -8);
  ctx.lineTo(-30, 40);
  ctx.moveTo(58, -8);
  ctx.lineTo(30, 40);
  ctx.stroke();

  // Fuselage.
  const body = ctx.createLinearGradient(0, -30, 0, 62);
  body.addColorStop(0, '#f4efe2');
  body.addColorStop(0.55, '#ddd5c2');
  body.addColorStop(1, '#b7ae99');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-34, -26);
  ctx.quadraticCurveTo(0, -40, 34, -26);
  ctx.quadraticCurveTo(44, 10, 30, 44);
  ctx.quadraticCurveTo(0, 60, -30, 44);
  ctx.quadraticCurveTo(-44, 10, -34, -26);
  ctx.fill();
  // Livery stripe.
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath();
  ctx.moveTo(-40, 16);
  ctx.quadraticCurveTo(0, 26, 40, 16);
  ctx.lineTo(38, 28);
  ctx.quadraticCurveTo(0, 38, -38, 28);
  ctx.closePath();
  ctx.fill();

  // Canopy glass, dawn-lit.
  const glass = ctx.createLinearGradient(0, -34, 0, 2);
  glass.addColorStop(0, '#bfe0f2');
  glass.addColorStop(1, '#3d6a8c');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-19, -28);
  ctx.quadraticCurveTo(0, -38, 19, -28);
  ctx.quadraticCurveTo(22, -6, 12, 2);
  ctx.lineTo(-12, 2);
  ctx.quadraticCurveTo(-22, -6, -19, -28);
  ctx.fill();

  // Tailplane and fin (seen from behind, small), rudder stripe.
  ctx.fillStyle = '#e8e2d4';
  roundRect(ctx, -52, 40, 104, 13, 6);
  ctx.fill();
  ctx.fillStyle = '#c33d2e';
  roundRect(ctx, -7, 24, 14, 22, 5);
  ctx.fill();

  // Propeller: a blurred disc and a spinning cross, at the nose (which
  // points away from us, so the disc reads as a halo over the canopy).
  const spin = time * (14 + plane.throttle * 46);
  ctx.save();
  ctx.translate(0, -18);
  ctx.rotate(spin);
  ctx.fillStyle = 'rgba(40,40,44,0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 52, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(0, 0, 7, 52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(230,230,230,0.20)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, -18, 54, 0, Math.PI * 2);
  ctx.stroke();

  // Landing gear: struts and wheels when down.
  if (plane.gearDown) {
    ctx.strokeStyle = '#6d6a62';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-26, 44);
    ctx.lineTo(-38, 74);
    ctx.moveTo(26, 44);
    ctx.lineTo(38, 74);
    ctx.stroke();
    ctx.fillStyle = '#26262a';
    ctx.beginPath();
    ctx.arc(-39, 78, 10, 0, Math.PI * 2);
    ctx.arc(39, 78, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  // Flap hint: dark trailing edge drops with flap stages.
  if (plane.flaps > 0) {
    ctx.fillStyle = 'rgba(70,70,74,0.75)';
    roundRect(ctx, -120, -2, 240, 5 + plane.flaps * 3, 3);
    ctx.fill();
  }

  // Navigation lights: red left, green right, white strobe on the tail.
  light(ctx, -168, -18, '#ff3b30');
  light(ctx, 168, -18, '#2eff7a');
  if (Math.floor(time * 1.4) % 2 === 0) light(ctx, 0, 50, '#ffffff');
  ctx.restore();
}

function light(ctx, x, y, color) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlaneShadow(ctx, plane) {
  const groundH = terrainHeight(plane.x, plane.z);
  const agl = plane.alt - groundH;
  if (agl > 320) return;
  const p = project(plane, plane.x, plane.z, groundH);
  if (!p) return;
  const w = Math.max(10, 190 * p.scale) * Math.max(0.25, 1 - agl / 380);
  ctx.save();
  ctx.globalAlpha = 0.26 * Math.max(0.2, 1 - agl / 340);
  ctx.fillStyle = '#1c2416';
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy, w, w * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Cockpit camera: a glareshield and window posts frame the same world;
// the instrument panel (drawn by hud.js) sits under the shield.
function drawCockpitFrame(ctx, plane, time) {
  void time;
  ctx.save();
  ctx.fillStyle = '#23262b';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  ctx.lineTo(0, VIEW.height * 0.60);
  ctx.quadraticCurveTo(VIEW.width * 0.30, VIEW.height * 0.70, VIEW.width * 0.5, VIEW.height * 0.685);
  ctx.quadraticCurveTo(VIEW.width * 0.70, VIEW.height * 0.70, VIEW.width, VIEW.height * 0.60);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fill();
  // Window posts.
  ctx.fillStyle = '#2b2e33';
  ctx.save();
  ctx.translate(VIEW.width / 2, VIEW.height * 0.66);
  ctx.rotate(plane.roll * 0.1);
  ctx.fillRect(-14, -VIEW.height * 0.66, 28, VIEW.height * 0.30);
  ctx.restore();
  ctx.fillRect(0, 0, 54, VIEW.height * 0.62);
  ctx.fillRect(VIEW.width - 54, 0, 54, VIEW.height * 0.62);
  // Compass ball on the glareshield.
  ctx.fillStyle = '#15171a';
  ctx.beginPath();
  ctx.arc(VIEW.width / 2, VIEW.height * 0.665, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd34f';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const dirs = ['N', 'E', 'S', 'W'];
  const idx = Math.round((((plane.heading * 180) / Math.PI + 360) % 360) / 90) % 4;
  ctx.fillText(dirs[idx], VIEW.width / 2, VIEW.height * 0.665 + 5);
  ctx.restore();
}

function drawDamageSmoke(ctx, plane, time) {
  const cx = VIEW.width / 2 - plane.roll * 60;
  const cy = VIEW.height * 0.62;
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const drift = ((time * 60 + i * 37) % 190);
    ctx.globalAlpha = 0.16 * (1 - drift / 190);
    ctx.fillStyle = '#33302c';
    ctx.beginPath();
    ctx.arc(cx + Math.sin(i * 7 + time) * 16, cy - drift, 12 + drift * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCrashOverlay(ctx) {
  ctx.fillStyle = 'rgba(30,8,4,0.34)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
