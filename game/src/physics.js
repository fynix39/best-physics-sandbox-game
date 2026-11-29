// TumbleWorks — the physics core: verlet particles, distance sticks,
// static segment colliders, breakable joints, and a motor for wheels.
// One job: make things fall, collide, bend and snap apart, fairly.

import { FLOOR_Y, GAP_X0, GAP_X1, GRAVITY } from './config.js';
// A particle is a point mass with a radius. `px, py` is the previous
// position, so velocity is implicit (verlet integration).
export class Particle {
  constructor(x, y, r, invMass, group, kind) {
    this.x = x; this.y = y;
    this.px = x; this.py = y;
    this.r = r;
    this.invM = invMass; // 0 = pinned in place
    this.group = group;
    this.kind = kind; // 'wood' | 'metal' | 'rubber' | 'rope' | 'ball'
    this.hit = 0; // last impact speed, for sound + dust
  }
}

// A stick holds two particles at a rest distance. When the stretch past
// `breakAt` (fraction of rest length) it snaps and reports an event.
export class Stick {
  constructor(a, b, rest, breakAt, group, kind) {
    this.a = a; this.b = b;
    this.rest = rest;
    this.breakAt = breakAt; // 0 = unbreakable
    this.group = group;
    this.kind = kind; // 'wood' | 'rope' | 'weld' | 'axle' | 'spoke'
    this.broken = false;
    this.overload = 0; // consecutive substeps past the break threshold
    this.born = 0; // world time when the joint was created
  }
  strain(particles) {
    const pa = particles[this.a];
    const pb = particles[this.b];
    const d = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    return Math.abs(d - this.rest) / this.rest;
  }
}

export class World {
  constructor() {
    this.particles = [];
    this.sticks = [];
    this.segments = []; // static colliders {x1,y1,x2,y2,friction}
    this.gravity = GRAVITY;
    this.time = 0;
    this.events = []; // {type:'break'|'impact', x, y, speed, group}
    this.nextGroup = 1;
    this.buildStatics();
  }

  buildStatics() {
    const F = FLOOR_Y;
    // Floor with a gap in the middle (the bridge challenge) and side walls.
    this.segments.push({ x1: -40, y1: F, x2: GAP_X0, y2: F, friction: 0.25 });
    this.segments.push({ x1: GAP_X1, y1: F, x2: 1320, y2: F, friction: 0.25 });
    this.segments.push({ x1: -40, y1: -40, x2: -40, y2: F, friction: 0.1 });
    this.segments.push({ x1: 1320, y1: -40, x2: 1320, y2: F, friction: 0.1 });
    // The pit floor, low down, so dropped things can be fished out.
    this.segments.push({ x1: GAP_X0, y1: 700, x2: GAP_X1, y2: 700, friction: 0.25 });
    // A launch ramp on the right.
    this.segments.push({ x1: 1020, y1: F, x2: 1160, y2: F - 92, friction: 0.05 });
    this.segments.push({ x1: 1160, y1: F - 92, x2: 1240, y2: F - 92, friction: 0.05 });
    // A high ledge on the left for the star target pedestal.
    this.segments.push({ x1: 60, y1: 470, x2: 210, y2: 470, friction: 0.3 });
  }

  addParticle(x, y, r, invMass, group, kind) {
    const p = new Particle(x, y, r, invMass, group, kind);
    this.particles.push(p);
    return this.particles.length - 1;
  }

  addStick(a, b, breakAt, group, kind) {
    const pa = this.particles[a];
    const pb = this.particles[b];
    const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    const s = new Stick(a, b, rest, breakAt, group, kind);
    s.born = this.time;
    this.sticks.push(s);
    return this.sticks.length - 1;
  }

  /** Remove every particle/stick of a group, keeping indices valid. */
  deleteGroup(group) {
    const keep = [];
    const map = new Map();
    this.particles.forEach((p, i) => {
      if (p.group !== group) { map.set(i, keep.length); keep.push(p); }
    });
    this.particles = keep;
    this.sticks = this.sticks.filter((s) => {
      if (s.a === undefined) return false;
      const na = map.get(s.a);
      const nb = map.get(s.b);
      if (na === undefined || nb === undefined) return false;
      s.a = na; s.b = nb;
      return true;
    });
  }

  clearDynamic() {
    this.particles = [];
    this.sticks = [];
    this.events = [];
    this.nextGroup = 1;
  }

  /** Snapshot for undo: plain data, no live references. */
  snapshot() {
    return JSON.stringify({
      particles: this.particles.map((p) => [p.x, p.y, p.px, p.py, p.r, p.invM, p.group, p.kind]),
      sticks: this.sticks.map((s) => [s.a, s.b, s.rest, s.breakAt, s.group, s.kind, s.broken ? 1 : 0]),
      nextGroup: this.nextGroup,
    });
  }

  restore(json) {
    const d = JSON.parse(json);
    this.particles = d.particles.map((a) => {
      const p = new Particle(a[0], a[1], a[4], a[5], a[6], a[7]);
      p.px = a[2]; p.py = a[3];
      return p;
    });
    this.sticks = d.sticks.map((a) => {
      const s = new Stick(a[0], a[1], a[2], a[3], a[4], a[5]);
      s.broken = !!a[6];
      return s;
    });
    this.nextGroup = d.nextGroup;
    this.events = [];
  }

  /** Spin a wheel's rim around its hub: the motor that drives vehicles. */
  driveWheel(hubIdx, rimIdxs, angle) {
    const hub = this.particles[hubIdx];
    if (!hub) return;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const ri of rimIdxs) {
      const p = this.particles[ri];
      if (!p) continue;
      const ox = p.x - hub.x;
      const oy = p.y - hub.y;
      const nx = hub.x + ox * cos - oy * sin;
      const ny = hub.y + ox * sin + oy * cos;
      // Move the previous position by the same rotation so the rim gains
      // real velocity instead of teleporting.
      p.px += nx - p.x;
      p.py += ny - p.y;
      p.x = nx; p.y = ny;
    }
  }

  step(dt, motors) {
    this.events = [];
    // Four substeps keep a fast fall's per-step travel small next to the
    // shortest sticks, so a routine landing does not read as an overload.
    const sub = dt / 4;
    for (let s = 0; s < 4; s++) {
      const subMotors = motors ? motors.map((m) => ({ hub: m.hub, rim: m.rim, angle: m.angle / 4 })) : null;
      this.substep(sub, subMotors);
    }
    this.time += dt;
  }

  substep(dt, motors) {
    const g = this.gravity * dt * dt;
    // --- integrate ---
    for (const p of this.particles) {
      if (p.invM === 0) continue;
      const vx = (p.x - p.px) * 0.995;
      const vy = (p.y - p.py) * 0.995;
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + g;
      p.hit = 0;
    }
    // --- motors (before constraints, so the spin survives the solve) ---
    if (motors) {
      for (const m of motors) this.driveWheel(m.hub, m.rim, m.angle);
    }
    // Breaks are judged on the strain the load puts in BEFORE the solver
    // pulls it back: a joint under sustained overload stays stretched
    // substep after substep, while a routine landing only spikes for a
    // moment. Judging after the solve never sees a load at all (the
    // solver is too good), and judging one spike snaps joints on landing.
    this.judgeStrain();
    // --- solve: sticks + collisions, a few relaxed passes. Segments run
    // last in each pass, so no pass ends with a particle pushed through
    // the floor by a stick or another particle.
    for (let iter = 0; iter < 10; iter++) {
      this.solveSticks();
      this.solveParticles();
      this.solveSegments();
    }
    this.solveSegments();
  }

  judgeStrain() {
    for (const s of this.sticks) {
      if (s.broken || s.breakAt <= 0) continue;
      // A fresh joint gets half a second to settle: the landing transient
      // of a newly spawned stack reads as overload, and snapping joints
      // during it would make every tower self-destruct on arrival.
      if (this.time - s.born < 0.5) { s.overload = 0; continue; }
      const pa = this.particles[s.a];
      const pb = this.particles[s.b];
      if (!pa || !pb) continue;
      const d = Math.hypot(pb.x - pa.x, pb.y - pa.y);
      if (Math.abs(d - s.rest) / s.rest > s.breakAt) {
        s.overload++;
        if (s.overload >= 20) {
          s.broken = true;
          this.events.push({ type: 'break', x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2, speed: 1, group: s.group });
        }
      } else {
        s.overload = 0;
      }
    }
  }

  solveSticks() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      const pa = this.particles[s.a];
      const pb = this.particles[s.b];
      if (!pa || !pb) continue;
      let dx = pb.x - pa.x;
      let dy = pb.y - pa.y;
      let d = Math.hypot(dx, dy);
      if (d === 0) continue;
      const diff = (d - s.rest) / d;
      const w = pa.invM + pb.invM;
      if (w === 0) continue;
      const wa = pa.invM / w;
      const wb = pb.invM / w;
      dx *= diff; dy *= diff;
      pa.x += dx * wa; pa.y += dy * wa;
      pb.x -= dx * wb; pb.y -= dy * wb;
    }
  }

  collideParticleSegment(p, seg) {
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = seg.x1 + dx * t;
    const cy = seg.y1 + dy * t;
    let nx = p.x - cx;
    let ny = p.y - cy;
    let d = Math.hypot(nx, ny);
    if (d >= p.r) return;
    if (d === 0) { nx = 0; ny = -1; d = 1; }
    nx /= d; ny /= d;
    const push = p.r - d;
    const impact = (p.y - p.py) * ny + (p.x - p.px) * nx;
    if (impact > 4) p.hit = Math.max(p.hit, impact);
    p.x += nx * push;
    p.y += ny * push;
    // Most of the push moves the previous position too, so a resting
    // contact does not turn into velocity (verlet would otherwise turn a
    // 10 px de-overlap into a 600 px/s bounce). The remaining 20% of the
    // push becomes velocity, which is what stops a falling part instead
    // of letting it accelerate through the floor.
    p.px += nx * push * 0.8;
    p.py += ny * push * 0.8;
    // Friction: bleed off the tangential velocity on contact.
    const fr = seg.friction ?? 0.2;
    const tx = -ny; const ty = nx;
    const tvx = p.x - p.px;
    const tvy = p.y - p.py;
    const tSpeed = tvx * tx + tvy * ty;
    p.px += tx * tSpeed * fr;
    p.py += ty * tSpeed * fr;
  }

  solveSegments() {
    for (const p of this.particles) {
      if (p.invM === 0) continue;
      for (const seg of this.segments) this.collideParticleSegment(p, seg);
    }
  }

  solveParticles() {
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        // Particles of one rigid shape never collide with each other.
        if (a.group !== 0 && a.group === b.group) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d; const ny = dy / d;
        const overlap = min - d;
        const w = a.invM + b.invM;
        if (w === 0) continue;
        const wa = a.invM / w;
        const wb = b.invM / w;
        a.x -= nx * overlap * wa; a.y -= ny * overlap * wa;
        b.x += nx * overlap * wb; b.y += ny * overlap * wb;
        // As with segment contacts, most of the push rides along in the
        // previous position so stacking does not inject energy.
        a.px -= nx * overlap * wa * 0.8; a.py -= ny * overlap * wa * 0.8;
        b.px += nx * overlap * wb * 0.8; b.py += ny * overlap * wb * 0.8;
        const rel = Math.abs((b.x - b.px - (a.x - a.px)) * nx + (b.y - b.py - (a.y - a.py)) * ny);
        if (rel > 5) { a.hit = Math.max(a.hit, rel); b.hit = Math.max(b.hit, rel); }
        // Friction: without it, stacked blocks slide off each other on
        // point contacts and a tower walks itself apart sideways.
        const tx = -ny; const ty = nx;
        const rvx = (b.x - b.px) - (a.x - a.px);
        const rvy = (b.y - b.py) - (a.y - a.py);
        const tv = rvx * tx + rvy * ty;
        const fr = 0.15;
        a.px -= tx * tv * fr * wa; a.py -= ty * tv * fr * wa;
        b.px += tx * tv * fr * wb; b.py += ty * tv * fr * wb;
      }
    }
  }
}

// Re-export the floor constants for modules that build the world layout.
export { FLOOR_Y, GAP_X0, GAP_X1, GRAVITY };
