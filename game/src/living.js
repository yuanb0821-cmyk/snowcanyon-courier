// Living-world layer: villagers with side quests and dialogue, glider
// thermal updrafts, a hot-spring soak, and the achievement codex.
// Pure logic (quest states, thermal lift, soak buff, codex entries) is
// exported for headless tests; meshes are built alongside.
import * as THREE from 'three';
import { groundHeight, seededRandom } from './terrain.js';
import { softDiscTexture } from './sky.js';

// ------------------------------------------------------------ villagers
// Four residents, each with a side quest: talk (E) -> fetch / visit ->
// return -> reward. Dialogue is written in character, bilingual flavour.
export const VILLAGERS = [
  {
    id: 'granny', name: '村长婆婆', en: 'Elder Maja', x: 138, z: 196,
    coat: 0x8e3b5e, hat: 0xf2e3c8, scarf: 0xffd98a,
    quest: 'lost-lantern', item: '走失的灯笼', itemAt: { x: 96, z: 262 },
    greet: ['哎呀，信使丫头。风把我挂在村口的灯笼吹跑了，',
      '那是老头子留下的，灯芯里还藏着他写的字。',
      '往南边雪原找找，夜里它会自己发光。'],
    remind: ['灯笼往南边雪原去了，夜里看光找。'],
    thanks: ['就是它！你看，灯芯上的字还在……',
      '“天黑别怕，灯亮着呢。” 拿着这包姜糖，路上暖手。'],
    reward: '姜糖暖手 · 速度祝福 20 秒',
  },
  {
    id: 'fisher', name: '冰钓翁', en: 'Old Pike', x: -176, z: 104,
    coat: 0x2e5e6e, hat: 0xd8b36a, scarf: 0xe86a4a,
    quest: 'golden-fish', item: '冰下金鱼影', itemAt: { x: -224, z: 76 },
    greet: ['嘘——冰下面有条金色的大家伙，游了三十年了。',
      '你滑到湖西边那片发光的冰裂上，替我看它一眼，',
      '回来告诉我它还在不在，我就安心收竿了。'],
    remind: ['湖西边，发光冰裂那儿。轻点，别吓着它。'],
    thanks: ['还在啊……好，好。那我再钓三十年。',
      '这壶热鱼汤你带上，雪地里喝一口，浑身是劲。'],
    reward: '热鱼汤 · 速度祝福 20 秒',
  },
  {
    id: 'mechanic', name: '缆车检修员', en: 'Tova the Tinkerer', x: 198, z: -44,
    coat: 0xb2602e, hat: 0x4a6e8e, scarf: 0x8ff5dd,
    quest: 'spare-gear', item: '备用齿轮', itemAt: { x: 252, z: -118 },
    greet: ['缆车三号轮的齿轮崩了个齿，今晚怕是要停运。',
      '备用齿轮在东南边检修棚的雪堆里，我走不开，',
      '你脚程快，帮我取回来，我请你坐一趟免费的！'],
    remind: ['东南边检修棚，雪堆里埋着。齿轮沉，慢点骑。'],
    thanks: ['就是这个齿数！咔哒——装上了，缆车今晚照常转。',
      '说好的，免费乘车券，还有这罐机油味的……咳，热可可。'],
    reward: '热可可 · 速度祝福 20 秒',
  },
  {
    id: 'keeper-spring', name: '守汤人', en: 'Yuna of the Spring', x: 300, z: 142,
    coat: 0x3e7e5e, hat: 0xc23b2a, scarf: 0xfff2d8,
    quest: 'spring-herb', item: '雪莲草', itemAt: { x: 356, z: 58 },
    greet: ['温泉的水今晚格外烫，是极光在底下烧的。',
      '只差一味雪莲草，泡下去能治一路的冻伤。',
      '东边高坡的石缝里有，采一株回来，我给你留最好的池子。'],
    remind: ['东边高坡，石缝里的雪莲草，白花紫芯。'],
    thanks: ['就是它。来，池子给你留好了，水温正好。',
      '泡一会儿再走，雪峡的夜，冻不着泡过温泉的人。'],
    reward: '雪莲温泉 · 速度祝福 25 秒',
  },
];
export const TALK_RADIUS = 14;
export const ITEM_RADIUS = 12;

export class SideQuests {
  constructor() {
    this.state = new Map(VILLAGERS.map(v => [v.id, 'idle'])); // idle|active|fetched|done
    this.blessingUntil = -1;
  }
  get doneCount() { return [...this.state.values()].filter(s => s === 'done').length; }
  nearestVillager(pos) {
    let best = null, bd = TALK_RADIUS;
    for (const v of VILLAGERS) {
      const d = Math.hypot(pos.x - v.x, pos.z - v.z);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  // Talk to a villager: returns { villager, lines, event } where event is
  // 'accept' | 'remind' | 'complete' | 'chat'.
  talk(pos, now = 0) {
    const v = this.nearestVillager(pos);
    if (!v) return null;
    const s = this.state.get(v.id);
    if (s === 'idle') {
      this.state.set(v.id, 'active');
      return { villager: v, lines: v.greet, event: 'accept' };
    }
    if (s === 'active') return { villager: v, lines: v.remind, event: 'remind' };
    if (s === 'fetched') {
      this.state.set(v.id, 'done');
      this.blessingUntil = now + 20;
      return { villager: v, lines: v.thanks, event: 'complete' };
    }
    return { villager: v, lines: ['雪峡的夜真好看，路上小心。'], event: 'chat' };
  }
  // Walk over a quest item while its quest is active.
  update(pos) {
    for (const v of VILLAGERS) {
      if (this.state.get(v.id) !== 'active') continue;
      if (Math.hypot(pos.x - v.itemAt.x, pos.z - v.itemAt.z) < ITEM_RADIUS) {
        this.state.set(v.id, 'fetched');
        return { type: 'fetched', villager: v };
      }
    }
    return null;
  }
  // Objective marker for HUD/minimap: item while fetching, villager to return.
  objective() {
    for (const v of VILLAGERS) {
      const s = this.state.get(v.id);
      if (s === 'active') return { x: v.itemAt.x, z: v.itemAt.z, label: `支线 · 找${v.item}` };
      if (s === 'fetched') return { x: v.x, z: v.z, label: `支线 · 回${v.name}处` };
    }
    return null;
  }
  blessingScale(now) { return now < this.blessingUntil ? 1.3 : 1; }
  label() { return `💬 支线 ${this.doneCount}/${VILLAGERS.length}`; }
}

// ------------------------------------------------------------ thermals
// Rising warm-air columns the glider can ride: canyon, lake shore,
// waterfall mist, grotto steam, lighthouse slope.
export const THERMALS = [
  { x: -40, z: 30, r: 26, name: '峡谷暖流' },
  { x: -150, z: 160, r: 24, name: '湖畔上升气流' },
  { x: -70, z: -120, r: 24, name: '瀑布水雾柱' },
  { x: 312, z: 122, r: 26, name: '温泉蒸汽柱' },
  { x: -210, z: -240, r: 28, name: '灯塔坡面风' },
  { x: 150, z: 150, r: 22, name: '村庄炊烟柱' },
];
// Lift (m/s added to vy) at a position; 0 outside / on the ground.
export function thermalLift(pos, mode) {
  if (mode !== 'glide') return 0;
  let lift = 0;
  for (const t of THERMALS) {
    const d = Math.hypot(pos.x - t.x, pos.z - t.z);
    if (d < t.r) lift = Math.max(lift, 15 * (1 - d / t.r) + 5);
  }
  return lift;
}
export function inThermal(pos, mode) { return thermalLift(pos, mode) > 0; }

// ------------------------------------------------------------ hot spring
export const POOLS = [
  { x: 312, z: 124, r: 13 }, { x: 332, z: 136, r: 8.5 }, { x: 296, z: 106, r: 7 },
];
export class SpringSoak {
  constructor() { this.until = -1; this.soaks = 0; this.lastAt = -99; }
  nearPool(pos) {
    return POOLS.some(p => Math.hypot(pos.x - p.x, pos.z - p.z) < p.r + 5);
  }
  // Soak: 25s warm speed buff; 30s cooldown between soaks.
  soak(pos, now) {
    if (!this.nearPool(pos) || now - this.lastAt < 30) return null;
    this.lastAt = now; this.until = now + 25; this.soaks++;
    return { type: 'soak', seconds: 25, count: this.soaks };
  }
  scale(now) { return now < this.until ? 1.35 : 1; }
  label(now) { return now < this.until ? '♨ 温泉暖身中' : ''; }
}

// ------------------------------------------------------------ codex
// Achievement codex entries from live stats; pure for tests.
export function buildCodex(s) {
  const e = (icon, name, desc, cur, goal) => ({
    icon, name, desc, cur: Math.min(cur, goal), goal, done: cur >= goal,
  });
  return [
    e('📮', '雪峡邮路', '完成五程送信链', s.legsDone, 5),
    e('◎', '星环竞速', '穿环完赛（最佳 ' + (s.raceBest ? s.raceBest.toFixed(0) + 's' : '—') + '）',
      s.raceBest ? 1 : 0, 1),
    e('✦', '极光碎片', '收集藏在六区域的碎片', s.shards, 12),
    e('🥚', '彩蛋猎人', '发现世界里的彩蛋', s.eggs, 5),
    e('💬', '雪峡邻里', '完成村民支线任务', s.sideDone, 4),
    e('🦌', '驯鹿之友', '投喂驯鹿群', s.deerFed, 6),
    e('♨', '温泉客', '在冰洞温泉泡一次汤', s.soaks, 1),
    e('🪂', '乘风而行', '乘气流柱爬升一次', s.thermalRides, 1),
    e('🎣', '冰湖钓手', '集齐五种鱼（极光鲑最难）', s.fishSpecies ?? 0, 5),
    e('✉', '雪峡故事', '找回六封遗失的信', s.letters ?? 0, 6),
    e('🌌', '极光爆发', '亲历一次极光爆发与流星雨', s.storms ?? 0, 1),
  ];
}
export function codexSummary(entries) {
  const done = entries.filter(x => x.done).length;
  return `📖 图鉴 ${done}/${entries.length}`;
}

// ------------------------------------------------------------ meshes
function nameSprite(text, color = '#ffe9b8') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = '600 30px Georgia, serif'; g.textAlign = 'center';
  g.shadowColor = 'rgba(8,8,32,.9)'; g.shadowBlur = 7;
  g.fillStyle = color; g.fillText(text, 128, 42);
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(5.6, 1.4, 1);
  return sp;
}

export function buildVillagers(scene) {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xf2c49b, roughness: 0.75 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2c2438, roughness: 0.9 });
  const figures = [];
  for (const v of VILLAGERS) {
    const g = new THREE.Group();
    const y = groundHeight(v.x, v.z);
    g.position.set(v.x, y, v.z);
    const coat = new THREE.MeshStandardMaterial({ color: v.coat, roughness: 0.85 });
    const hatM = new THREE.MeshStandardMaterial({ color: v.hat, roughness: 0.8 });
    const scarfM = new THREE.MeshStandardMaterial({ color: v.scarf, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.45, 3.4, 10), coat);
    body.position.y = 1.9; body.castShadow = true;
    const belt = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.14, 8, 18), dark);
    belt.rotation.x = Math.PI / 2; belt.position.y = 2.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.92, 18, 14), skin);
    head.position.y = 4.35; head.castShadow = true;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.5, 12), hatM);
    hat.position.y = 5.35;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), scarfM);
    pom.position.y = 6.15;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.3, 10, 18), scarfM);
    scarf.rotation.x = Math.PI / 2; scarf.position.y = 3.85;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xe88a6a, roughness: 0.7 }));
    nose.position.set(0, 4.3, 0.9);
    const arms = [];
    for (const sx of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(sx * 1.05, 3.35, 0);
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 2.2, 8), coat);
      limb.position.y = -1.05; limb.castShadow = true;
      const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), scarfM);
      mitten.position.y = -2.25;
      arm.add(limb, mitten); arm.rotation.z = sx * 0.32;
      arms.push(arm); g.add(arm);
    }
    // Warm lantern in hand + glow, so villagers read at dusk.
    const lantern = new THREE.Group(); lantern.position.set(1.7, 1.5, 0.4);
    const lampBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xffc46a, emissive: 0xff9a2e, emissiveIntensity: 1.6 }));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softDiscTexture(), color: 0xffb45e, transparent: true, opacity: 0.55,
      depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(5.5, 5.5, 1);
    lantern.add(lampBox, glow); g.add(lantern);
    const name = nameSprite(`${v.name} · ${v.en}`);
    name.position.y = 7.4; g.add(name);
    const mark = nameSprite('！', '#ffd98a');
    mark.scale.set(1.9, 1.9, 1); mark.position.y = 9.3; g.add(mark);
    g.add(body, belt, head, hat, pom, scarf, nose);
    root.add(g);
    figures.push({ v, group: g, arms, mark, lantern, baseY: y });
  }
  // Quest items: small glowing props at their hiding spots.
  const items = [];
  for (const v of VILLAGERS) {
    const g = new THREE.Group();
    const y = groundHeight(v.itemAt.x, v.itemAt.z);
    g.position.set(v.itemAt.x, y, v.itemAt.z);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.85),
      new THREE.MeshStandardMaterial({
        color: 0xffd98a, emissive: 0xffaa33, emissiveIntensity: 1.5,
        roughness: 0.2, flatShading: true }));
    core.position.y = 2.2; core.scale.y = 1.5;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.1, 26, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffd98a, transparent: true, opacity: 0.16,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.position.y = 13;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softDiscTexture(), color: 0xffc46a, transparent: true, opacity: 0.6,
      depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(7, 7, 1); glow.position.y = 2.2;
    g.add(core, beam, glow); g.visible = false;
    root.add(g);
    items.push({ v, group: g, core });
  }
  scene.add(root);
  return { figures, items };
}

export function animateVillagers(built, quests, t, playerPos) {
  for (const f of built.figures) {
    const s = quests.state.get(f.v.id);
    f.mark.visible = s === 'idle' || s === 'fetched';
    f.mark.position.y = 9.3 + Math.sin(t * 3.2 + f.v.x) * 0.35;
    f.group.position.y = f.baseY + Math.abs(Math.sin(t * 2.2 + f.v.z)) * 0.14;
    f.arms[0].rotation.x = Math.sin(t * 1.8 + f.v.x) * 0.16;
    f.arms[1].rotation.x = -Math.sin(t * 1.8 + f.v.x) * 0.16;
    f.lantern.rotation.z = Math.sin(t * 2.4 + f.v.z) * 0.14;
    if (playerPos) { // face the courier when she is near
      const d = Math.hypot(playerPos.x - f.v.x, playerPos.z - f.v.z);
      if (d < 60) {
        const want = Math.atan2(playerPos.x - f.v.x, playerPos.z - f.v.z);
        let diff = want - f.group.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        f.group.rotation.y += diff * 0.06;
      }
    }
  }
  for (const it of built.items) {
    it.group.visible = quests.state.get(it.v.id) === 'active';
    it.core.rotation.y = t * 1.6;
    it.core.position.y = 2.2 + Math.sin(t * 2.4) * 0.35;
  }
}

// Thermal columns: translucent spiralling particle ribbons.
export function buildThermals(scene) {
  const root = new THREE.Group();
  const cols = [];
  const rand = seededRandom(777);
  for (const th of THERMALS) {
    const baseY = groundHeight(th.x, th.z);
    const g = new THREE.Group(); g.position.set(th.x, baseY, th.z);
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(th.r * 0.55, th.r * 0.8, 120, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x9ff5dd, transparent: true, opacity: 0.055,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    tube.position.y = 60; g.add(tube);
    const N = 130;
    const pos = new Float32Array(N * 3);
    const seeds = [];
    for (let i = 0; i < N; i++) seeds.push({ a: rand() * Math.PI * 2, h: rand(), r: 0.25 + rand() * 0.65 });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xc8fff0, size: 1.5, transparent: true, opacity: 0.75,
      depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(pts);
    root.add(g);
    cols.push({ th, pts, seeds, tube });
  }
  scene.add(root);
  return cols;
}
export function animateThermals(cols, t) {
  for (const c of cols) {
    const attr = c.pts.geometry.attributes.position;
    for (let i = 0; i < c.seeds.length; i++) {
      const s = c.seeds[i];
      const h = (s.h + t * 0.055) % 1;
      const a = s.a + t * 0.9 + h * 5.2;
      const r = c.th.r * s.r * (0.55 + h * 0.5);
      attr.setXYZ(i, Math.cos(a) * r, h * 118 + 2, Math.sin(a) * r);
    }
    attr.needsUpdate = true;
    c.tube.material.opacity = 0.04 + 0.025 * Math.sin(t * 1.4 + c.th.x);
  }
}
