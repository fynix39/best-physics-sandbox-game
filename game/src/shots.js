// TumbleWorks — deterministic screenshot scenes behind ?shot=cover|build|
// collapse|result. Each one plays the real physics forward from a fresh
// yard for a fixed number of steps, so the frame is what a short game
// really looks like and the same seed always gives the same frame.

import { STEP, FLOOR_Y, GAP_X1 } from './config.js';
import { Sandbox } from './tools.js';
import {
  spawnBall, spawnVehicle, presetTower, presetBridge, presetWrecker,
} from './materials.js';

const keysNone = new Set();

function runSteps(sandbox, steps, keys = keysNone) {
  for (let i = 0; i < steps; i++) sandbox.step(keys);
}

/** Give a shape an initial velocity by offsetting previous positions. */
function kickShape(sandbox, shape, vx, vy) {
  const idxs = new Set();
  const collect = (list) => { for (const i of list) idxs.add(i); };
  if (shape.corners) collect(shape.corners);
  if (shape.ends) collect(shape.ends);
  if (shape.idxs) collect(shape.idxs);
  if (shape.idx !== undefined) idxs.add(shape.idx);
  if (shape.wheels) for (const w of shape.wheels) { idxs.add(w.hub); for (const r of w.rim) idxs.add(r); }
  for (const i of idxs) {
    const p = sandbox.world.particles[i];
    if (p) { p.px -= vx * STEP; p.py -= vy * STEP; }
  }
}

/**
 * Stage one screenshot scene. Returns { sandbox, time } where `time` is
 * the animation clock to render with (deterministic).
 * Scenes: cover (tower mid-collapse, wrecker swinging, vehicle off the
 * ramp), build (half-built bridge + tower, plank ghost), collapse
 * (bridge snapping under a vehicle), result (star down, vehicle across).
 */
export function stageShot(name, seed) {
  void seed;
  if (name === 'cover') {
    const sb = new Sandbox();
    sb.shapes.push(...presetTower(sb.world, 300));
    // The wrecker hangs close enough to reach the tower, swung hard at it.
    const wrecker = presetWrecker(sb.world, 500, 90);
    sb.shapes.push(...wrecker);
    // A heavy ball dropped on the tower top, thrown down for good measure.
    const hammer = spawnBall(sb.world, 300, 100, 30, true);
    sb.shapes.push(hammer);
    kickShape(sb, hammer, 0, 300);
    kickShape(sb, wrecker[1], -450, 0);
    // The vehicle, dropped onto the launch ramp.
    const vehicle = spawnVehicle(sb.world, 1080, FLOOR_Y - 220);
    sb.shapes.push(vehicle);
    sb.vehicle = vehicle;
    runSteps(sb, 75);
    sb.setMessage('Build it. Break it. Drive it.', 99);
    return { sandbox: sb, time: 2.4 };
  }
  if (name === 'build') {
    const sb = new Sandbox();
    sb.shapes.push(...presetTower(sb.world, 300));
    // Half a bridge across the gap, one plank short.
    const bridge = presetBridge(sb.world);
    sb.shapes.push(...bridge);
    // A half-built tower of three blocks on the left.
    sb.shapes.push(...presetTower(sb.world, 420, FLOOR_Y, 3));
    sb.shapes.push(spawnBall(sb.world, 180, FLOOR_Y - 26, 26));
    sb.setTool('plank');
    sb.plankStart = { x: 520, y: FLOOR_Y - 40 };
    sb.mouse = { x: 640, y: FLOOR_Y - 40, down: true };
    runSteps(sb, 8);
    sb.setMessage('Drag a plank across the gap — then drive over it.', 99);
    return { sandbox: sb, time: 1.1 };
  }
  if (name === 'collapse') {
    const sb = new Sandbox();
    const bridge = presetBridge(sb.world);
    sb.shapes.push(...bridge);
    const vehicle = spawnVehicle(sb.world, 680, FLOOR_Y - 90);
    sb.shapes.push(vehicle);
    sb.vehicle = vehicle;
    const hammer = spawnBall(sb.world, 680, 240, 30, true);
    sb.shapes.push(hammer);
    runSteps(sb, 80);
    sb.setMessage('Too much weight — the bridge gave way!', 99);
    return { sandbox: sb, time: 3.8 };
  }
  if (name === 'result') {
    const sb = new Sandbox();
    // The star, already knocked off its ledge and resting on the floor.
    for (const i of sb.star.corners) {
      const p = sb.world.particles[i];
      p.x += 130; p.y = FLOOR_Y - 32 + (p.y - (470 - 32));
      p.px = p.x; p.py = p.y;
    }
    const vehicle = spawnVehicle(sb.world, 920, FLOOR_Y - 90);
    sb.shapes.push(vehicle);
    sb.vehicle = vehicle;
    sb.vehicleWasLeft = true; // staged: it drove here across the bridge
    runSteps(sb, 45);
    sb.checkChallenges();
    sb.setMessage('★ knocked off! Bridge crossed! Yard champion.', 99);
    return { sandbox: sb, time: 4.6 };
  }
  // Unknown scene: the cover.
  return stageShot('cover', seed);
}

export { GAP_X1 };
