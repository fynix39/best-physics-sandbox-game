// TumbleWorks — the sandbox: tools, mouse and keyboard, undo, presets
// and the three build challenges. One job: turn player input into world
// changes and keep the game state honest.

import { STEP, FLOOR_Y, GAP_X0, GAP_X1, GRAVITY, clamp } from './config.js';
import {
  spawnBlock, spawnPlank, spawnBall, spawnWheel, spawnRope, spawnVehicle,
  spawnStar, presetTower, presetBridge, presetCatapult, presetWrecker,
} from './materials.js';
import { World } from './physics.js';

export const TOOLS = [
  { id: 'grab', label: 'Grab', key: '1', hint: 'drag parts' },
  { id: 'block', label: 'Block', key: '2', hint: 'click to place' },
  { id: 'plank', label: 'Plank', key: '3', hint: 'drag to size' },
  { id: 'ball', label: 'Ball', key: '4', hint: 'click to drop' },
  { id: 'wheel', label: 'Wheel', key: '5', hint: 'click to place' },
  { id: 'rope', label: 'Rope', key: '6', hint: 'click to hang' },
  { id: 'vehicle', label: 'Vehicle', key: '7', hint: 'click to spawn' },
  { id: 'weld', label: 'Weld', key: '8', hint: 'click two parts' },
  { id: 'delete', label: 'Delete', key: '9', hint: 'click a part' },
];

export class Sandbox {
  constructor() {
    this.world = new World();
    this.shapes = [];
    this.tool = 'grab';
    this.undoStack = [];
    this.paused = false;
    this.gravityScale = 1;
    this.vehicle = null;
    this.star = null;
    this.vehicleWasLeft = false;
    this.mouse = { x: 0, y: 0, down: false };
    this.grabIdx = -1;
    this.plankStart = null;
    this.weldFirst = -1;
    this.challenges = [
      { id: 'star', label: 'Knock the ★ off its ledge', done: false },
      { id: 'bridge', label: 'Bridge the gap & drive across', done: false },
      { id: 'tower', label: 'Stack a tower 5 blocks high', done: false },
    ];
    this.message = '';
    this.messageT = 0;
    this.spawnStarTarget();
  }

  spawnStarTarget() {
    this.star = spawnStar(this.world);
    this.shapes.push(this.star);
  }

  pushUndo() {
    this.undoStack.push(this.world.snapshot());
    if (this.undoStack.length > 30) this.undoStack.shift();
  }

  undo() {
    const snap = this.undoStack.pop();
    if (!snap) return false;
    this.world.restore(snap);
    this.rebuildShapes();
    return true;
  }

  /** Rebuild the shape registry after an undo (groups keep their ids). */
  rebuildShapes() {
    this.shapes = this.shapes.filter((s) => {
      return this.world.particles.some((p) => p.group === s.group);
    });
    this.vehicle = this.shapes.find((s) => s.kind === 'vehicle') || null;
    this.star = this.shapes.find((s) => s.group === (this.star && this.star.group)) || null;
  }

  clearAll() {
    this.pushUndo();
    this.world.clearDynamic();
    this.shapes = [];
    this.vehicle = null;
    this.spawnStarTarget();
    this.setMessage('Cleared — fresh yard, star target back on its ledge.');
  }

  setTool(id) {
    this.tool = id;
    this.plankStart = null;
    this.weldFirst = -1;
    this.grabIdx = -1;
  }

  setMessage(text, seconds = 3) {
    this.message = text;
    this.messageT = seconds;
  }

  nearestParticle(x, y, maxDist = 40) {
    let best = -1;
    let bestD = maxDist;
    this.world.particles.forEach((p, i) => {
      if (p.invM === 0) return;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }

  shapeOfGroup(group) {
    return this.shapes.find((s) => s.group === group);
  }

  pointerDown(x, y) {
    this.mouse.x = x; this.mouse.y = y; this.mouse.down = true;
    if (this.tool === 'grab') {
      this.grabIdx = this.nearestParticle(x, y, 46);
    } else if (this.tool === 'plank') {
      this.plankStart = { x, y };
    } else if (this.tool === 'weld') {
      const idx = this.nearestParticle(x, y, 46);
      if (idx >= 0) {
        if (this.weldFirst < 0) {
          this.weldFirst = idx;
          this.setMessage('Weld: first part picked — click a second part.', 2);
        } else if (idx !== this.weldFirst) {
          this.pushUndo();
          const a = this.world.particles[this.weldFirst];
          this.world.addStick(this.weldFirst, idx, 0.14, a.group, 'weld');
          this.weldFirst = -1;
          this.setMessage('Welded! The joint snaps if it is overloaded.');
        }
      }
    } else if (this.tool === 'delete') {
      const idx = this.nearestParticle(x, y, 46);
      if (idx >= 0) {
        const g = this.world.particles[idx].group;
        const shape = this.shapeOfGroup(g);
        if (shape && shape.kind === 'star') { this.setMessage('The ★ target cannot be deleted — knock it off instead!'); return; }
        this.pushUndo();
        this.world.deleteGroup(g);
        this.shapes = this.shapes.filter((s) => s.group !== g);
        if (this.vehicle && this.vehicle.group === g) this.vehicle = null;
        this.setMessage('Part removed.');
      }
    } else {
      this.spawnAtTool(x, y);
    }
  }

  pointerMove(x, y) {
    this.mouse.x = x; this.mouse.y = y;
  }

  pointerUp(x, y) {
    this.mouse.down = false;
    if (this.tool === 'plank' && this.plankStart) {
      const len = Math.hypot(x - this.plankStart.x, y - this.plankStart.y);
      if (len > 30) {
        this.pushUndo();
        const p = spawnPlank(this.world, this.plankStart.x, this.plankStart.y, x, y);
        this.shapes.push(p);
      }
      this.plankStart = null;
    }
    this.grabIdx = -1;
  }

  spawnAtTool(x, y) {
    this.pushUndo();
    let shape = null;
    if (this.tool === 'block') shape = spawnBlock(this.world, x, y);
    else if (this.tool === 'ball') shape = spawnBall(this.world, x, y);
    else if (this.tool === 'wheel') shape = spawnWheel(this.world, x, y);
    else if (this.tool === 'rope') shape = spawnRope(this.world, x, y);
    else if (this.tool === 'vehicle') {
      if (this.vehicle) {
        this.setMessage('One vehicle at a time — delete the old one first.');
        this.undoStack.pop();
        return null;
      }
      shape = spawnVehicle(this.world, x, y - 20);
      this.vehicle = shape;
      this.setMessage('Vehicle ready! A / D to drive, Space to boost.');
    }
    if (shape) this.shapes.push(shape);
    return shape;
  }

  runPreset(name) {
    this.pushUndo();
    let made = [];
    if (name === 'tower') made = presetTower(this.world);
    else if (name === 'bridge') made = presetBridge(this.world);
    else if (name === 'catapult') made = presetCatapult(this.world);
    else if (name === 'wrecker') made = presetWrecker(this.world);
    else if (name === 'vehicle') {
      if (!this.vehicle) {
        const v = spawnVehicle(this.world, 300, FLOOR_Y - 90);
        this.vehicle = v;
        made = [v];
      } else {
        this.setMessage('A vehicle is already in the yard.');
        this.undoStack.pop();
        return;
      }
    }
    this.shapes.push(...made);
    this.setMessage(`Preset built: ${name}.`);
  }

  /** Motors + boost for the vehicle, from the current key state. */
  motorsFor(keys) {
    const motors = [];
    if (!this.vehicle) return motors;
    const left = keys.has('a') || keys.has('arrowleft');
    const right = keys.has('d') || keys.has('arrowright');
    if (!left && !right) return motors;
    const dir = right ? 1 : -1;
    for (const w of this.vehicle.wheels) {
      // Screen y points down, so a negative spin rolls the wheel right.
      motors.push({ hub: w.hub, rim: w.rim, angle: -dir * 0.055 });
    }
    return motors;
  }

  applyBoost(keys) {
    if (!this.vehicle || !keys.has(' ')) return;
    for (const ci of this.vehicle.corners) {
      const p = this.world.particles[ci];
      if (p) p.py += 5.5; // upward velocity kick on the chassis
    }
  }

  step(keys) {
    if (this.paused) return;
    this.world.gravity = GRAVITY * this.gravityScale;
    // Mouse grab: drag the held particle toward the pointer.
    if (this.grabIdx >= 0 && this.mouse.down) {
      const p = this.world.particles[this.grabIdx];
      if (p) {
        const dx = (this.mouse.x - p.x) * 0.3;
        const dy = (this.mouse.y - p.y) * 0.3;
        p.x += dx; p.px += dx;
        p.y += dy; p.py += dy;
      }
    }
    this.applyBoost(keys);
    this.world.step(STEP, this.motorsFor(keys));
    if (this.messageT > 0) this.messageT -= STEP;
    this.checkChallenges();
  }

  checkChallenges() {
    const starC = this.challenges[0];
    if (!starC.done && this.star) {
      const pts = this.star.corners.map((i) => this.world.particles[i]).filter(Boolean);
      const moved = pts.some((p) => p.y > 520 || Math.abs(p.x - 135) > 120);
      if (moved) this.completeChallenge(starC, '★ knocked off! The star is down.');
    }
    const bridgeC = this.challenges[1];
    if (!bridgeC.done && this.vehicle) {
      const pts = this.vehicle.corners.map((i) => this.world.particles[i]).filter(Boolean);
      // The crossing only counts if the vehicle started on the left side
      // of the gap — spawning one past it does not count.
      if (pts.some((p) => p.x < GAP_X0 - 20)) this.vehicleWasLeft = true;
      if (this.vehicleWasLeft && pts.some((p) => p.x > GAP_X1 + 30 && p.y < FLOOR_Y - 10)) {
        this.completeChallenge(bridgeC, 'Bridge crossed! The vehicle made it over the gap.');
      }
    }
    const towerC = this.challenges[2];
    if (!towerC.done) {
      const high = this.world.particles.some((p) => p.kind === 'wood' && p.y < FLOOR_Y - 300);
      if (high) this.completeChallenge(towerC, 'Tower standing 5 blocks high!');
    }
  }

  completeChallenge(c, text) {
    c.done = true;
    this.setMessage(text, 4);
  }

  /** Ghost preview for the active tool at the pointer. */
  ghostAt() {
    const { x, y } = this.mouse;
    if (this.tool === 'block') return { kind: 'block', x, y };
    if (this.tool === 'ball') return { kind: 'ball', x, y, r: 26 };
    if (this.tool === 'wheel') return { kind: 'wheel', x, y, r: 24 };
    if (this.tool === 'vehicle') return { kind: 'vehicle', x, y, r: 58 };
    if (this.tool === 'rope') return { kind: 'rope', x, y };
    if (this.tool === 'plank' && this.plankStart) {
      return { kind: 'plank', x1: this.plankStart.x, y1: this.plankStart.y, x2: x, y2: y };
    }
    return null;
  }

  get partCount() {
    return this.shapes.length;
  }

  get brokenCount() {
    return this.world.sticks.filter((s) => s.broken).length;
  }
}

export { FLOOR_Y, GAP_X0, GAP_X1, clamp };
