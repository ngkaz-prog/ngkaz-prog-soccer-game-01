// Street Strikers — everything drawn: pitch, crowd, players, ball, HUD, banners.
import { BALL, COLORS, MATCH, PITCH, TEAMS, VIEW } from './config.js';
import { clamp } from './physics.js';

function matchClock(world) {
  const mins = (world.time / MATCH.seconds) * 90;
  const m = Math.floor(mins);
  const s = Math.floor((mins - m) * 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawCrowd(ctx, world) {
  const t = world.animTime;
  for (const c of world.crowd) {
    const bounce = Math.sin(t * 3 + c.phase) * (2 + world.cheer * 9);
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y + bounce * -1, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  ctx.fillStyle = COLORS.surround;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.stripeA : COLORS.stripeB;
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  ctx.strokeStyle = PITCH.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PITCH.line;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, spots and corner arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), y + h / 2 - 190, 150, 380);
    ctx.strokeRect(Math.min(gx, gx + dir * 64), y + h / 2 - 110, 64, 220);
    ctx.beginPath();
    ctx.arc(gx + dir * 108, y + h / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx, y, 18, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, y + h, 18, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const { x, y, w, h, goalDepth, goalMouth } = PITCH;
  const cy = y + h / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - goalDepth : x + w;
    const gw = goalDepth;
    // Net.
    ctx.fillStyle = 'rgba(244,246,240,0.16)';
    ctx.fillRect(gx, cy - goalMouth / 2, gw, goalMouth);
    ctx.strokeStyle = 'rgba(244,246,240,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (gw / 5) * i, cy - goalMouth / 2);
      ctx.lineTo(gx + (gw / 5) * i, cy + goalMouth / 2);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, cy - goalMouth / 2 + (goalMouth / 6) * i);
      ctx.lineTo(gx + gw, cy - goalMouth / 2 + (goalMouth / 6) * i);
      ctx.stroke();
    }
    // Frame.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, cy - goalMouth / 2, gw, goalMouth);
  }
}

function drawPlayer(ctx, world, p) {
  const team = TEAMS[p.team];
  const controlled = p === world.controlled;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 10, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring and marker.
  if (controlled && world.state === 'play') {
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.accent;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30);
    ctx.lineTo(p.x - 7, p.y - 40);
    ctx.lineTo(p.x + 7, p.y - 40);
    ctx.closePath();
    ctx.fill();
  }
  // Body.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = team.shorts;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.face) * 12, p.y + Math.sin(p.face) * 12);
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num + 1), p.x, p.y + 0.5);
  // Stamina bar under the controlled player.
  if (controlled && world.state === 'play') {
    const bw = 40;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - bw / 2, p.y + 22, bw, 5);
    ctx.fillStyle = p.stamina < 25 ? '#e2574c' : '#7bc96f';
    ctx.fillRect(p.x - bw / 2, p.y + 22, (bw * p.stamina) / 100, 5);
  }
  // Shot-power meter above the controlled player while charging.
  if (controlled && world.shotPower !== null && world.state === 'play') {
    const bw = 46;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - bw / 2, p.y - 52, bw, 7);
    ctx.fillStyle = COLORS.accent;
    ctx.fillRect(p.x - bw / 2, p.y - 52, bw * world.shotPower, 7);
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  const speed = Math.hypot(b.vx, b.vy);
  // Motion trail when it flies.
  if (speed > 420) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - (b.vx / speed) * 26, b.y - (b.vy / speed) * 26);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Shadow stays on the ground; the ball lifts with z.
  const lift = b.z || 0;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 7, BALL.radius * (1 - lift / 140), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#23232e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#23232e';
  ctx.beginPath();
  ctx.arc(b.x - 3, by - 2, 2, 0, Math.PI * 2);
  ctx.arc(b.x + 3, by + 2, 2, 0, Math.PI * 2);
  ctx.arc(b.x + 2, by - 4, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawHUD(ctx, world) {
  ctx.fillStyle = COLORS.hud;
  ctx.fillRect(0, 0, VIEW.w, 64);
  ctx.fillStyle = COLORS.hudText;
  ctx.textBaseline = 'middle';
  // Home (left).
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.name}`, 24, 24);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(String(world.score.home), 24, 48);
  // Away (right).
  ctx.textAlign = 'right';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.away.name}`, VIEW.w - 24, 24);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(String(world.score.away), VIEW.w - 24, 48);
  // Clock (centre).
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(matchClock(world), VIEW.w / 2, 26);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#9fb2a8';
  const stateLabel = world.state === 'fulltime' ? 'FULL TIME' : world.state === 'title' ? 'STREET STRIKERS' : '3:00 MATCH';
  ctx.fillText(stateLabel, VIEW.w / 2, 50);
  // Controls hint, bottom of the screen.
  ctx.fillStyle = 'rgba(244,246,240,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows move · K sprint · SPACE pass · J hold to shoot · click pass · right-click shoot · P pause · M mute', VIEW.w / 2, VIEW.h - 12);
  // Last event, bottom-left above the hint.
  if (world.events.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(244,246,240,0.85)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(world.events[world.events.length - 1], 16, VIEW.h - 34);
  }
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const { text, sub, color } = world.banner;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(10,16,12,0.72)';
  ctx.fillRect(0, 300, VIEW.w, 150);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color || COLORS.accent;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(text, VIEW.w / 2, 352);
  if (sub) {
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(sub, VIEW.w / 2, 414);
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,18,12,0.78)';
  ctx.fillRect(0, 64, VIEW.w, VIEW.h - 64);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('STREET STRIKERS', VIEW.w / 2, 250);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('5-a-side street soccer — first to the final whistle wins', VIEW.w / 2, 318);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3d4';
  ctx.fillText('Ember FC  vs  Harbour City', VIEW.w / 2, 368);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · K sprint · SPACE pass · J hold to shoot', VIEW.w / 2, 430);
  ctx.fillText('Mouse click passes toward the pointer · right-click shoots toward it', VIEW.w / 2, 458);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 26px system-ui, sans-serif';
  const blink = Math.sin(world.animTime * 4) > -0.2;
  if (blink) ctx.fillText('Press ENTER to kick off', VIEW.w / 2, 530);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(8,18,12,0.8)';
  ctx.fillRect(0, 64, VIEW.w, VIEW.h - 64);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.w / 2, 260);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.fillText(`${world.score.home} — ${world.score.away}`, VIEW.w / 2, 360);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 26px system-ui, sans-serif';
  const result =
    world.score.home > world.score.away
      ? 'Ember FC take the street!'
      : world.score.away > world.score.home
        ? 'Harbour City take the street!'
        : 'All square — a street classic.';
  ctx.fillText(result, VIEW.w / 2, 452);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 22px system-ui, sans-serif';
  if (Math.sin(world.animTime * 4) > -0.2) ctx.fillText('Press R to play again', VIEW.w / 2, 520);
}

export function render(ctx, world) {
  ctx.save();
  if (world.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawPitch(ctx);
  drawGoals(ctx);
  drawCrowd(ctx, world);
  // Ball under the players, then players, then particles.
  if (world.state !== 'title') drawBall(ctx, world);
  for (const p of world.players) drawPlayer(ctx, world, p);
  drawParticles(ctx, world);
  ctx.restore();
  drawHUD(ctx, world);
  drawBanner(ctx, world);
  if (world.state === 'title') drawTitle(ctx, world);
  if (world.state === 'fulltime') drawFullTime(ctx, world);
}
