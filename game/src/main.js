// TumbleWorks — the game loop, screens and wiring.
// One job: own the frame — read input, step the sandbox, play the sounds,
// draw the frame. The rules live in tools.js, the pixels in render.js.

import { CANVAS_W, CANVAS_H, STEP } from './config.js';
import { Sandbox, TOOLS } from './tools.js';
import { drawGame, createDust, burstDust, stepDust } from './render.js';
import { stageShot } from './shots.js';
import {
  ensureAudio, isMuted, toggleMute, sfxThud, sfxSnap, sfxClick, sfxWin, sfxPop,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const messageEl = document.getElementById('message');
const partsEl = document.getElementById('hud-parts');
const brokenEl = document.getElementById('hud-broken');
const challengeListEl = document.getElementById('challenge-list');
const toolsEl = document.getElementById('tools');
const gravityEl = document.getElementById('gravity');
const gravityValEl = document.getElementById('gravity-val');
const pauseBtn = document.getElementById('btn-pause');
const muteBtn = document.getElementById('btn-mute');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '7') || 7;

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

/** Build the toolbar buttons from the tool list. */
function buildToolbar(sandbox) {
  toolsEl.innerHTML = '';
  for (const t of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool' + (sandbox.tool === t.id ? ' active' : '');
    btn.dataset.tool = t.id;
    btn.title = t.hint;
    btn.innerHTML = `<span class="k">${t.key}</span>${t.label}`;
    btn.addEventListener('click', () => {
      sandbox.setTool(t.id);
      sfxClick();
      refreshToolbar(sandbox);
    });
    toolsEl.appendChild(btn);
  }
}

function refreshToolbar(sandbox) {
  for (const btn of toolsEl.querySelectorAll('.tool')) {
    btn.classList.toggle('active', btn.dataset.tool === sandbox.tool);
  }
}

function refreshChallenges(sandbox) {
  challengeListEl.innerHTML = '';
  for (const c of sandbox.challenges) {
    const li = document.createElement('li');
    li.className = c.done ? 'done' : '';
    li.innerHTML = `<span class="box">${c.done ? '☑' : '☐'}</span> ${c.label}`;
    challengeListEl.appendChild(li);
  }
}

function refreshHud(sandbox) {
  partsEl.textContent = `${sandbox.partCount} parts`;
  brokenEl.textContent = `${sandbox.brokenCount} joints snapped`;
  if (sandbox.messageT > 0 && sandbox.message) {
    messageEl.style.display = 'block';
    messageEl.textContent = sandbox.message;
  } else {
    messageEl.style.display = 'none';
  }
}

function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (CANVAS_W / rect.width),
    y: (ev.clientY - rect.top) * (CANVAS_H / rect.height),
  };
}

if (shotName) {
  // Deterministic screenshot scene: stage it, draw it once, and keep
  // drawing the same frozen frame (the animation clock is fixed, so the
  // image is identical every time the page loads).
  const { sandbox, time } = stageShot(shotName, seed);
  const dust = createDust();
  // Dust from the staged breakage, so the collapse reads at a glance.
  for (const ev of sandbox.world.events) {
    if (ev.type === 'break') burstDust(dust, ev.x, ev.y, 10, '#c98f4e', 90);
  }
  buildToolbar(sandbox);
  refreshToolbar(sandbox);
  refreshChallenges(sandbox);
  refreshHud(sandbox);
  drawGame(ctx, { world: sandbox.world, shapes: sandbox.shapes, dust, grab: null, ghost: sandbox.ghostAt(), time });
  announce(`TumbleWorks screenshot: ${shotName}`);
} else {
  const sandbox = new Sandbox();
  const dust = createDust();
  const keys = new Set();
  buildToolbar(sandbox);
  refreshChallenges(sandbox);
  sandbox.setMessage('Build it. Break it. Drive it.', 4);

  const doneBefore = new Set(sandbox.challenges.filter((c) => c.done).map((c) => c.id));

  canvas.addEventListener('pointerdown', (ev) => {
    ensureAudio();
    canvas.setPointerCapture(ev.pointerId);
    const p = canvasPos(ev);
    sandbox.pointerDown(p.x, p.y);
    if (['block', 'ball', 'wheel', 'rope', 'vehicle'].includes(sandbox.tool)) sfxPop();
  });
  canvas.addEventListener('pointermove', (ev) => {
    const p = canvasPos(ev);
    sandbox.pointerMove(p.x, p.y);
  });
  canvas.addEventListener('pointerup', (ev) => {
    const p = canvasPos(ev);
    sandbox.pointerUp(p.x, p.y);
  });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (k === ' ' || k.startsWith('arrow')) ev.preventDefault();
    if ((ev.ctrlKey || ev.metaKey) && k === 'z') {
      ev.preventDefault();
      if (sandbox.undo()) sfxClick();
      return;
    }
    const tool = TOOLS.find((t) => t.key === k);
    if (tool) { sandbox.setTool(tool.id); refreshToolbar(sandbox); sfxClick(); return; }
    if (k === 'p') { togglePause(); return; }
    if (k === 'm') { toggleSound(); return; }
    keys.add(k);
  });
  window.addEventListener('keyup', (ev) => keys.delete(ev.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  function togglePause() {
    sandbox.paused = !sandbox.paused;
    pauseBtn.textContent = sandbox.paused ? 'Resume' : 'Pause';
    sfxClick();
  }
  function toggleSound() {
    const m = toggleMute();
    muteBtn.textContent = m ? 'Sound: off' : 'Sound: on';
  }

  document.getElementById('btn-tower').addEventListener('click', () => { sandbox.runPreset('tower'); sfxPop(); });
  document.getElementById('btn-bridge').addEventListener('click', () => { sandbox.runPreset('bridge'); sfxPop(); });
  document.getElementById('btn-catapult').addEventListener('click', () => { sandbox.runPreset('catapult'); sfxPop(); });
  document.getElementById('btn-wrecker').addEventListener('click', () => { sandbox.runPreset('wrecker'); sfxPop(); });
  document.getElementById('btn-undo').addEventListener('click', () => { if (sandbox.undo()) sfxClick(); });
  pauseBtn.addEventListener('click', togglePause);
  document.getElementById('btn-clear').addEventListener('click', () => { sandbox.clearAll(); refreshChallenges(sandbox); sfxClick(); });
  muteBtn.addEventListener('click', toggleSound);
  gravityEl.addEventListener('input', () => {
    sandbox.gravityScale = Number(gravityEl.value) / 100;
    gravityValEl.textContent = `${sandbox.gravityScale.toFixed(1)}×`;
  });

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      sandbox.step(keys);
      acc -= STEP;
    }
    // Sound + dust from this frame's physics events.
    let loudest = 0;
    for (const ev of sandbox.world.events) {
      if (ev.type === 'break') {
        sfxSnap();
        burstDust(dust, ev.x, ev.y, 14, '#c98f4e', 140);
      }
    }
    for (const p of sandbox.world.particles) {
      if (p.hit > loudest) loudest = p.hit;
    }
    if (loudest > 14) {
      sfxThud(loudest);
      for (const p of sandbox.world.particles) {
        if (p.hit > 14) burstDust(dust, p.x, p.y, 4, '#b9a58a', 70);
      }
    }
    stepDust(dust, dt);
    // Challenge fanfare on completion.
    for (const c of sandbox.challenges) {
      if (c.done && !doneBefore.has(c.id)) {
        doneBefore.add(c.id);
        sfxWin();
        refreshChallenges(sandbox);
      }
    }
    const grab = sandbox.grabIdx >= 0 && sandbox.mouse.down
      ? { x: sandbox.mouse.x, y: sandbox.mouse.y, px: sandbox.world.particles[sandbox.grabIdx]?.x ?? 0, py: sandbox.world.particles[sandbox.grabIdx]?.y ?? 0 }
      : null;
    drawGame(ctx, {
      world: sandbox.world,
      shapes: sandbox.shapes,
      dust,
      grab,
      ghost: sandbox.mouse.down ? null : sandbox.ghostAt(),
      time: sandbox.world.time,
    });
    refreshHud(sandbox);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
