// TumbleWorks — part factories: every thing the player can spawn, and
// the presets (tower, bridge, catapult, vehicle). One job: turn a click
// into a group of particles and sticks that behaves like a real object.

import { FLOOR_Y, GAP_X0, GAP_X1 } from './config.js';

// Break thresholds (fraction of rest length). Wood snaps under real load,
// rope stretches further, welds are strong but brittle, axles hold.
const BREAK = { wood: 0.22, rope: 0.55, weld: 0.14, axle: 0.35, spoke: 0.30, metal: 0.18 };

function newGroup(world) {
  return world.nextGroup++;
}

/**
 * A rigid box made of particles: four corners plus two intermediates on
 * every edge. The intermediates matter — with corners alone, two boxes
 * can slide through each other edge-first without any particle ever
 * touching, and a tower collapses into one flat pile.
 */
function boxParticles(world, cx, cy, w, h, group, kind, r = 6) {
  const hw = w / 2; const hh = h / 2;
  const tl = world.addParticle(cx - hw, cy - hh, r, 1, group, kind);
  const tr = world.addParticle(cx + hw, cy - hh, r, 1, group, kind);
  const br = world.addParticle(cx + hw, cy + hh, r, 1, group, kind);
  const bl = world.addParticle(cx - hw, cy + hh, r, 1, group, kind);
  const corners = [tl, tr, br, bl];
  // Edge intermediates at 1/3 and 2/3 along each edge, in order.
  const edge = [];
  const at = (ax, ay, bx, by, f) => world.addParticle(
    ax + (bx - ax) * f, ay + (by - ay) * f, r, 1, group, kind,
  );
  const px = [cx - hw, cx + hw, cx + hw, cx - hw];
  const py = [cy - hh, cy - hh, cy + hh, cy + hh];
  for (let e = 0; e < 4; e++) {
    const nx = (e + 1) % 4;
    edge.push(at(px[e], py[e], px[nx], py[nx], 1 / 3));
    edge.push(at(px[e], py[e], px[nx], py[nx], 2 / 3));
  }
  // Perimeter sticks: corner — mid — mid — corner, per edge.
  const perim = [
    [tl, edge[0], edge[1], tr],
    [tr, edge[2], edge[3], br],
    [br, edge[4], edge[5], bl],
    [bl, edge[6], edge[7], tl],
  ];
  const brk = kind === 'metal' ? BREAK.metal : BREAK.wood;
  for (const chain of perim) {
    for (let i = 0; i < 3; i++) world.addStick(chain[i], chain[i + 1], brk, group, kind);
  }
  // Diagonals keep the box from shearing into a parallelogram.
  world.addStick(tl, br, brk, group, kind);
  world.addStick(tr, bl, brk, group, kind);
  return { corners, edge };
}

/**
 * A wooden block: a rigid box (see boxParticles). It keeps its shape
 * until a joint snaps — then it shears and the tower comes down.
 */
export function spawnBlock(world, cx, cy, w = 64, h = 64) {
  const g = newGroup(world);
  const { corners } = boxParticles(world, cx, cy, w, h, g, 'wood');
  return { group: g, kind: 'block', corners, w, h, cx, cy };
}

/**
 * A plank: a chain of particles every ~30 px, drawn thick. Short planks
 * are stiff; long ones sag and snap under load.
 */
export function spawnPlank(world, x1, y1, x2, y2) {
  const g = newGroup(world);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(1, Math.round(len / 30));
  const idxs = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    idxs.push(world.addParticle(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, 6, 1, g, 'wood'));
  }
  for (let i = 0; i < n; i++) world.addStick(idxs[i], idxs[i + 1], BREAK.wood, g, 'wood');
  return { group: g, kind: 'plank', ends: [idxs[0], idxs[idxs.length - 1]], mids: idxs.slice(1, -1) };
}

/** A ball: one heavy particle with a big radius. Bounces and rolls. */
export function spawnBall(world, cx, cy, r = 26, heavy = false, group = null) {
  const g = group ?? newGroup(world);
  const idx = world.addParticle(cx, cy, r, heavy ? 0.55 : 1, g, 'ball');
  return { group: g, kind: 'ball', idx, r };
}

/**
 * A wheel: a hub particle plus six rim particles on spokes, with a rim
 * ring of sticks. The rim spins when the motor drives it.
 */
export function spawnWheel(world, cx, cy, r = 24, group = null) {
  const g = group ?? newGroup(world);
  const hub = world.addParticle(cx, cy, 6, 1, g, 'rubber');
  const rim = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    rim.push(world.addParticle(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 6, 1, g, 'rubber'));
  }
  for (let i = 0; i < 6; i++) {
    world.addStick(hub, rim[i], BREAK.spoke, g, 'spoke');
    world.addStick(rim[i], rim[(i + 1) % 6], BREAK.spoke, g, 'spoke');
  }
  return { group: g, kind: 'wheel', hub, rim, r };
}

/**
 * A rope: a chain of small particles. The first end pins to `anchor`
 * (a static point or another particle's index); the last end dangles free
 * or can be tied to a body by the caller.
 */
export function spawnRope(world, x, y, length = 150, links = 8, anchorIdx = null) {
  const g = newGroup(world);
  const step = length / links;
  const idxs = [];
  for (let i = 0; i <= links; i++) {
    const invM = i === 0 && anchorIdx === null ? 0 : 1;
    idxs.push(world.addParticle(x, y + i * step, 4, invM, g, 'rope'));
  }
  for (let i = 0; i < links; i++) world.addStick(idxs[i], idxs[i + 1], BREAK.rope, g, 'rope');
  if (anchorIdx !== null) world.addStick(anchorIdx, idxs[0], BREAK.rope, g, 'rope');
  return { group: g, kind: 'rope', idxs };
}

/**
 * A drivable vehicle: a metal chassis box on two motor wheels, held by
 * axle sticks. Drive with A/D or arrows; Space fires the boost thruster.
 */
export function spawnVehicle(world, cx, cy) {
  const g = newGroup(world);
  const hw = 58; const hh = 18;
  const { corners } = boxParticles(world, cx, cy, hw * 2, hh * 2, g, 'metal');
  const [tl, tr, br, bl] = corners;
  const wheelL = spawnWheel(world, cx - 42, cy + 34, 22, g);
  const wheelR = spawnWheel(world, cx + 42, cy + 34, 22, g);
  // Axles: chassis corners down to each wheel hub, stiff but breakable.
  world.addStick(bl, wheelL.hub, BREAK.axle, g, 'axle');
  world.addStick(br, wheelR.hub, BREAK.axle, g, 'axle');
  world.addStick(tl, wheelL.hub, BREAK.axle, g, 'axle');
  world.addStick(tr, wheelR.hub, BREAK.axle, g, 'axle');
  return {
    group: g, kind: 'vehicle',
    corners,
    wheels: [wheelL, wheelR],
    cx, cy,
  };
}

/** The star target: a golden block on the high ledge, waiting to be knocked off. */
export function spawnStar(world) {
  const star = spawnBlock(world, 135, 470 - 32, 52, 52);
  for (const p of world.particles) {
    if (p.group === star.group) p.kind = 'star';
  }
  return star;
}

// ---- presets ----

/** A wobbly tower of blocks, ready to be toppled. */
export function presetTower(world, baseX = 300, seedY = FLOOR_Y, levels = 5) {
  const made = [];
  for (let i = 0; i < levels; i++) {
    const y = seedY - 32 - i * 68;
    // Levels zigzag by 2 px, brickwork-style: each block's bottom edge
    // particles rest BETWEEN the block below's top edge particles, which
    // locks the stack laterally. Dead-straight stacking (offset 0) puts
    // point on point, and the tower walks itself over sideways. The 4 px
    // gap between levels lets each block land instead of starting out
    // overlapped with its neighbour.
    made.push(spawnBlock(world, baseX + (i % 2 ? 2 : -2), y, 64, 64));
  }
  return made;
}

/** Planks laid across the gap, welded into one chain — they hold until
 *  the load snaps the welds, then the whole bridge goes down together. */
export function presetBridge(world) {
  const made = [];
  const y = FLOOR_Y - 6;
  for (let i = 0; i < 4; i++) {
    const x0 = GAP_X0 - 20 + i * 64;
    made.push(spawnPlank(world, x0, y, x0 + 76, y));
  }
  // Weld each plank to the next where they overlap, so the chain acts as
  // one bridge instead of four loose boards sliding into the pit.
  for (let i = 0; i < 3; i++) {
    world.addStick(made[i].ends[1], made[i + 1].ends[0], BREAK.weld, made[i].group, 'weld');
  }
  // Pin the chain's two outer ends to the gap's edges: a real bridge is
  // anchored, and without the pins the sagging chain walks itself inward
  // and drops into the pit under its own weight.
  world.particles[made[0].ends[0]].invM = 0;
  world.particles[made[3].ends[1]].invM = 0;
  return made;
}

/** A catapult: a lever plank on a fulcrum block, with a ball loaded. */
export function presetCatapult(world, baseX = 900) {
  const made = [];
  const fulcrum = spawnBlock(world, baseX, FLOOR_Y - 32, 56, 56);
  made.push(fulcrum);
  const lever = spawnPlank(world, baseX - 110, FLOOR_Y - 120, baseX + 110, FLOOR_Y - 60);
  made.push(lever);
  const ball = spawnBall(world, baseX + 92, FLOOR_Y - 110, 22);
  made.push(ball);
  return made;
}

/** A wrecking ball on a long rope from a high anchor, for smashing towers. */
export function presetWrecker(world, anchorX = 640, anchorY = 90) {
  const rope = spawnRope(world, anchorX, anchorY, 300, 10, null);
  const last = rope.idxs[rope.idxs.length - 1];
  const lp = world.particles[last];
  // The ball joins the rope's group, so the two never collide with each
  // other: a stick shorter than the two radii would otherwise fight the
  // collision solver and pump energy into the rope (it climbs the sky).
  const ball = spawnBall(world, lp.x, lp.y + 30, 30, true, rope.group);
  world.addStick(last, ball.idx, BREAK.rope, rope.group, 'rope');
  return [rope, ball];
}
