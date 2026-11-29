// TumbleWorks — all the pixels: sky, ground, materials with texture and
// weight, strain glow on stressed joints, dust, and placement ghosts.
// One job: make the simulation look built, heavy and alive.

import { CANVAS_W, CANVAS_H, FLOOR_Y, GAP_X0, GAP_X1, mulberry32 } from './config.js';

// ---- dust ----

export function createDust() {
  return [];
}

export function burstDust(dust, x, y, n, color, speed = 120) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    dust.push({
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
      life: 0.5 + Math.random() * 0.5, max: 1,
      size: 2 + Math.random() * 4, color,
    });
  }
  if (dust.length > 400) dust.splice(0, dust.length - 400);
}

export function stepDust(dust, dt) {
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    d.life -= dt;
    if (d.life <= 0) { dust.splice(i, 1); continue; }
    d.vy += 500 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
  }
}

// ---- background ----

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#7ec8f2');
  sky.addColorStop(0.55, '#bfe6f7');
  sky.addColorStop(1, '#eef7e0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Sun with a soft halo.
  const sun = ctx.createRadialGradient(1080, 96, 8, 1080, 96, 90);
  sun.addColorStop(0, 'rgba(255, 244, 180, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 226, 110, 0.55)');
  sun.addColorStop(1, 'rgba(255, 226, 110, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(980, 0, 200, 200);
  ctx.fillStyle = '#ffdf5e';
  ctx.beginPath(); ctx.arc(1080, 96, 34, 0, Math.PI * 2); ctx.fill();
  // Drifting clouds, deterministic in time.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const clouds = [[180, 90, 1], [520, 150, 0.7], [860, 70, 0.85], [1140, 190, 0.6]];
  for (const [bx, by, s] of clouds) {
    const x = ((bx + time * 12 * s) % (CANVAS_W + 260)) - 130;
    ctx.beginPath();
    ctx.ellipse(x, by, 64 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 40 * s, by + 6 * s, 44 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 44 * s, by + 8 * s, 38 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#9ecf8e';
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y);
  ctx.quadraticCurveTo(220, 520, 480, FLOOR_Y);
  ctx.quadraticCurveTo(760, 560, 1040, FLOOR_Y);
  ctx.quadraticCurveTo(1180, 590, CANVAS_W, FLOOR_Y);
  ctx.closePath(); ctx.fill();
}

function drawGround(ctx) {
  // Dirt below the floor line, grass on top; the gap is a real pit.
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(0, FLOOR_Y, GAP_X0 + 40, CANVAS_H - FLOOR_Y);
  ctx.fillRect(GAP_X1 - 40, FLOOR_Y, CANVAS_W - GAP_X1 + 40, CANVAS_H - FLOOR_Y);
  // Pit interior: dark earth walls so the hole reads as a hole, not sky.
  ctx.fillStyle = '#5d3c14';
  ctx.fillRect(GAP_X0, FLOOR_Y, GAP_X1 - GAP_X0, CANVAS_H - FLOOR_Y);
  ctx.fillStyle = '#6e4525';
  ctx.fillRect(GAP_X0 + 40, FLOOR_Y + 26, GAP_X1 - GAP_X0 - 80, CANVAS_H - FLOOR_Y - 26);
  // Pit floor.
  ctx.fillStyle = '#7c4f2c';
  ctx.fillRect(GAP_X0, 700, GAP_X1 - GAP_X0, CANVAS_H - 700);
  // Grass strips.
  ctx.fillStyle = '#5da244';
  ctx.fillRect(0, FLOOR_Y - 6, GAP_X0 + 40, 12);
  ctx.fillRect(GAP_X1 - 40, FLOOR_Y - 6, CANVAS_W - GAP_X1 + 40, 12);
  ctx.fillStyle = '#4c8a38';
  for (let x = 8; x < CANVAS_W; x += 26) {
    if (x > GAP_X0 - 10 && x < GAP_X1 + 10) continue;
    ctx.fillRect(x, FLOOR_Y - 12, 3, 8);
  }
  // Ramp and ledge, drawn as solid timber.
  ctx.fillStyle = '#a4713f';
  ctx.beginPath();
  ctx.moveTo(1020, FLOOR_Y); ctx.lineTo(1160, FLOOR_Y - 92);
  ctx.lineTo(1240, FLOOR_Y - 92); ctx.lineTo(1240, FLOOR_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c98f4e';
  ctx.beginPath();
  ctx.moveTo(1020, FLOOR_Y); ctx.lineTo(1160, FLOOR_Y - 92);
  ctx.lineTo(1160, FLOOR_Y - 84); ctx.lineTo(1028, FLOOR_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a4713f';
  ctx.fillRect(60, 470, 150, 178);
  ctx.fillStyle = '#5da244';
  ctx.fillRect(60, 464, 150, 10);
  // Gap warning chevrons on the pit floor, below the action.
  ctx.fillStyle = '#f2c230';
  ctx.font = 'bold 15px Lexend, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚠ GAP — BUILD A BRIDGE', (GAP_X0 + GAP_X1) / 2, 714);
}

// ---- materials ----

function woodFill(ctx, x, y, w, h, seed) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#d9a55f');
  g.addColorStop(0.5, '#c98f4e');
  g.addColorStop(1, '#b57a3a');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  // Grain lines, seeded so a block always looks the same.
  const rnd = mulberry32(seed);
  ctx.strokeStyle = 'rgba(120, 72, 25, 0.45)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const gy = y + 8 + rnd() * (h - 16);
    ctx.beginPath();
    ctx.moveTo(x + 4, gy);
    ctx.bezierCurveTo(x + w * 0.3, gy + (rnd() - 0.5) * 8, x + w * 0.7, gy + (rnd() - 0.5) * 8, x + w - 4, gy);
    ctx.stroke();
  }
}

function drawBlock(ctx, world, shape) {
  const pts = shape.corners.map((i) => world.particles[i]);
  if (pts.some((p) => !p)) return;
  const isStar = pts[0].kind === 'star';
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs); const maxX = Math.max(...xs);
  const minY = Math.min(...ys); const maxY = Math.max(...ys);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (isStar) {
    const g = ctx.createLinearGradient(minX, minY, maxX, maxY);
    g.addColorStop(0, '#ffe066');
    g.addColorStop(1, '#f5b301');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#b97f00';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Star emblem.
    const cx = (minX + maxX) / 2; const cy = (minY + maxY) / 2;
    ctx.fillStyle = '#fff3b0';
    ctx.font = 'bold 30px Lexend, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', cx, cy + 1);
  } else if (pts[0].kind === 'metal') {
    const g = ctx.createLinearGradient(minX, minY, maxX, maxY);
    g.addColorStop(0, '#7f9db3');
    g.addColorStop(0.5, '#5b7d94');
    g.addColorStop(1, '#46647a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#2f4a5c';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Rivets.
    ctx.fillStyle = '#cfe3ef';
    for (const p of pts) { ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill(); }
  } else {
    ctx.save();
    ctx.clip();
    woodFill(ctx, minX, minY, maxX - minX, maxY - minY, shape.group * 7919 + 13);
    ctx.restore();
    ctx.strokeStyle = '#8a5a22';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#5d3c14';
    for (const p of pts) { ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

function drawPlank(ctx, world, shape) {
  const a = world.particles[shape.ends[0]];
  const b = world.particles[shape.ends[1]];
  if (!a || !b) return;
  const dx = b.x - a.x; const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len; const ny = dx / len;
  const half = 8;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x + nx * half, a.y + ny * half);
  ctx.lineTo(b.x + nx * half, b.y + ny * half);
  ctx.lineTo(b.x - nx * half, b.y - ny * half);
  ctx.lineTo(a.x - nx * half, a.y - ny * half);
  ctx.closePath();
  ctx.clip();
  const minX = Math.min(a.x, b.x) - 10; const minY = Math.min(a.y, b.y) - 10;
  const w = Math.abs(dx) + 20; const h = Math.abs(dy) + 20;
  woodFill(ctx, minX, minY, w, h, shape.group * 104729 + 7);
  ctx.restore();
  ctx.strokeStyle = '#8a5a22';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * half, a.y + ny * half);
  ctx.lineTo(b.x + nx * half, b.y + ny * half);
  ctx.lineTo(b.x - nx * half, b.y - ny * half);
  ctx.lineTo(a.x - nx * half, a.y - ny * half);
  ctx.closePath();
  ctx.stroke();
  // Bolt heads at the ends.
  ctx.fillStyle = '#5d3c14';
  ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
}

function drawBall(ctx, world, shape) {
  const p = world.particles[shape.idx];
  if (!p) return;
  const g = ctx.createRadialGradient(p.x - shape.r * 0.35, p.y - shape.r * 0.35, shape.r * 0.1, p.x, p.y, shape.r);
  if (p.kind === 'ball') {
    g.addColorStop(0, '#ff8a7a');
    g.addColorStop(0.6, '#e2483d');
    g.addColorStop(1, '#a92c22');
  } else {
    g.addColorStop(0, '#9fb6c6');
    g.addColorStop(1, '#5b7d94');
  }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, shape.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.arc(p.x - shape.r * 0.35, p.y - shape.r * 0.4, shape.r * 0.22, 0, Math.PI * 2); ctx.fill();
}

function drawWheel(ctx, world, shape) {
  const hub = world.particles[shape.hub];
  if (!hub) return;
  // Tire.
  ctx.fillStyle = '#2b2b30';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, shape.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3d3d44';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, shape.r - 5, 0, Math.PI * 2); ctx.fill();
  // Tread marks.
  ctx.strokeStyle = '#1c1c20';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + hub.x * 0.001;
    ctx.beginPath();
    ctx.moveTo(hub.x + Math.cos(a) * (shape.r - 2), hub.y + Math.sin(a) * (shape.r - 2));
    ctx.lineTo(hub.x + Math.cos(a) * (shape.r - 8), hub.y + Math.sin(a) * (shape.r - 8));
    ctx.stroke();
  }
  // Spokes to the rim particles.
  ctx.strokeStyle = '#c8ccd2';
  ctx.lineWidth = 3;
  for (const ri of shape.rim) {
    const p = world.particles[ri];
    if (!p) continue;
    ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(p.x, p.y); ctx.stroke();
  }
  ctx.fillStyle = '#8a8f96';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, 3, 0, Math.PI * 2); ctx.fill();
}

function drawRope(ctx, world, shape) {
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  let started = false;
  for (const i of shape.idxs) {
    const p = world.particles[i];
    if (!p) continue;
    if (!started) { ctx.moveTo(p.x, p.y); started = true; }
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  // Knots.
  ctx.fillStyle = '#5d3c14';
  for (const i of shape.idxs) {
    const p = world.particles[i];
    if (!p) continue;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
  }
}

/** Sticks that are not part of a drawn shape (welds, axles, rope links). */
function drawLooseSticks(ctx, world, drawnGroups) {
  for (const s of world.sticks) {
    if (s.broken) continue;
    if (drawnGroups.has(s.group) && (s.kind === 'wood' || s.kind === 'spoke' || s.kind === 'metal')) continue;
    const a = world.particles[s.a];
    const b = world.particles[s.b];
    if (!a || !b) continue;
    const strain = s.strain(world.particles);
    const stressed = s.breakAt > 0 && strain > s.breakAt * 0.55;
    if (s.kind === 'rope') continue; // ropes draw as chains
    ctx.lineCap = 'round';
    if (s.kind === 'axle') {
      ctx.strokeStyle = stressed ? '#ff5a3c' : '#3a3f46';
      ctx.lineWidth = stressed ? 7 : 5;
    } else if (s.kind === 'weld') {
      ctx.strokeStyle = stressed ? '#ff5a3c' : '#ffd23e';
      ctx.lineWidth = stressed ? 6 : 4;
    } else {
      ctx.strokeStyle = stressed ? '#ff5a3c' : '#8a5a22';
      ctx.lineWidth = 4;
    }
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

function drawGhost(ctx, ghost) {
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.setLineDash([8, 5]);
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 4;
  if (ghost.kind === 'block' || ghost.kind === 'star') {
    ctx.strokeRect(ghost.x - 32, ghost.y - 32, 64, 64);
  } else if (ghost.kind === 'plank') {
    ctx.beginPath();
    ctx.moveTo(ghost.x1, ghost.y1); ctx.lineTo(ghost.x2, ghost.y2);
    ctx.stroke();
  } else if (ghost.kind === 'ball' || ghost.kind === 'wheel' || ghost.kind === 'vehicle') {
    ctx.beginPath(); ctx.arc(ghost.x, ghost.y, ghost.r || 26, 0, Math.PI * 2); ctx.stroke();
  } else if (ghost.kind === 'rope') {
    ctx.beginPath(); ctx.moveTo(ghost.x, ghost.y); ctx.lineTo(ghost.x, ghost.y + 150); ctx.stroke();
  }
  ctx.restore();
}

function drawGrab(ctx, grab) {
  if (!grab) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(grab.x, grab.y); ctx.lineTo(grab.px, grab.py); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(grab.px, grab.py, 5, 0, Math.PI * 2); ctx.fill();
}

/** The whole frame. `view` carries world, shapes, dust, grab, ghost, time. */
export function drawGame(ctx, view) {
  const { world, shapes, dust, grab, ghost, time } = view;
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  drawSky(ctx, time);
  drawGround(ctx);
  const drawnGroups = new Set();
  // Ropes first (under everything), then blocks/planks/balls/wheels.
  for (const s of shapes) {
    if (s.kind === 'rope') drawRope(ctx, world, s);
  }
  for (const s of shapes) {
    if (s.kind === 'block' || s.kind === 'vehicle') { drawBlock(ctx, world, s); drawnGroups.add(s.group); }
    else if (s.kind === 'plank') { drawPlank(ctx, world, s); drawnGroups.add(s.group); }
    else if (s.kind === 'ball') { drawBall(ctx, world, s); drawnGroups.add(s.group); }
    else if (s.kind === 'wheel') { drawWheel(ctx, world, s); drawnGroups.add(s.group); }
  }
  // Wheels that belong to a vehicle draw on top of its chassis.
  for (const s of shapes) {
    if (s.kind === 'vehicle') {
      for (const w of s.wheels) drawWheel(ctx, world, w);
    }
  }
  drawLooseSticks(ctx, world, drawnGroups);
  // Dust.
  for (const d of dust) {
    ctx.globalAlpha = Math.max(0, d.life / d.max);
    ctx.fillStyle = d.color;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawGrab(ctx, grab);
  drawGhost(ctx, ghost);
}
