// Street Strikers — the brains: pressing, passing, shooting, goalkeeping.
// Also owns the two kicks every player uses: a pass and a shot.
import { BALL, FORMATION, PITCH, PLAYER, TEAMS } from './config.js';
import { angleTo, clamp, dist, steerVelocity } from './physics.js';

export function goalCenter(team) {
  const attackRight = TEAMS[team].attackRight;
  return { x: attackRight ? PITCH.x + PITCH.w : PITCH.x, y: PITCH.y + PITCH.h / 2 };
}
export function ownGoalCenter(team) {
  const attackRight = TEAMS[team].attackRight;
  return { x: attackRight ? PITCH.x : PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 };
}
function pitchHome(team, spot) {
  const attackRight = TEAMS[team].attackRight;
  const fx = attackRight ? spot.x : 1 - spot.x;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + spot.y * PITCH.h };
}

// --- kicks -----------------------------------------------------------------

export function kickPass(world, from, tx, ty) {
  const d = dist(from.x, from.y, tx, ty);
  const speed = clamp(280 + d * 1.15, 320, 760);
  const a = angleTo(from.x, from.y, tx, ty);
  world.ball.owner = null;
  world.ball.vx = Math.cos(a) * speed;
  world.ball.vy = Math.sin(a) * speed;
  world.ball.vz = 0;
  world.ball.z = 0;
  world.ball.lastTouch = from;
  world.ball.passTarget = { x: tx, y: ty };
}

export function kickShoot(world, from, tx, ty, power) {
  // power 0..1: speed and lift both grow with it. A shot rises, then drops.
  const speed = 480 + power * 520;
  const a = angleTo(from.x, from.y, tx, ty);
  world.ball.owner = null;
  world.ball.vx = Math.cos(a) * speed;
  world.ball.vy = Math.sin(a) * speed;
  world.ball.vz = 190 + power * 320;
  world.ball.z = 0.1;
  world.ball.lastTouch = from;
  world.ball.passTarget = null;
}

// Pick the teammate best placed to receive a pass in direction `aim`.
export function bestPassTarget(world, from, aim) {
  let best = null;
  let bestScore = -1;
  for (const p of world.players) {
    if (p.team !== from.team || p === from) continue;
    const d = dist(from.x, from.y, p.x, p.y);
    if (d < 40 || d > 620) continue;
    const a = angleTo(from.x, from.y, p.x, p.y);
    const align = Math.cos(a - aim);
    if (align < 0.2) continue;
    // Openness: how far the nearest opponent is from the receiver.
    let nearestOpp = 9999;
    for (const o of world.players) {
      if (o.team === from.team) continue;
      nearestOpp = Math.min(nearestOpp, dist(o.x, o.y, p.x, p.y));
    }
    const score = align * 2 + Math.min(nearestOpp, 200) / 200 - d / 900;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

// --- movement ---------------------------------------------------------------

function movePlayer(world, p, tx, ty, dt, sprint) {
  const tired = p.stamina < 25;
  let speed = sprint && !tired ? PLAYER.sprint : PLAYER.walk;
  if (tired) speed *= PLAYER.lowStaminaSpeed;
  if (sprint && !tired) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  const d = dist(p.x, p.y, tx, ty);
  if (d < 4) {
    steerVelocity(p, 0, 0, PLAYER.accel, dt);
  } else {
    const a = angleTo(p.x, p.y, tx, ty);
    steerVelocity(p, Math.cos(a) * speed, Math.sin(a) * speed, PLAYER.accel, dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.x - 8, PITCH.x + PITCH.w + 8);
  p.y = clamp(p.y, PITCH.y - 8, PITCH.y + PITCH.h + 8);
  if (Math.hypot(p.vx, p.vy) > 20) p.face = Math.atan2(p.vy, p.vx);
}

function nearestOpponent(world, p) {
  let best = null;
  let bestD = 99999;
  for (const o of world.players) {
    if (o.team === p.team) continue;
    const d = dist(p.x, p.y, o.x, o.y);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return { player: best, dist: bestD };
}

function carrierThink(world, p, dt) {
  const goal = goalCenter(p.team);
  const dGoal = dist(p.x, p.y, goal.x, goal.y);
  const press = nearestOpponent(world, p);
  // Shoot when close with a lane at goal.
  if (dGoal < 380) {
    const aimY = goal.y + (world.rng() - 0.5) * (PITCH.goalMouth - 40);
    const power = clamp(1 - dGoal / 420, 0.35, 1);
    kickShoot(world, p, goal.x, aimY, power);
    world.events.push(`${TEAMS[p.team].short} shoots!`);
    return;
  }
  // Pass when pressed hard and a teammate is open.
  if (press.dist < 70) {
    const aim = angleTo(p.x, p.y, goal.x, goal.y);
    const target = bestPassTarget(world, p, aim);
    if (target) {
      kickPass(world, p, target.x, target.y);
      return;
    }
  }
  // Dribble at goal, steering around the nearest opponent.
  let tx = goal.x;
  let ty = goal.y;
  if (press.player && press.dist < 130) {
    const away = angleTo(press.player.x, press.player.y, p.x, p.y);
    tx = p.x + Math.cos(away) * 120 + (goal.x > p.x ? 90 : -90);
    ty = p.y + Math.sin(away) * 120;
  }
  movePlayer(world, p, tx, ty, dt, press.dist > 160);
}

function goalkeeperThink(world, p, dt) {
  const goal = ownGoalCenter(p.team);
  const ball = world.ball;
  // Stand on the line between the ball and the goal mouth, a step out.
  const a = angleTo(ball.x, ball.y, goal.x, goal.y);
  const tx = goal.x + Math.cos(a) * 26;
  const ty = clamp(goal.y + Math.sin(a) * 60, goal.y - PITCH.goalMouth / 2 + 10, goal.y + PITCH.goalMouth / 2 - 10);
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const closing = dist(p.x, p.y, ball.x, ball.y) < 150 && ballSpeed > 200;
  if (closing && !ball.owner) {
    // Dive at the ball.
    movePlayer(world, p, ball.x, ball.y, dt, true);
  } else {
    movePlayer(world, p, tx, ty, dt, false);
  }
}

function supportThink(world, p, dt, hasBall, ballOwner) {
  const home = pitchHome(p.team, FORMATION[p.num]);
  const ball = world.ball;
  const attackRight = TEAMS[p.team].attackRight;
  const dir = attackRight ? 1 : -1;
  let tx = home.x;
  let ty = home.y;
  if (hasBall) {
    // Push up with the attack, staying wide of the carrier.
    tx = clamp(home.x + dir * (ball.x - (PITCH.x + PITCH.w / 2)) * 0.45, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    ty = clamp(home.y + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.35, PITCH.y + 40, PITCH.y + PITCH.h - 40);
  } else if (ballOwner) {
    // Defending: get goal-side of the ball, nearest two press.
    const pressers = world.players
      .filter((q) => q.team === p.team && q.role !== 'gk' && q !== world.controlled)
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    if (pressers[0] === p || pressers[1] === p) {
      movePlayer(world, p, ball.x, ball.y, dt, true);
      return;
    }
    const goal = ownGoalCenter(p.team);
    tx = ball.x + (goal.x - ball.x) * 0.35;
    ty = ball.y + (goal.y - ball.y) * 0.35;
  } else {
    // Loose ball: nearest outfield player chases it.
    const chasers = world.players
      .filter((q) => q.team === p.team && q.role !== 'gk' && q !== world.controlled)
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    if (chasers[0] === p) {
      movePlayer(world, p, ball.x, ball.y, dt, true);
      return;
    }
  }
  movePlayer(world, p, tx, ty, dt, false);
}

export function updateAI(world, dt) {
  const ballOwner = world.ball.owner;
  for (const p of world.players) {
    if (p === world.controlled) continue;
    if (p.role === 'gk') {
      goalkeeperThink(world, p, dt);
    } else if (ballOwner === p) {
      carrierThink(world, p, dt);
    } else {
      supportThink(world, p, dt, ballOwner !== null && ballOwner.team === p.team, ballOwner);
    }
  }
}

// After a goal or kick-off, put everyone on their marks.
export function resetPositions(world, kickoffTeam) {
  for (const p of world.players) {
    const home = pitchHome(p.team, FORMATION[p.num]);
    p.x = home.x;
    p.y = home.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = PLAYER.staminaMax;
    p.face = TEAMS[p.team].attackRight ? 0 : Math.PI;
  }
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  world.ball.x = cx;
  world.ball.y = cy;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.owner = null;
  world.ball.lastTouch = null;
  world.ball.passTarget = null;
  // Kick-off taker: the forward nearest the centre of the kicking team.
  const taker = world.players
    .filter((p) => p.team === kickoffTeam && p.role === 'fw')
    .sort((a, b) => dist(a.x, a.y, cx, cy) - dist(b.x, b.y, cx, cy))[0];
  taker.x = cx - (TEAMS[kickoffTeam].attackRight ? 26 : -26);
  taker.y = cy;
  world.ball.owner = taker;
}
