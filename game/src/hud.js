// hud.js - everything the pilot reads: the top HUD strip with altitude,
// speed and heading, the six-instrument panel along the bottom with lit
// gauges, the minimap, warnings, and the title / pause / debrief screens.

import { VIEW, WORLD, KEYS_HINT } from './config.js';
import { headingDegrees, speedKnots, altitudeFeet } from './plane.js';
import { starRating } from './missions.js';
import { roundRect } from './render.js';

const INK = '#f3ede0';
const AMBER = '#ffb347';
const GREEN = '#57e389';
const RED = '#ff5a4e';

export function drawHud(ctx, state) {
  const { plane, run } = state;
  drawTopStrip(ctx, state);
  drawMissionPanel(ctx, state);
  drawMinimap(ctx, state);
  drawInstrumentPanel(ctx, state);
  if (plane.stalled && state.phase === 'flying') flashWarning(ctx, 'STALL', VIEW.width / 2, 168, state.time);
  if (plane.fuel < 22 && state.phase === 'flying') {
    ctx.fillStyle = RED;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL', VIEW.width / 2, 196);
  }
  if (!plane.gearDown && plane.alt - 14 < 190 && state.phase === 'flying') {
    ctx.fillStyle = AMBER;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GEAR UP', VIEW.width / 2, 222);
  }
  if (state.toast && state.time - state.toast.at < 2.6) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (2.6 - (state.time - state.toast.at)) / 0.7);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast.text, VIEW.width / 2, 132);
    ctx.restore();
  }
  void run;
}

function drawTopStrip(ctx, state) {
  const { plane } = state;
  ctx.save();
  ctx.fillStyle = 'rgba(12,16,22,0.62)';
  roundRect(ctx, VIEW.width / 2 - 330, 14, 660, 56, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.stroke();
  const alt = Math.round(altitudeFeet(plane));
  const spd = Math.round(speedKnots(plane));
  const hdg = String(Math.round(headingDegrees(plane))).padStart(3, '0');
  const vsi = Math.round(plane.verticalSpeed * 196.85);
  ctx.textAlign = 'center';
  hudValue(ctx, VIEW.width / 2 - 240, `${alt.toLocaleString()} ft`, 'ALTITUDE');
  hudValue(ctx, VIEW.width / 2 - 82, `${spd} kt`, 'AIRSPEED');
  hudValue(ctx, VIEW.width / 2 + 76, `${hdg}°`, 'HEADING');
  hudValue(ctx, VIEW.width / 2 + 234, `${vsi >= 0 ? '+' : ''}${vsi}`, 'VERT SPD');
  ctx.restore();
}

function hudValue(ctx, x, value, label) {
  ctx.fillStyle = INK;
  ctx.font = 'bold 24px ui-monospace, monospace';
  ctx.fillText(value, x, 46);
  ctx.fillStyle = 'rgba(243,237,224,0.55)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText(label, x, 61);
}

function drawMissionPanel(ctx, state) {
  const { run, plane } = state;
  ctx.save();
  ctx.fillStyle = 'rgba(12,16,22,0.55)';
  roundRect(ctx, 16, 14, 252, 104, 12);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(run.mission.name, 30, 40);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(243,237,224,0.8)';
  const total = run.mission.rings.length;
  ctx.fillText(`Rings  ${run.ringsFlown} / ${total}`, 30, 64);
  const next = run.mission.rings[run.ringIndex];
  if (next) {
    const dist = Math.round(Math.hypot(next.x - plane.x, next.z - plane.z));
    ctx.fillText(`Next ring  ${dist} m`, 30, 84);
  } else {
    ctx.fillStyle = GREEN;
    ctx.fillText('All rings flown - land at the strip', 30, 84);
  }
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.fillText(`SCORE ${run.score}`, 30, 106);
  ctx.restore();
}

function drawMinimap(ctx, state) {
  const { plane, run } = state;
  const box = { x: VIEW.width - 176, y: 14, w: 160, h: 160 };
  ctx.save();
  ctx.fillStyle = 'rgba(14,22,16,0.72)';
  roundRect(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.stroke();
  const toMap = (wx, wz) => ({
    x: box.x + box.w / 2 + (wx / WORLD.size) * box.w,
    y: box.y + box.h / 2 + (wz / WORLD.size) * box.h,
  });
  // Runway tick.
  const rp = toMap(WORLD.runway.x, WORLD.runway.z);
  ctx.fillStyle = '#cfd4da';
  ctx.fillRect(rp.x - 1.5, rp.y - 9, 3, 18);
  // Rings.
  run.mission.rings.forEach((r, i) => {
    const p = toMap(r.x, r.z);
    ctx.fillStyle = i < run.ringIndex ? 'rgba(120,220,150,0.8)' : i === run.ringIndex ? '#ffd34f' : 'rgba(255,205,110,0.55)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, i === run.ringIndex ? 4.4 : 3, 0, Math.PI * 2);
    ctx.fill();
  });
  // The aeroplane, nose up the map rotated by heading.
  const pp = toMap(plane.x, plane.z);
  ctx.translate(pp.x, pp.y);
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = 'rgba(243,237,224,0.6)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('KESTREL VALLEY', box.x + box.w - 8, box.y + box.h - 8);
  ctx.restore();
}

// --- the instrument panel ---------------------------------------------

function drawInstrumentPanel(ctx, state) {
  const { plane } = state;
  const panelY = VIEW.height - 148;
  ctx.save();
  const grad = ctx.createLinearGradient(0, panelY, 0, VIEW.height);
  grad.addColorStop(0, '#2b2f36');
  grad.addColorStop(1, '#14161a');
  ctx.fillStyle = grad;
  roundRect(ctx, 150, panelY, VIEW.width - 300, 132, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.stroke();

  const cy = panelY + 66;
  drawAttitudeGauge(ctx, 268, cy, 52, plane);
  drawSpeedGauge(ctx, 402, cy, 52, plane);
  drawAltimeterGauge(ctx, 536, cy, 52, plane);
  drawCompassStrip(ctx, 620, panelY + 22, 240, plane);
  drawThrottleAndFuel(ctx, 640, panelY + 62, plane);
  drawGearAndFlaps(ctx, 920, panelY + 30, plane, state.time);
  ctx.restore();
}

function gaugeFace(ctx, x, y, r, label) {
  ctx.fillStyle = '#101216';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a5058';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(243,237,224,0.55)';
  ctx.font = '9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r - 7);
}

function needle(ctx, x, y, angle, len, color) {
  ctx.strokeStyle = color || '#ffd34f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.sin(angle) * len, y - Math.cos(angle) * len);
  ctx.stroke();
  ctx.fillStyle = '#d8d8d8';
  ctx.beginPath();
  ctx.arc(x, y, 3.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawAttitudeGauge(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * 90;
  ctx.fillStyle = '#3f74a8';
  ctx.fillRect(-r, -r + pitchPx - 0, r * 2, r + 60);
  ctx.fillStyle = '#8a6844';
  ctx.fillRect(-r, pitchPx, r * 2, r * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, pitchPx);
  ctx.lineTo(r, pitchPx);
  ctx.stroke();
  for (const mark of [-20, -10, 10, 20]) {
    const my = pitchPx - mark * 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, my);
    ctx.lineTo(10, my);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol + bezel.
  ctx.strokeStyle = '#ffd34f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 26, y);
  ctx.lineTo(x - 8, y);
  ctx.lineTo(x, y + 5);
  ctx.lineTo(x + 8, y);
  ctx.lineTo(x + 26, y);
  ctx.stroke();
  ctx.strokeStyle = '#4a5058';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(243,237,224,0.55)';
  ctx.font = '9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', x, y + r - 7);
}

function drawSpeedGauge(ctx, x, y, r, plane) {
  gaugeFace(ctx, x, y, r, 'AIRSPEED');
  const kt = speedKnots(plane);
  for (let v = 0; v <= 240; v += 40) {
    const a = -2.25 + (v / 240) * 4.5;
    const tx = x + Math.sin(a) * (r - 12);
    const ty = y - Math.cos(a) * (r - 12);
    ctx.fillStyle = v < 46 ? RED : INK;
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(v), tx, ty + 3);
  }
  // Stall band.
  ctx.strokeStyle = RED;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, r - 5, Math.PI * 0.78, Math.PI * 0.98);
  ctx.stroke();
  needle(ctx, x, y, -2.25 + Math.min(1, kt / 240) * 4.5, r - 16);
  ctx.fillStyle = INK;
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(kt)}`, x, y + 22);
}

function drawAltimeterGauge(ctx, x, y, r, plane) {
  gaugeFace(ctx, x, y, r, 'ALTIMETER');
  const ft = altitudeFeet(plane);
  for (let v = 0; v < 10; v++) {
    const a = (v / 10) * Math.PI * 2;
    const tx = x + Math.sin(a) * (r - 12);
    const ty = y - Math.cos(a) * (r - 12);
    ctx.fillStyle = INK;
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(v), tx, ty + 3);
  }
  needle(ctx, x, y, ((ft % 1000) / 1000) * Math.PI * 2, r - 14);
  needle(ctx, x, y, ((ft % 10000) / 10000) * Math.PI * 2, r - 24, '#e8e2d4');
  ctx.fillStyle = INK;
  ctx.font = 'bold 11px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(ft)} ft`, x, y + 22);
}

function drawCompassStrip(ctx, x, y, w, plane) {
  ctx.save();
  ctx.fillStyle = '#101216';
  roundRect(ctx, x, y, w, 26, 6);
  ctx.fill();
  ctx.beginPath();
  roundRect(ctx, x, y, w, 26, 6);
  ctx.clip();
  const deg = headingDegrees(plane);
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.textAlign = 'center';
  for (let off = -60; off <= 60; off += 10) {
    let d = Math.round((deg + off) / 10) * 10;
    const px = x + w / 2 + (d - deg) * 2.4;
    d = ((d % 360) + 360) % 360;
    ctx.fillStyle = d % 90 === 0 ? AMBER : 'rgba(243,237,224,0.75)';
    const label = d === 0 ? 'N' : d === 90 ? 'E' : d === 180 ? 'S' : d === 270 ? 'W' : String(d).padStart(3, '0');
    ctx.fillText(label, px, y + 18);
  }
  ctx.restore();
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 5, y - 2);
  ctx.lineTo(x + w / 2 + 5, y - 2);
  ctx.lineTo(x + w / 2, y + 5);
  ctx.closePath();
  ctx.fill();
}

function drawThrottleAndFuel(ctx, x, y, plane) {
  ctx.save();
  ctx.textAlign = 'left';
  bar(ctx, x, y, 220, 13, plane.throttle, '#e8762c', `THROTTLE ${Math.round(plane.throttle * 100)}%`);
  const fuelColor = plane.fuel < 22 ? RED : '#57b6e3';
  bar(ctx, x, y + 30, 220, 13, plane.fuel / 100, fuelColor, `FUEL ${Math.round(plane.fuel)}%`);
  ctx.restore();
}

function bar(ctx, x, y, w, h, ratio, color, label) {
  ctx.fillStyle = 'rgba(243,237,224,0.6)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText(label, x, y - 3);
  ctx.fillStyle = '#101216';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  if (ratio > 0.01) {
    roundRect(ctx, x, y, w * Math.min(1, ratio), h, 4);
    ctx.fill();
  }
}

function drawGearAndFlaps(ctx, x, y, plane, time) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px system-ui, sans-serif';
  // Three green lights when the gear is down and locked.
  for (let i = 0; i < 3; i++) {
    const lit = plane.gearDown;
    ctx.fillStyle = lit ? GREEN : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(x + i * 22, y + 8, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(243,237,224,0.7)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('GEAR', x, y + 30);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(`FLAPS ${['UP', '1/2', 'FULL'][plane.flaps]}`, x, y + 56);
  ctx.fillText(`WIND ${stateWindText}`, x, y + 76);
  void time;
  ctx.restore();
}

let stateWindText = '';
export function setWindText(text) {
  stateWindText = text;
}

function flashWarning(ctx, text, x, y, time) {
  if (Math.floor(time * 2.4) % 2 === 0) return;
  ctx.save();
  ctx.fillStyle = RED;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
  ctx.restore();
}

// --- screens ------------------------------------------------------------

export function drawTitleScreen(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,20,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 330, 120, 660, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34f';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('SKYHAUL', VIEW.width / 2, 218);
  ctx.fillStyle = INK;
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('Ring Runner of Kestrel Valley', VIEW.width / 2, 252);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(243,237,224,0.88)';
  wrapText(ctx, state.run.mission.brief, VIEW.width / 2, 292, 560, 21);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(state.run.mission.name, VIEW.width / 2, 348);
  ctx.fillStyle = 'rgba(243,237,224,0.85)';
  ctx.font = '14px system-ui, sans-serif';
  KEYS_HINT.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 384 + i * 22));
  ctx.fillStyle = GREEN;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to take off', VIEW.width / 2, 516);
  ctx.restore();
}

export function drawPausedScreen(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,20,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = INK;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('P to resume - R to restart the sortie', VIEW.width / 2, VIEW.height / 2 + 28);
  ctx.restore();
}

export function drawDebriefScreen(ctx, state) {
  const { run, plane } = state;
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,20,0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 300, 130, 600, 470);
  ctx.textAlign = 'center';
  const titles = {
    landed: 'CLEAN LANDING',
    belly: 'BELLY LANDING',
    crashed: 'SORTIE OVER',
  };
  ctx.fillStyle = run.finishKind === 'crashed' ? RED : GREEN;
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText(titles[run.finishKind] || 'SORTIE OVER', VIEW.width / 2, 196);
  if (run.finishKind === 'crashed') {
    ctx.fillStyle = INK;
    ctx.font = 'italic 15px Georgia, serif';
    wrapText(ctx, plane.crashReason, VIEW.width / 2, 228, 500, 20);
  }
  const stars = starRating(run);
  ctx.font = '34px system-ui, sans-serif';
  ctx.fillStyle = '#ffd34f';
  ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), VIEW.width / 2, 268);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  const lines = [
    `Rings flown        ${run.ringsFlown} / ${run.mission.rings.length}`,
    `Flight time        ${Math.floor(run.elapsed / 60)}:${String(Math.floor(run.elapsed % 60)).padStart(2, '0')}`,
    `Fuel remaining     ${Math.round(plane.fuel)}%`,
    `Airframe damage    ${Math.round(plane.damage)}%`,
  ];
  if (run.landingPoints) lines.push(`Landing bonus      +${run.landingPoints}`);
  if (run.timeBonus) lines.push(`Time bonus         +${run.timeBonus}`);
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2 - 190, 312 + i * 26));
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 30px ui-monospace, monospace';
  ctx.fillText(`SCORE  ${run.score}`, VIEW.width / 2, 312 + lines.length * 26 + 22);
  ctx.fillStyle = GREEN;
  ctx.font = 'bold 17px system-ui, sans-serif';
  const nextLabel = run.missionIndex < 2 ? 'ENTER - next sortie' : 'ENTER - fly it again';
  ctx.fillText(`${nextLabel}      R - retry this one`, VIEW.width / 2, 556);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(14,18,26,0.88)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,79,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}
