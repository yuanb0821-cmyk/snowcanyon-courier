// Heads-up display: quest card, mode line, banner announcements and the
// round minimap showing every landmark, the route and the courier.
import { PLACES, WORLD, groundHeight } from './terrain.js';

const el = id => document.getElementById(id);

export function showBanner(text, sub = '') {
  const b = el('banner');
  b.innerHTML = `${text}<small>${sub}</small>`;
  b.style.opacity = '1';
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => { b.style.opacity = '0'; }, 3400);
}

export function updateQuest(run, pos, modeLabel) {
  el('questText').textContent = run.finished ? 'Route complete · 全部送达' : run.prompt();
  const t = run.target;
  const d = Math.round(Math.hypot(pos.x - t.x, pos.z - t.z));
  el('questDist').textContent = run.finished ? run.scoreLine() : `${d} m to ${t.name} · follow the golden pillar`;
  el('mode').textContent = modeLabel;
  el('score').textContent = run.scoreLine();
}

export function drawMinimap(pos, heading, targetKey) {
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
  // Landmarks with labels; the target pulses gold.
  ctx.textAlign = 'center'; ctx.font = 'bold 17px Georgia';
  for (const [key, p] of Object.entries(PLACES)) {
    const px = half + p.x * scale, py = half + p.z * scale;
    ctx.fillStyle = key === targetKey ? '#ffd24a' : '#fff3da';
    ctx.beginPath(); ctx.arc(px, py, key === targetKey ? 9 : 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,247,232,0.95)';
    ctx.fillText(p.cn, px, py - 13);
  }
  // Courier arrow.
  const cx = half + pos.x * scale, cy = half + pos.z * scale;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-heading + Math.PI);
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
}
