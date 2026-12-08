// Street Strikers — the match: loop, states, ball, scoring, clock, presets.
import { BALL, COLORS, FORMATION, MATCH, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { createInput } from './input.js';
import { bestPassTarget, kickPass, kickShoot, resetPositions, updateAI } from './ai.js';
import { cheerSound, isMuted, kickSound, passSound, setMuted, whistleSound } from './audio.js';
import { clamp, dist, makeRng, steerVelocity } from './physics.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const input = createInput(canvas);

function makePlayer(team, num) {
  const spot = FORMATION[num];
  return {
    team,
    num,
    role: spot.role,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    face: TEAMS[team].attackRight ? 0 : Math.PI,
  };
}

function makeCrowd() {
  const rng = makeRng(7);
  const dots = [];
  const put = (x, y) => dots.push({ x, y, color: COLORS.crowd[Math.floor(rng() * COLORS.crowd.length)], phase: rng() * Math.PI * 2 });
  for (let x = 80; x <= 1200; x += 14) {
    put(x + rng() * 6, 78 + rng() * 20);
    put(x + rng() * 6, 752 + rng() * 20);
  }
  for (let y = 130; y <= 710; y += 14) {
    if (Math.abs(y - (PITCH.y + PITCH.h / 2)) > 110) {
      put(14 + rng() * 30, y);
      put(1236 + rng() * 30, y);
    }
  }
  return dots;
}

function makeWorld() {
  const players = [];
  for (const team of ['home', 'away']) {
    for (let n = 0; n < 5; n++) players.push(makePlayer(team, n));
  }
  const world = {
    state: 'title',
    paused: false,
    time: 0,
    animTime: 0,
    score: { home: 0, away: 0 },
    players,
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null, passTarget: null },
    controlled: players[3],
    events: [],
    crowd: makeCrowd(),
    particles: [],
    cheer: 0,
    shake: 0,
    banner: null,
    bannerUntil: 0,
    shotPower: null,
    charging: false,
    prevPass: false,
    goalTimer: 0,
    kickoffTeam: 'home',
    deflectCooldown: 0,
    stealTime: 0,
    lastOwner: null,
    noStealUntil: 0,
    rng: makeRng(20261208),
  };
  resetPositions(world, 'home');
  return world;
}

const world = makeWorld();

function pushEvent(text) {
  world.events.push(text);
  if (world.events.length > 3) world.events.shift();
}

function spawnConfetti(x, y, team) {
  const colors = team === 'home' ? ['#e23b3b', '#ffd23e', '#f4f6f0'] : ['#2b6fd6', '#ffd23e', '#f4f6f0'];
  for (let i = 0; i < 130; i++) {
    const a = world.rng() * Math.PI * 2;
    const sp = 120 + world.rng() * 380;
    world.particles.push({
      x: x + (world.rng() - 0.5) * 60,
      y: y + (world.rng() - 0.5) * 90,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 160,
      life: 1.4 + world.rng() * 1.2,
      color: colors[Math.floor(world.rng() * colors.length)],
      size: 4 + world.rng() * 5,
    });
  }
}

function showBanner(text, sub, color, seconds) {
  world.banner = { text, sub, color };
  world.bannerUntil = world.animTime + seconds;
}

function startMatch() {
  world.score = { home: 0, away: 0 };
  world.time = 0;
  world.events = [];
  world.particles = [];
  world.kickoffTeam = 'home';
  resetPositions(world, 'home');
  world.lastOwner = world.ball.owner;
  world.noStealUntil = world.animTime + 1.2; // a fair kick-off: no instant tackle
  world.controlled = world.players.find((p) => p.team === 'home' && p === world.ball.owner) || world.players[3];
  world.state = 'play';
  showBanner('KICK-OFF', 'Ember FC to start', null, MATCH.kickoffPause);
  whistleSound(1);
}

function onGoal(scoringTeam) {
  const goal = scoringTeam === 'home' ? 'Ember FC' : 'Harbour City';
  world.score[scoringTeam]++;
  world.cheer = 1;
  world.shake = 14;
  const gx = scoringTeam === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  spawnConfetti(gx, PITCH.y + PITCH.h / 2, scoringTeam);
  showBanner('GOAL!', `${goal}  ${world.score.home} — ${world.score.away}`, scoringTeam === 'home' ? '#ff6b5e' : '#6ea8ff', MATCH.goalPause);
  pushEvent(`GOAL! ${goal} — ${world.score.home}–${world.score.away}`);
  whistleSound(1);
  cheerSound();
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.state = 'goal';
  world.goalTimer = MATCH.goalPause;
  world.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
}

function endMatch() {
  world.state = 'fulltime';
  world.banner = null;
  pushEvent(`Full time: Ember FC ${world.score.home}–${world.score.away} Harbour City`);
  whistleSound(3);
}

function switchControl() {
  // Switch only when possession changes hands or the ball is loose and the
  // controlled player is far from it. Never every frame: flipping control
  // while the player holds a direction makes the team unsteerable.
  const ball = world.ball;
  const ownerChanged = ball.owner !== world.lastOwner;
  world.lastOwner = ball.owner;
  if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'gk') {
    if (ownerChanged) world.controlled = ball.owner;
    return;
  }
  if (ball.owner && ball.owner.team === 'away') {
    if (ownerChanged) pickNearestToBall();
    return;
  }
  // Loose ball: only switch when the controlled player is far away.
  if (!ball.owner && dist(world.controlled.x, world.controlled.y, ball.x, ball.y) > 300) {
    pickNearestToBall();
  }
}

function pickNearestToBall() {
  const ball = world.ball;
  let best = null;
  let bestD = 99999;
  for (const p of world.players) {
    if (p.team !== 'home' || p.role === 'gk') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) world.controlled = best;
}

function cycleControl() {
  const home = world.players.filter((p) => p.team === 'home' && p.role !== 'gk');
  const i = home.indexOf(world.controlled);
  world.controlled = home[(i + 1) % home.length];
}

function moveControlled(dt) {
  const p = world.controlled;
  const mv = input.moveVector();
  const sprint = input.sprinting() && (mv.x !== 0 || mv.y !== 0);
  const tired = p.stamina < 25;
  let speed = sprint && !tired ? PLAYER.sprint : PLAYER.walk;
  if (tired) speed *= PLAYER.lowStaminaSpeed;
  if (sprint && !tired) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  steerVelocity(p, mv.x * speed, mv.y * speed, PLAYER.accel, dt);
  p.x = clamp(p.x + p.vx * dt, PITCH.x - 8, PITCH.x + PITCH.w + 8);
  p.y = clamp(p.y + p.vy * dt, PITCH.y - 8, PITCH.y + PITCH.h + 8);
  if (Math.hypot(p.vx, p.vy) > 20) p.face = Math.atan2(p.vy, p.vx);
}

function aimPoint(p) {
  // The mouse aims when it has moved onto the pitch; otherwise aim at goal.
  const m = input.mouse;
  if (m.x > PITCH.x && m.x < PITCH.x + PITCH.w && m.y > PITCH.y && m.y < PITCH.y + PITCH.h) {
    return { x: m.x, y: m.y };
  }
  const goal = TEAMS[p.team].attackRight
    ? { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 }
    : { x: PITCH.x, y: PITCH.y + PITCH.h / 2 };
  return goal;
}

function controlledActions(dt) {
  const p = world.controlled;
  const hasBall = world.ball.owner === p;
  // Pass: Space (edge) or left click toward the pointer.
  const passEdge = input.passPressed() && !world.prevPass;
  world.prevPass = input.passPressed();
  const clicks = input.consumeClicks();
  if (hasBall && (passEdge || clicks.left)) {
    const aim = clicks.left ? aimPoint(p) : { x: p.x + Math.cos(p.face) * 100, y: p.y + Math.sin(p.face) * 100 };
    const target = bestPassTarget(world, p, Math.atan2(aim.y - p.y, aim.x - p.x));
    if (target) {
      kickPass(world, p, target.x, target.y);
      passSound();
      pushEvent(`${TEAMS[p.team].short} pass`);
    } else {
      kickPass(world, p, aim.x, aim.y);
      passSound();
    }
    world.charging = false;
    world.shotPower = null;
    return;
  }
  // Shoot: hold J to charge, release to shoot; right-click shoots at once.
  if (hasBall && input.shootHeld()) {
    if (!world.charging) {
      world.charging = true;
      world.shotPower = 0;
    }
    world.shotPower = Math.min(1, (world.shotPower || 0) + dt / 0.9);
  } else if (world.charging && !world.presetShot) {
    const aim = aimPoint(p);
    kickShoot(world, p, aim.x, aim.y, world.shotPower || 0.4);
    kickSound(world.shotPower || 0.4);
    pushEvent(`${TEAMS[p.team].short} shoots!`);
    world.charging = false;
    world.shotPower = null;
  } else if (hasBall && clicks.right) {
    const aim = aimPoint(p);
    kickShoot(world, p, aim.x, aim.y, 0.7);
    kickSound(0.7);
    pushEvent(`${TEAMS[p.team].short} shoots!`);
  }
}

function updateBall(dt) {
  const b = world.ball;
  if (b.owner) {
    const o = b.owner;
    b.x = o.x + Math.cos(o.face) * 17;
    b.y = o.y + Math.sin(o.face) * 17;
    b.z = 0;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    return;
  }
  // Roll and fly.
  const damp = Math.pow(BALL.friction, dt);
  b.vx *= damp;
  b.vy *= damp;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.z > 0 || b.vz !== 0) {
    b.vz -= 950 * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = Math.abs(b.vz) > 90 ? -b.vz * 0.35 : 0;
    }
  }
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < BALL.stopSpeed) {
    b.vx = 0;
    b.vy = 0;
  }
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(b.y - cy) < PITCH.goalMouth / 2 - BALL.radius;
  // Top and bottom walls always bounce.
  if (b.y < PITCH.y + BALL.radius) {
    b.y = PITCH.y + BALL.radius;
    b.vy = Math.abs(b.vy) * 0.55;
  }
  if (b.y > PITCH.y + PITCH.h - BALL.radius) {
    b.y = PITCH.y + PITCH.h - BALL.radius;
    b.vy = -Math.abs(b.vy) * 0.55;
  }
  // Goals: inside the mouth the ball crosses the line; outside it bounces.
  if (b.x < PITCH.x + BALL.radius && !inMouth) {
    b.x = PITCH.x + BALL.radius;
    b.vx = Math.abs(b.vx) * 0.55;
  }
  if (b.x > PITCH.x + PITCH.w - BALL.radius && !inMouth) {
    b.x = PITCH.x + PITCH.w - BALL.radius;
    b.vx = -Math.abs(b.vx) * 0.55;
  }
  // Net backs stop the ball.
  if (b.x < PITCH.x - PITCH.goalDepth + BALL.radius) {
    b.x = PITCH.x - PITCH.goalDepth + BALL.radius;
    b.vx = Math.abs(b.vx) * 0.2;
  }
  if (b.x > PITCH.x + PITCH.w + PITCH.goalDepth - BALL.radius) {
    b.x = PITCH.x + PITCH.w + PITCH.goalDepth - BALL.radius;
    b.vx = -Math.abs(b.vx) * 0.2;
  }
  // Goal?
  if (inMouth && b.x <= PITCH.x - PITCH.goalDepth + 6) onGoal('away');
  else if (inMouth && b.x >= PITCH.x + PITCH.w + PITCH.goalDepth - 6) onGoal('home');
}

function updateTraps(dt) {
  const b = world.ball;
  if (b.owner) {
    // A close opponent can steal a dribbled ball by staying on it.
    const owner = b.owner;
    let thief = null;
    for (const p of world.players) {
      if (p.team === owner.team || p === owner) continue;
      if (dist(p.x, p.y, b.x, b.y) < PLAYER.radius + BALL.radius - 2) thief = p;
    }
    if (thief && world.animTime > world.noStealUntil) {
      world.stealTime += dt;
      if (world.stealTime > 0.25) {
        b.owner = thief;
        world.stealTime = 0;
        pushEvent(`${TEAMS[thief.team].short} wins it back`);
        switchControl();
      }
    } else {
      world.stealTime = 0;
    }
    return;
  }
  world.deflectCooldown = Math.max(0, world.deflectCooldown - dt);
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of world.players) {
    if (dist(p.x, p.y, b.x, b.y) < PLAYER.radius + BALL.radius + 2 && b.z < 16) {
      if (speed < 320) {
        b.owner = p;
        b.vx = 0;
        b.vy = 0;
        b.vz = 0;
        b.z = 0;
        switchControl();
      } else if (world.deflectCooldown <= 0) {
        // A fast ball is parried away, not trapped.
        const a = Math.atan2(b.y - p.y, b.x - p.x);
        b.vx = Math.cos(a) * speed * 0.45;
        b.vy = Math.sin(a) * speed * 0.45;
        world.deflectCooldown = 0.15;
      }
      return;
    }
  }
}

function updatePlay(dt) {
  world.time += dt;
  if (world.time >= MATCH.seconds) {
    world.time = MATCH.seconds;
    endMatch();
    return;
  }
  moveControlled(dt);
  controlledActions(dt);
  updateAI(world, dt);
  updateBall(dt);
  updateTraps(dt);
  switchControl();
  // Keep players off each other (soft separation), then back inside the pitch.
  for (let i = 0; i < world.players.length; i++) {
    for (let j = i + 1; j < world.players.length; j++) {
      const a = world.players[i];
      const c = world.players[j];
      const d = dist(a.x, a.y, c.x, c.y);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = (c.x - a.x) / d;
        const ny = (c.y - a.y) / d;
        a.x -= nx * push;
        a.y -= ny * push;
        c.x += nx * push;
        c.y += ny * push;
      }
    }
  }
  for (const p of world.players) {
    p.x = clamp(p.x, PITCH.x - 8, PITCH.x + PITCH.w + 8);
    p.y = clamp(p.y, PITCH.y - 8, PITCH.y + PITCH.h + 8);
  }
}

function updateParticles(dt) {
  for (const pt of world.particles) {
    pt.vy += 420 * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0 && pt.y < VIEW.h + 20);
}

function update(dt) {
  world.animTime += dt;
  world.cheer = Math.max(0, world.cheer - dt * 0.25);
  world.shake = Math.max(0, world.shake - dt * 26);
  if (world.banner && world.animTime > world.bannerUntil) world.banner = null;
  updateParticles(dt);
  if (world.paused) return;
  if (world.state === 'title') {
    if (input.keys.has('Enter')) startMatch();
    return;
  }
  if (world.state === 'fulltime') {
    if (input.keys.has('r') || input.keys.has('R')) startMatch();
    return;
  }
  if (world.state === 'goal') {
    world.goalTimer -= dt;
    if (world.goalTimer <= 0) {
      resetPositions(world, world.kickoffTeam);
      world.state = 'play';
      world.lastOwner = world.ball.owner;
      world.noStealUntil = world.animTime + 1.2;
      switchControl();
      showBanner('KICK-OFF', `${TEAMS[world.kickoffTeam].name} to restart`, null, MATCH.kickoffPause);
    }
    return;
  }
  updatePlay(dt);
}

// --- scripted states for screenshots (real renders of the running game) -----
function applyShotPreset() {
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (!shot) return;
  if (shot === 'kickoff') {
    world.state = 'play';
    world.time = 8;
    resetPositions(world, 'home');
    world.lastOwner = world.ball.owner;
    world.noStealUntil = world.animTime + 1.2;
    world.controlled = world.players.find((p) => p === world.ball.owner) || world.players[3];
  } else if (shot === 'attack') {
    world.state = 'play';
    world.time = 95;
    world.score = { home: 1, away: 0 };
    resetPositions(world, 'home');
    world.lastOwner = world.ball.owner;
    world.noStealUntil = world.animTime + 1.2;
    const carrier = world.players.find((p) => p.team === 'home' && p.role === 'fw' && p.num === 3);
    carrier.x = PITCH.x + PITCH.w - 260;
    carrier.y = PITCH.y + PITCH.h / 2 - 60;
    carrier.face = 0;
    world.ball.owner = carrier;
    world.controlled = carrier;
    world.charging = true;
    world.shotPower = 0.85;
    world.presetShot = true; // hold the pose for the screenshot; never fires
    // Defenders closing in, keeper set.
    const df = world.players.find((p) => p.team === 'away' && p.num === 1);
    df.x = carrier.x + 70;
    df.y = carrier.y + 40;
    const fw = world.players.find((p) => p.team === 'away' && p.num === 4);
    fw.x = carrier.x + 150;
    fw.y = carrier.y - 90;
    pushEvent('Ember FC 1–0 — pressing for a second');
  } else if (shot === 'goal') {
    world.state = 'goal';
    world.time = 134;
    world.score = { home: 2, away: 1 };
    resetPositions(world, 'home');
    world.ball.x = PITCH.x + PITCH.w + PITCH.goalDepth - 12;
    world.ball.y = PITCH.y + PITCH.h / 2 + 10;
    world.ball.owner = null;
    world.cheer = 1;
    world.shake = 10;
    world.goalTimer = 30; // hold the celebration for the screenshot
    spawnConfetti(PITCH.x + PITCH.w, PITCH.y + PITCH.h / 2, 'home');
    showBanner('GOAL!', 'Ember FC  2 — 1', '#ff6b5e', 30);
    pushEvent('GOAL! Ember FC — 2–1');
  } else if (shot === 'fulltime') {
    world.state = 'fulltime';
    world.time = MATCH.seconds;
    world.score = { home: 3, away: 2 };
    resetPositions(world, 'home');
    pushEvent('Full time: Ember FC 3–2 Harbour City');
  }
}

applyShotPreset();

window.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    if (world.state === 'play') cycleControl();
  }
  if (e.key === 'p' || e.key === 'P') {
    if (world.state === 'play') {
      world.paused = !world.paused;
      world.banner = world.paused ? { text: 'PAUSED', sub: 'Press P to resume', color: null } : null;
      world.bannerUntil = world.animTime + 3600;
    }
  }
  if (e.key === 'm' || e.key === 'M') setMuted(!isMuted());
});

let last = performance.now();
function frame(now) {
  // rAF timestamps can precede performance.now() (different origins in some
  // browsers); never let dt go negative or the game runs backwards.
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  update(dt);
  render(ctx, world);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
