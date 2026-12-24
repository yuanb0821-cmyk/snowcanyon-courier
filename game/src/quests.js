// The delivery route: a chain of letters between the five landmarks,
// each timed and graded, unlocking the next leg of the canyon.
import { PLACES } from './terrain.js';

export const ROUTE = [
  { from: 'village',    to: 'lake',       item: 'a parcel of lamp oil',   cn: '一包灯油' },
  { from: 'lake',       to: 'waterfall',  item: 'a letter sealed in wax', cn: '一封火漆信' },
  { from: 'waterfall',  to: 'cable',      item: 'a box of clock gears',   cn: '一盒钟表齿轮' },
  { from: 'cable',      to: 'lighthouse', item: 'the aurora almanac',     cn: '极光年鉴' },
  { from: 'lighthouse', to: 'village',    item: 'the lighthouse reply',   cn: '灯塔的回信' },
];

export function gradeFor(seconds, distance) {
  const par = distance / 26; // a brisk snowmobile run
  if (seconds <= par) return 'S';
  if (seconds <= par * 1.5) return 'A';
  if (seconds <= par * 2.2) return 'B';
  return 'C';
}

export class DeliveryRun {
  constructor() {
    this.leg = 0;
    this.phase = 'pickup'; // pickup at ROUTE[leg].from, then deliver to .to
    this.legStartedAt = 0;
    this.results = [];
    this.finished = false;
  }
  get current() { return ROUTE[Math.min(this.leg, ROUTE.length - 1)]; }
  get targetKey() { return this.phase === 'pickup' ? this.current.from : this.current.to; }
  get target() { return PLACES[this.targetKey]; }
  prompt() {
    const c = this.current;
    return this.phase === 'pickup'
      ? `Collect ${c.item} at ${PLACES[c.from].name} ${PLACES[c.from].cn}`
      : `Deliver ${c.item} to ${PLACES[c.to].name} ${PLACES[c.to].cn}`;
  }
  // Returns an event string when the courier reaches the target, else null.
  update(pos, nowSeconds) {
    if (this.finished) return null;
    const t = this.target;
    if (Math.hypot(pos.x - t.x, pos.z - t.z) > 17) return null;
    if (this.phase === 'pickup') {
      this.phase = 'deliver';
      this.legStartedAt = nowSeconds;
      return `Collected ${this.current.item} — ride on!`;
    }
    const from = PLACES[this.current.from], to = PLACES[this.current.to];
    const distance = Math.hypot(to.x - from.x, to.z - from.z);
    const seconds = Math.max(1, nowSeconds - this.legStartedAt);
    const grade = gradeFor(seconds, distance);
    this.results.push({ leg: this.leg, seconds: Math.round(seconds), grade });
    const done = this.current;
    this.leg += 1;
    this.phase = 'pickup';
    if (this.leg >= ROUTE.length) {
      this.finished = true;
      return `All deliveries complete — the canyon glows tonight!`;
    }
    return `Delivered to ${PLACES[done.to].name} · grade ${grade} · ${Math.round(seconds)}s`;
  }
  scoreLine() {
    if (!this.results.length) return 'No deliveries yet — the post bag is light.';
    const parts = this.results.map(r => `#${r.leg + 1} ${r.grade} (${r.seconds}s)`);
    return `Deliveries: ${parts.join(' · ')}`;
  }
}
