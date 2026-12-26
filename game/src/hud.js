// Heads-up display: quest card (step, phase, bearing arrow, distance,
// live leg timer + grade pace, progress dots), mode line, banner
// announcements and the round minimap showing every landmark, the
// dashed route to the target and the courier.
import { PLACES, WORLD, groundHeight } from './terrain.js';
import { formatTime, parSeconds } from './quests.js';

const el = id => document.getElementById(id);

export function showBanner(text, sub = '', ms = 3800) {
  const b = el('banner');
  b.innerHTML = `${text}<small>${sub}</small>`;
  b.style.opacity = '1';
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => { b.style.opacity = '0'; }, ms);
}

const ARROWS = ['⬆', '⬈', '➡', '⬊', '⬇', '⬋', '⬅', '⬉'];
export function bearingArrow(rel) {
  const idx = ((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8;
  return ARROWS[idx];
}

export function updateQuest(run, pos, modeLabel, nowSeconds = 0, camYaw = 0, eggsLabel = '') {
  const label = el('questLabel'), text = el('questText'),
    dist = el('questDist'), meta = el('questMeta');
  if (run.finished) {
    label.textContent = 'ROUTE COMPLETE · 全部送达';
    text.textContent = '雪峡的灯都亮了 · 按 R 再跑一趟';
    dist.textContent = run.scoreLine();
    meta.textContent = run.progressDots();
  } else {
    const c = run.current;
    label.textContent = run.phase === 'pickup'
      ? `取件 PICK UP · ${run.stepLabel}` : `送达 DELIVER · ${run.stepLabel}`;
    text.textContent = run.prompt();
    const d = Math.round(run.distanceTo(pos));
    const arrow = bearingArrow(run.relativeBearing(pos, camYaw));
    const elapsed = run.legElapsed(nowSeconds);
    const clock = elapsed === null
      ? `目标 ${formatTime(parSeconds(run.leg))} 内送达拿 S`
      : `⏱ ${formatTime(elapsed)} · 当前节奏 ${run.liveGrade(nowSeconds)} 级`;
    dist.textContent = `${arrow} ${d} m · ${PLACES[c.from].cn} → ${PLACES[c.to].cn}`;
    meta.textContent = `${run.progressDots()}　${clock}`;
  }
  el('mode').textContent = modeLabel;
  el('score').textContent = run.scoreLine();
  el('eggs').textContent = eggsLabel;
}

export function drawMinimap(pos, heading, targetKey, nowSeconds = 0, sideObjective = null) {
  const cv = el('minimap'), ctx = cv.getContext('2d');
  const S = cv.width, half = S / 2, scale = S / WORLD;
  ctx.clearRect(0, 0, S, S);
  // Snow shading sampled from the same height field as the world.
  const cell = 14;
  for (let py = 0; py < S; py += cell) {
    for (let px = 0; px < S; px += cell) {
      const wx = (px - half) / scale, wz = (py - half) / scale;
      const h = groundHeight(wx, wz);
      const t = Math.max(0, Math.min(1, (h + 12) / 120));
      ctx.fillStyle = `rgb(${52 + t * 150},${66 + t * 140},${110 + t * 130})`;
      ctx.fillRect(px, py, cell, cell);
    }
  }
  // The canyon river.
  ctx.strokeStyle = 'rgba(140,210,240,0.85)'; ctx.lineWidth = 5; ctx.beginPath();
  for (let z = -WORLD / 2; z <= WORLD / 2; z += 24) {
    const x = -40 + 55 * Math.sin(z * 0.006);
    const px = half + x * scale, py = half + z * scale;
    z === -WORLD / 2 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Dashed route line from the courier to the current target.
  const tp = PLACES[targetKey];
  if (tp) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,210,74,0.9)'; ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]); ctx.lineDashOffset = -nowSeconds * 26;
    ctx.beginPath();
    ctx.moveTo(half + pos.x * scale, half + pos.z * scale);
    ctx.lineTo(half + tp.x * scale, half + tp.z * scale);
    ctx.stroke();
    ctx.restore();
  }
  // Landmarks with labels; the target pulses gold with an expanding ring.
  ctx.textAlign = 'center'; ctx.font = 'bold 17px Georgia';
  for (const [key, p] of Object.entries(PLACES)) {
    const px = half + p.x * scale, py = half + p.z * scale;
    if (key === targetKey) {
      const pulse = (nowSeconds * 0.9) % 1;
      ctx.strokeStyle = `rgba(255,210,74,${0.85 * (1 - pulse)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px, py, 11 + pulse * 17, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = key === targetKey ? '#ffd24a' : '#fff3da';
    ctx.beginPath(); ctx.arc(px, py, key === targetKey ? 9 : 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,247,232,0.95)';
    ctx.fillText(p.cn, px, py - 13);
  }
  // Side-quest objective: pulsing violet diamond.
  if (sideObjective) {
    const px = half + sideObjective.x * scale, py = half + sideObjective.z * scale;
    const pulse = 1 + 0.25 * Math.sin(nowSeconds * 4);
    ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#c89bff';
    const r = 8 * pulse; ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.42, r * 1.42);
    ctx.restore();
  }
  // Courier arrow.
  const cx = half + pos.x * scale, cy = half + pos.z * scale;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-heading + Math.PI);
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
}
