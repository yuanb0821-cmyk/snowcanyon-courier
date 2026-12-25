// The delivery route: a chain of letters between the five landmarks,
// each timed and graded, unlocking the next leg of the canyon. The run
// is a small explicit state machine (pickup -> deliver -> ... -> done)
// that emits structured events so the HUD can narrate every transition:
// who handed over what, where it goes next, how the leg graded, and how
// the whole evening scored. No dead ends: arrival is forgiving, there is
// no fail timer (slow legs just grade lower), and the route can restart.
import { PLACES } from './terrain.js';

export const ROUTE = [
  { from: 'village',    to: 'lake',       item: 'a parcel of lamp oil',   cn: '一包灯油' },
  { from: 'lake',       to: 'waterfall',  item: 'a letter sealed in wax', cn: '一封火漆信' },
  { from: 'waterfall',  to: 'cable',      item: 'a box of clock gears',   cn: '一盒钟表齿轮' },
  { from: 'cable',      to: 'lighthouse', item: 'the aurora almanac',     cn: '极光年鉴' },
  { from: 'lighthouse', to: 'village',    item: 'the lighthouse reply',   cn: '灯塔的回信' },
];

// Keeper voices: a hand-over line at pickup and a thank-you at delivery,
// so every stop feels like meeting someone, not touching a trigger.
export const KEEPER_LINES = {
  village:   { pickup: '“灯油给冰湖的守夜人，路上当心薄冰。”', deliver: '“回信到了！今晚的极光，村里都看得见。”' },
  lake:      { pickup: '“这封火漆信送去瀑布峡谷，别让水汽打湿。”', deliver: '“灯油来了，冰湖的灯今晚能亮一整夜。”' },
  waterfall: { pickup: '“齿轮送到缆车站，缆车就等它开动。”', deliver: '“信收到了，火漆完好，你跑得真稳。”' },
  cable:     { pickup: '“极光年鉴送上灯塔，今晚正好用得上。”', deliver: '“齿轮到了！缆车马上就能转起来。”' },
  lighthouse:{ pickup: '“把回信带回村里，替我向大家问好。”', deliver: '“年鉴送到，今晚的极光预报有着落了。”' },
};

export const ARRIVE_RADIUS = 22; // generous: the keeper waves you in

export function legDistance(leg) {
  const a = PLACES[ROUTE[leg].from], b = PLACES[ROUTE[leg].to];
  return Math.hypot(b.x - a.x, b.z - a.z);
}
export function parSeconds(leg) {
  return legDistance(leg) / 26; // a brisk snowmobile run
}
export function gradeFor(seconds, distance) {
  const par = distance / 26;
  if (seconds <= par) return 'S';
  if (seconds <= par * 1.5) return 'A';
  if (seconds <= par * 2.2) return 'B';
  return 'C';
}
const GRADE_POINTS = { S: 4, A: 3, B: 2, C: 1 };
export function overallGrade(results) {
  if (!results.length) return null;
  const avg = results.reduce((s, r) => s + GRADE_POINTS[r.grade], 0) / results.length;
  return avg >= 3.6 ? 'S' : avg >= 2.8 ? 'A' : avg >= 1.9 ? 'B' : 'C';
}
export function formatTime(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export class DeliveryRun {
  constructor() { this.reset(); }
  reset() {
    this.leg = 0;
    this.phase = 'pickup'; // pickup at ROUTE[leg].from, then deliver to .to
    this.legStartedAt = null; // set on pickup; null while collecting
    this.results = [];
    this.finished = false;
    this.startedAt = null;
    this.finishedAt = null;
    this.pickupReadyAt = 0; // brief pause after a delivery banner
  }
  get current() { return ROUTE[Math.min(this.leg, ROUTE.length - 1)]; }
  get targetKey() { return this.phase === 'pickup' ? this.current.from : this.current.to; }
  get target() { return PLACES[this.targetKey]; }
  get stepLabel() { return `第 ${Math.min(this.leg + 1, ROUTE.length)} / ${ROUTE.length} 程`; }
  // Progress dots for the HUD: done legs filled, current leg ringed.
  progressDots() {
    return ROUTE.map((_, i) =>
      this.finished || i < this.leg ? '●' : i === this.leg ? '◎' : '○').join(' ');
  }
  prompt() {
    const c = this.current;
    return this.phase === 'pickup'
      ? `去 ${PLACES[c.from].cn} 取${c.cn} · Collect ${c.item}`
      : `把${c.cn}送到 ${PLACES[c.to].cn} · Deliver to ${PLACES[c.to].name}`;
  }
  // Live leg clock for the HUD; null before pickup.
  legElapsed(nowSeconds) {
    return this.legStartedAt === null ? null : Math.max(0, nowSeconds - this.legStartedAt);
  }
  // Grade the courier would get if she arrived right now (live feedback).
  liveGrade(nowSeconds) {
    const e = this.legElapsed(nowSeconds);
    return e === null ? null : gradeFor(Math.max(1, e), legDistance(this.leg));
  }
  distanceTo(pos) {
    const t = this.target;
    return Math.hypot(pos.x - t.x, pos.z - t.z);
  }
  // Bearing to target relative to camera yaw, for the HUD arrow.
  // 0 = straight ahead of the view, positive = to the right.
  relativeBearing(pos, camYaw) {
    const t = this.target;
    const world = Math.atan2(t.x - pos.x, t.z - pos.z);
    // Camera looks along -camDir; heading angle of view forward:
    const view = Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw));
    let d = view - world; // screen-right is positive
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  // Guidance band so a lost courier always knows how close she is.
  hint(pos) {
    const d = this.distanceTo(pos);
    if (this.finished) return '全部送达 · 按 R 再跑一趟';
    if (d <= ARRIVE_RADIUS) return '到了！';
    if (d < 70) return '就在前面 · almost there';
    if (d < 180) return '跟着金色光柱走 · follow the pillar';
    return '看小地图金点 · check the golden dot';
  }
  // Suggested travel mode for the leg ahead (long legs want wheels/wings).
  suggestedMode() {
    const d = legDistance(this.leg);
    if (this.current.to === 'lighthouse') return 'glide';
    return d > 300 ? 'snowmobile' : null;
  }
  // Advance the state machine. Returns a structured event on arrival:
  // {type:'pickup'|'deliver'|'finish', ...} or null while travelling.
  update(pos, nowSeconds) {
    if (this.finished) return null;
    if (this.startedAt === null) this.startedAt = nowSeconds;
    if (this.distanceTo(pos) > ARRIVE_RADIUS) return null;
    if (this.phase === 'pickup' && nowSeconds < this.pickupReadyAt) return null;
    const c = this.current;
    if (this.phase === 'pickup') {
      this.phase = 'deliver';
      this.legStartedAt = nowSeconds;
      return {
        type: 'pickup', leg: this.leg, item: c.item, cn: c.cn,
        from: c.from, to: c.to, keeperLine: KEEPER_LINES[c.from].pickup,
        par: parSeconds(this.leg), suggestedMode: this.suggestedMode(),
        title: `已取件 · ${c.cn}`,
        sub: `${KEEPER_LINES[c.from].pickup} → 送往 ${PLACES[c.to].cn}`,
      };
    }
    const seconds = Math.max(1, nowSeconds - (this.legStartedAt ?? nowSeconds));
    const grade = gradeFor(seconds, legDistance(this.leg));
    this.results.push({ leg: this.leg, seconds: Math.round(seconds), grade });
    const done = c;
    this.leg += 1;
    this.phase = 'pickup';
    this.legStartedAt = null;
    this.pickupReadyAt = nowSeconds + 1.4; // let the thank-you land first
    if (this.leg >= ROUTE.length) {
      this.finished = true;
      this.finishedAt = nowSeconds;
      return {
        type: 'finish', leg: done, grade, seconds: Math.round(seconds),
        keeperLine: KEEPER_LINES[done.to].deliver,
        overall: overallGrade(this.results),
        totalSeconds: Math.round(this.results.reduce((s, r) => s + r.seconds, 0)),
        title: '全部送达 · 雪峡今晚亮起来了',
        sub: `${KEEPER_LINES[done.to].deliver}`,
      };
    }
    return {
      type: 'deliver', leg: this.leg - 1, grade, seconds: Math.round(seconds),
      to: done.to, keeperLine: KEEPER_LINES[done.to].deliver,
      next: this.current,
      title: `送达 ${PLACES[done.to].cn} · ${grade} 级 · ${formatTime(seconds)}`,
      sub: `${KEEPER_LINES[done.to].deliver} 下一程：去 ${PLACES[this.current.from].cn} 取${this.current.cn}`,
    };
  }
  scoreLine() {
    if (!this.results.length) return '邮包还空着 · the post bag is light';
    const parts = this.results.map(r => `#${r.leg + 1} ${r.grade} ${formatTime(r.seconds)}`);
    const total = this.results.reduce((s, r) => s + r.seconds, 0);
    return this.finished
      ? `${parts.join(' · ')} · 总评 ${overallGrade(this.results)} · 共 ${formatTime(total)}`
      : parts.join(' · ');
  }
}
