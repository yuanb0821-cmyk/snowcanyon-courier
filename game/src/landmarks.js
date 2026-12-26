// The five delivery landmarks of Snowcanyon plus the living detail around
// them: log cabins with gabled snow roofs, framed glowing windows, chimney
// smoke, lanterns, fences and a snowman in Ember Village; a cracked mirror
// ice lake; a shader waterfall with mist; a lattice cable tower with
// gondolas; a striped lighthouse with a soft volumetric beam; a three-tier
// instanced pine forest with rocks and bushes; and the golden guide pillar.
import * as THREE from 'three';
import { PLACES, groundHeight, seededRandom } from './terrain.js';
import { softDiscTexture } from './sky.js';
import { buildFace, buildArm, buildLeg, PAL } from './player.js';

const darkWood = new THREE.MeshStandardMaterial({ color: 0x4a3120, roughness: 0.95 });
const roofSnow = new THREE.MeshStandardMaterial({ color: 0xf1ead9, roughness: 0.88 });
const roofWood = new THREE.MeshStandardMaterial({ color: 0x5d3d28, roughness: 0.92 });
const stone = new THREE.MeshStandardMaterial({ color: 0x6a6e82, roughness: 0.95, flatShading: true });
const windowGlow = new THREE.MeshBasicMaterial({ color: 0xffc46b });
const windowWarm = new THREE.MeshBasicMaterial({ color: 0xffa64d });
const redPaint = new THREE.MeshStandardMaterial({ color: 0xb23a30, roughness: 0.68 });
const whitePaint = new THREE.MeshStandardMaterial({ color: 0xeae3d3, roughness: 0.72 });

// Solid footprints for collision (see collision.js). Everything the
// courier must not walk through registers here as it is built.
const colliders = [];
function addCircle(x, z, r, top) { colliders.push({ type: 'circle', x, z, r, top }); }
function addObb(x, z, hw, hd, ry, top) { colliders.push({ type: 'obb', x, z, hw, hd, ry, top }); }

// Procedural log-wall texture: horizontal logs with chinking and grain.
function logWallTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#5d3d26'; ctx.fillRect(0, 0, 256, 256);
  const rand = seededRandom(99);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const grad = ctx.createLinearGradient(0, y, 0, y + 32);
    grad.addColorStop(0, '#7a5334');
    grad.addColorStop(0.45, '#8a6238');
    grad.addColorStop(0.85, '#5d3d26');
    grad.addColorStop(1, '#3f2817');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 256, 32);
    ctx.strokeStyle = 'rgba(46,28,14,0.55)';
    for (let g = 0; g < 7; g++) {
      ctx.beginPath();
      const gy = y + 5 + rand() * 22;
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(80, gy + rand() * 4 - 2, 170, gy + rand() * 4 - 2, 256, gy);
      ctx.stroke();
    }
    if (rand() > 0.45) { // knot
      const kx = rand() * 256, ky = y + 16;
      ctx.fillStyle = '#4a2f1a';
      ctx.beginPath(); ctx.ellipse(kx, ky, 5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const logWall = new THREE.MeshStandardMaterial({ map: logWallTexture(), roughness: 0.92 });

function box(w, h, d, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// Gabled roof prism (ridge along z) built from a custom BufferGeometry.
function gableRoof(w, h, d, mat) {
  const hw = w / 2, hd = d / 2;
  const v = [
    // left slope
    -hw, 0, -hd, 0, h, -hd, 0, h, hd, -hw, 0, -hd, 0, h, hd, -hw, 0, hd,
    // right slope
    hw, 0, hd, 0, h, hd, 0, h, -hd, hw, 0, hd, 0, h, -hd, hw, 0, -hd,
    // front gable
    -hw, 0, hd, 0, h, hd, hw, 0, hd,
    // back gable
    hw, 0, -hd, 0, h, -hd, -hw, 0, -hd,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  const dsMat = mat.clone(); dsMat.side = THREE.DoubleSide;
  const m = new THREE.Mesh(geo, dsMat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// Framed window with mullions and a snow sill.
function windowUnit(warm = false) {
  const g = new THREE.Group();
  g.add(box(1.7, 1.9, 0.14, darkWood, 0, 0, 0));
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.58), warm ? windowWarm : windowGlow);
  pane.position.z = 0.09; g.add(pane);
  g.add(box(0.09, 1.58, 0.05, darkWood, 0, 0, 0.12));
  g.add(box(1.38, 0.09, 0.05, darkWood, 0, 0, 0.12));
  g.add(box(1.95, 0.16, 0.34, roofSnow, 0, 1.02, 0.05)); // snow on the lintel
  g.add(box(1.95, 0.14, 0.4, darkWood, 0, -1.0, 0.08));  // sill
  return g;
}

const smokePuffs = [];
const discTex = () => softDiscTexture('rgba(235,232,245,0.85)', 'rgba(235,232,245,0)');
let sharedDisc = null;

function cabin(x, z, ry, scale = 1, rand = Math.random) {
  const g = new THREE.Group();
  const y = groundHeight(x, z);
  if (!sharedDisc) sharedDisc = discTex();
  // Stone foundation, log walls, corner posts.
  g.add(box(10.6, 1.1, 8.6, stone, 0, 0.45, 0));
  g.add(box(10, 5.6, 8, logWall, 0, 3.7, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.55, 5.8, 0.55, darkWood, 5 * sx, 3.7, 4 * sz));
  }
  // Gabled roof: wood underlayer, thick snow blanket, ridge beam.
  const roof = gableRoof(11.8, 3.9, 9.8, roofWood); roof.position.y = 6.5; g.add(roof);
  const snow = gableRoof(12.1, 4.15, 10.1, roofSnow); snow.position.y = 6.62; g.add(snow);
  g.add(box(0.5, 0.4, 10.3, darkWood, 0, 10.72, 0));
  // Icicles along the eaves.
  const iceMat = new THREE.MeshStandardMaterial({
    color: 0xcfe6ff, roughness: 0.25, transparent: true, opacity: 0.85,
  });
  for (let i = 0; i < 9; i++) {
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.7 + rand() * 0.7, 5), iceMat);
    ic.rotation.x = Math.PI;
    ic.position.set(-5.9 + (i % 2) * 11.8, 6.15, -4.4 + Math.floor(i / 2) * 2.2);
    g.add(ic);
  }
  // Stone chimney with drifting smoke puffs.
  g.add(box(1.3, 3.4, 1.3, stone, 2.7, 9.6, -1.2));
  g.add(box(1.7, 0.35, 1.7, roofSnow, 2.7, 11.4, -1.2));
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sharedDisc, transparent: true, opacity: 0.32, depthWrite: false,
    }));
    sp.userData = { phase: rand(), baseX: 2.7, baseY: 11.6, baseZ: -1.2 };
    g.add(sp); smokePuffs.push(sp);
  }
  // Windows front and sides, door with porch, lantern by the door.
  for (const wx of [-3.1, 3.1]) {
    const w = windowUnit(rand() > 0.5); w.position.set(wx, 4.1, 4.06); g.add(w);
  }
  for (const side of [-1, 1]) {
    const w = windowUnit(rand() > 0.5);
    w.position.set(5.06 * side, 4.1, 0.6); w.rotation.y = side * Math.PI / 2; g.add(w);
  }
  g.add(box(2.0, 3.7, 0.22, darkWood, 0, 2.75, 4.06));
  g.add(box(0.16, 0.16, 0.3, windowGlow, 0.7, 2.75, 4.2)); // brass knob glow
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.17, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0x2e5d4f, roughness: 0.95 }));
  wreath.position.set(0, 3.9, 4.24); g.add(wreath);
  for (const sx of [-1, 1]) g.add(box(0.32, 3.6, 0.32, darkWood, 2.3 * sx, 1.8, 6.1));
  const porchRoof = box(5.6, 0.28, 3.0, roofSnow, 0, 3.85, 5.4);
  porchRoof.rotation.x = 0.18; g.add(porchRoof);
  g.add(box(3.4, 0.35, 1.6, stone, 0, 0.55, 5.2)); // step
  const lampDot = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), windowGlow);
  lampDot.position.set(1.7, 3.5, 4.45); g.add(lampDot);
  const lamp = new THREE.PointLight(0xffb45e, 20, 44, 1.9);
  lamp.position.set(0, 4.2, 7.5); g.add(lamp);
  // Warm light pool spilling onto the snow in front.
  const pool = new THREE.Mesh(new THREE.CircleGeometry(8.5, 24),
    new THREE.MeshBasicMaterial({
      map: softDiscTexture('rgba(255,176,92,0.30)', 'rgba(255,176,92,0)'),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.16, 7.5);
  pool.renderOrder = 1;
  g.add(pool);
  g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(scale);
  addObb(x + Math.sin(ry) * 0.7 * scale, z + Math.cos(ry) * 0.7 * scale,
    5.35 * scale, 5.1 * scale, ry, y + 10.8 * scale);
  return g;
}

function signPost(place, text) {
  const g = new THREE.Group();
  const y = groundHeight(place.x, place.z);
  g.add(box(0.38, 5.6, 0.38, darkWood, 0, 2.8, 0));
  g.add(box(1.1, 0.3, 1.1, roofSnow, 0, 5.75, 0));
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#8a2f26'; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#fff3da'; ctx.lineWidth = 5; ctx.strokeRect(10, 10, 492, 108);
  ctx.fillStyle = '#fff3da'; ctx.font = 'bold 50px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(text, 256, 84);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = box(5.0, 1.25, 0.18, redPaint, 0, 4.9, 0);
  g.add(board);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 1.25),
    new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(0, 4.9, 0.11); g.add(sign);
  const back = sign.clone(); back.rotation.y = Math.PI; back.position.z = -0.11; g.add(back);
  g.position.set(place.x + 7, y, place.z + 7);
  g.rotation.y = -0.6;
  addCircle(place.x + 7, place.z + 7, 0.55, y + 5.9);
  return g;
}

// Lantern post with a warm halo.
function lantern(x, z) {
  const g = new THREE.Group();
  g.add(box(0.3, 4.6, 0.3, darkWood, 0, 2.3, 0));
  g.add(box(1.0, 0.24, 1.0, roofSnow, 0, 5.15, 0));
  const cage = box(0.72, 0.95, 0.72, darkWood, 0, 4.55, 0);
  g.add(cage);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), windowGlow);
  bulb.position.y = 4.55; g.add(bulb);
  if (!sharedDisc) sharedDisc = discTex();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sharedDisc, color: 0xffc98a, transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.scale.setScalar(4.6); halo.position.y = 4.55; g.add(halo);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(6, 20),
    new THREE.MeshBasicMaterial({
      map: softDiscTexture('rgba(255,176,92,0.28)', 'rgba(255,176,92,0)'),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.14; pool.renderOrder = 1;
  g.add(pool);
  g.position.set(x, groundHeight(x, z), z);
  addCircle(x, z, 0.5, groundHeight(x, z) + 5.3);
  return g;
}

// A friendly post-keeper waiting at each landmark: articulated arms,
// a real face, and a different hat / beard / scarf per stop so the five
// keepers read as five people, not clones. userData.waveArm is the
// shoulder group main.js animates; waveElbow adds the forearm flap.
export function keeperFigure(coatColor, style = 0) {
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.82 });
  const coatDk = new THREE.MeshStandardMaterial({
    color: new THREE.Color(coatColor).multiplyScalar(0.72), roughness: 0.88 });
  const scarfColors = [0xffd98a, 0xe85d3d, 0x7fd4c0, 0xf2a7c3, 0xa7c8f2];
  const scarfMat = new THREE.MeshStandardMaterial({
    color: scarfColors[style % scarfColors.length], roughness: 0.92 });

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.98, 1.3, 20, 1, true), coat);
  skirt.position.y = 1.5; skirt.castShadow = true; g.add(skirt);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.14, 10, 24), PAL.fur);
  hem.position.y = 0.88; hem.rotation.x = Math.PI / 2; g.add(hem);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 0.9, 6, 16), coat);
  torso.position.y = 2.5; torso.scale.set(1.1, 1, 0.9); torso.castShadow = true; g.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.12, 10, 22), darkWood);
  belt.position.y = 2.12; belt.rotation.x = Math.PI / 2; belt.scale.set(1.05, 0.9, 1); g.add(belt);
  const buckle = box(0.32, 0.26, 0.1, PAL.gold, 0, 2.12, 0.58); g.add(buckle);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), PAL.gold);
    b.position.set(0, 3.05 - i * 0.3, 0.58 - i * 0.02); g.add(b);
  }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.19, 10, 22), PAL.fur);
  collar.position.y = 3.36; collar.rotation.x = Math.PI / 2 - 0.15; g.add(collar);

  // Legs in a relaxed stance, boots planted in the snow.
  const pants = new THREE.MeshStandardMaterial({ color: 0x35324a, roughness: 0.92 });
  for (const side of [-1, 1]) {
    const leg = buildLeg(pants, side);
    leg.hip.position.set(0.3 * side, 1.9, 0);
    leg.hip.rotation.z = 0.07 * side;
    leg.hip.rotation.x = side > 0 ? -0.1 : 0.14;
    leg.knee.rotation.x = side > 0 ? 0.12 : 0.05;
    g.add(leg.hip);
  }

  // Head, face, hat variant.
  const headG = new THREE.Group();
  headG.position.y = 3.88;
  const beards = [0, 0x6a6e82, 0, 0x4a2c18, 0xd8d4e8];
  headG.add(buildFace(PAL.skin, {
    eyeColor: [0x3a2c1c, 0x2e6da4, 0x2e8b6e, 0x5b4a9e, 0x2c4470][style % 5],
    beard: beards[style % beards.length] || 0,
  }));
  if (style % 3 === 0) {
    // Pointed wool cap with fur brim and pom.
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.05, 18), coatDk);
    cap.position.y = 0.62; cap.rotation.z = 0.1; cap.castShadow = true; headG.add(cap);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.15, 10, 22), PAL.fur);
    brim.position.y = 0.24; brim.rotation.x = Math.PI / 2; headG.add(brim);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), PAL.fur);
    pom.position.set(0.12, 1.18, 0); headG.add(pom);
  } else if (style % 3 === 1) {
    // Ushanka with ear flaps.
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.55, 18), coatDk);
    crown.position.y = 0.52; crown.castShadow = true; headG.add(crown);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.16, 10, 22), PAL.fur);
    band.position.y = 0.3; band.rotation.x = Math.PI / 2; headG.add(band);
    for (const side of [-1, 1]) {
      headG.add(box(0.16, 0.62, 0.54, coatDk, 0.54 * side, -0.04, 0));
      headG.add(box(0.1, 0.56, 0.48, PAL.fur, 0.6 * side, -0.04, 0));
    }
  } else {
    // Knit beanie with stripes and a bobble.
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.54, 20, 12, 0, Math.PI * 2, 0, 1.65), scarfMat);
    beanie.position.y = 0.16; beanie.castShadow = true; headG.add(beanie);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.09, 8, 22), coatDk);
    stripe.position.y = 0.3; stripe.rotation.x = Math.PI / 2; headG.add(stripe);
    const bobble = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), PAL.fur);
    bobble.position.y = 0.72; headG.add(bobble);
  }
  g.add(headG);

  // Scarf wrap + short tail.
  const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.19, 10, 22), scarfMat);
  wrap.position.y = 3.46; wrap.rotation.x = Math.PI / 2; g.add(wrap);
  const tail = box(0.36, 0.85, 0.09, scarfMat, 0.3, 3.05, 0.42);
  tail.rotation.x = 0.12; g.add(tail);

  // Waving right arm (shoulder + elbow), left arm cradling the parcel.
  const armR = buildArm(coat, coatDk, 1);
  armR.shoulder.position.set(0.7, 3.12, 0);
  armR.shoulder.rotation.z = -2.5;
  armR.elbow.rotation.z = -0.35;
  g.add(armR.shoulder);
  const armL = buildArm(coat, coatDk, -1);
  armL.shoulder.position.set(-0.7, 3.12, 0);
  armL.shoulder.rotation.set(-0.85, 0, 0.45);
  armL.elbow.rotation.x = -0.9;
  g.add(armL.shoulder);
  const parcel = box(0.9, 0.66, 0.66,
    new THREE.MeshStandardMaterial({ color: 0xb98a56, roughness: 0.9 }), -0.62, 2.35, 0.62);
  parcel.rotation.y = 0.3; g.add(parcel);
  const ribbon = box(0.93, 0.12, 0.16, redPaint, -0.62, 2.35, 0.62);
  ribbon.rotation.y = 0.3; g.add(ribbon);
  const label = box(0.44, 0.3, 0.04, PAL.cream, -0.52, 2.45, 0.94);
  label.rotation.y = 0.3; g.add(label);

  g.userData.waveArm = armR.shoulder;
  g.userData.waveElbow = armR.elbow;
  g.userData.head = headG;
  return g;
}

// Cracked-ice canvas texture for the mirror lake.
function iceTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
  const ctx = cv.getContext('2d');
  const grad = ctx.createRadialGradient(512, 512, 60, 512, 512, 512);
  grad.addColorStop(0, '#c4e2f2');
  grad.addColorStop(0.45, '#93bede');
  grad.addColorStop(0.8, '#6f9cc8');
  grad.addColorStop(1, '#5d88b8');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1024, 1024);
  const rand = seededRandom(31337);
  // Snow dusting patches.
  for (let i = 0; i < 130; i++) {
    const x = rand() * 1024, y = rand() * 1024, r = 18 + rand() * 90;
    const g2 = ctx.createRadialGradient(x, y, 2, x, y, r);
    g2.addColorStop(0, `rgba(244,246,255,${0.10 + rand() * 0.22})`);
    g2.addColorStop(1, 'rgba(244,246,255,0)');
    ctx.fillStyle = g2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Branching cracks.
  ctx.strokeStyle = 'rgba(240,250,255,0.75)';
  for (let i = 0; i < 46; i++) {
    let x = rand() * 1024, y = rand() * 1024;
    let ang = rand() * Math.PI * 2;
    ctx.lineWidth = 1 + rand() * 1.8;
    ctx.beginPath(); ctx.moveTo(x, y);
    const steps = 6 + Math.floor(rand() * 10);
    for (let s = 0; s < steps; s++) {
      ang += (rand() - 0.5) * 1.1;
      x += Math.cos(ang) * (26 + rand() * 46);
      y += Math.sin(ang) * (26 + rand() * 46);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Frozen bubbles.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 500; i++) {
    ctx.beginPath();
    ctx.arc(rand() * 1024, rand() * 1024, 0.8 + rand() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildLandmarks(scene) {
  colliders.length = 0;
  const keepers = {};
  const rand = seededRandom(20261224);
  if (!sharedDisc) sharedDisc = discTex();

  // ---- Ember Village: ring of log cabins, lanterns, fences, snowman. ----
  const v = PLACES.village;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, r = 27 + rand() * 19;
    scene.add(cabin(v.x + Math.cos(a) * r, v.z + Math.sin(a) * r,
      -a + Math.PI / 2 + (rand() - 0.5) * 0.3, 0.9 + rand() * 0.45, rand));
  }
  scene.add(cabin(v.x, v.z - 15, 0.12, 1.4, rand)); // post office
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    scene.add(lantern(v.x + Math.cos(a) * 19, v.z + Math.sin(a) * 19));
  }
  // Split-rail fences around the village green.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    if (Math.abs(a - 3.6) < 0.35) continue; // gap for the path
    const x = v.x + Math.cos(a) * 52, z = v.z + Math.sin(a) * 52;
    const g = new THREE.Group();
    g.add(box(0.24, 1.7, 0.24, darkWood, 0, 0.85, 0));
    const r1 = box(6.4, 0.16, 0.16, darkWood, 3.1, 1.35, 0); r1.rotation.z = 0.05; g.add(r1);
    const r2 = box(6.4, 0.16, 0.16, darkWood, 3.1, 0.8, 0); r2.rotation.z = -0.04; g.add(r2);
    g.add(box(0.34, 0.18, 0.34, roofSnow, 0, 1.78, 0));
    g.position.set(x, groundHeight(x, z), z);
    g.rotation.y = -a + Math.PI / 2;
    addCircle(x + Math.sin(a) * 3.1, z - Math.cos(a) * 3.1, 2.6, groundHeight(x, z) + 1.8);
    scene.add(g);
  }
  // Snowman with carrot nose and stick arms.
  {
    const g = new THREE.Group();
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(1.15, 18, 14), roofSnow);
    s1.position.y = 1.0; s1.castShadow = true; g.add(s1);
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.8, 18, 14), roofSnow);
    s2.position.y = 2.45; s2.castShadow = true; g.add(s2);
    const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 14), roofSnow);
    s3.position.y = 3.55; s3.castShadow = true; g.add(s3);
    const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: 0xe8732a, roughness: 0.8 }));
    carrot.rotation.x = Math.PI / 2; carrot.position.set(0, 3.55, 0.85); g.add(carrot);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x1c1e28 }));
      eye.position.set(0.2 * sx, 3.72, 0.5); g.add(eye);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.9, 5), darkWood);
      stick.position.set(1.05 * sx, 2.75, 0); stick.rotation.z = sx * 1.15; g.add(stick);
    }
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.16, 8, 18), redPaint);
    scarf.position.y = 3.12; scarf.rotation.x = Math.PI / 2; g.add(scarf);
    const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.62, 14),
      new THREE.MeshStandardMaterial({ color: 0x2c2f3a, roughness: 0.85 }));
    hatTop.position.y = 4.25; hatTop.rotation.z = 0.14; g.add(hatTop);
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.09, 16),
      hatTop.material);
    hatBrim.position.y = 3.98; hatBrim.rotation.z = 0.14; g.add(hatBrim);
    const sx = v.x - 13, sz = v.z + 9;
    addCircle(sx, sz, 1.25, groundHeight(sx, sz) + 4.4);
    g.position.set(sx, groundHeight(sx, sz), sz);
    g.rotation.y = 0.7;
    scene.add(g);
  }
  // Wood piles and crates by the post office.
  for (let i = 0; i < 14; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 3.4, 8), darkWood);
    const row = Math.floor(i / 5), col = i % 5;
    log.rotation.z = Math.PI / 2;
    const lx = v.x + 11 + col * 0.05, lz = v.z - 12 + col * 0.72 - row * 0.36;
    log.position.set(lx, groundHeight(lx, lz) + 0.36 + row * 0.6, lz);
    log.castShadow = true;
    scene.add(log);
  }

  // Village dressing: festoon string lights between lanterns, a trodden
  // snow path, crates, barrels and a parked sled so the green feels lived in.
  {
    const bulbGeo = new THREE.SphereGeometry(0.17, 8, 8);
    const bulbMats = [0xffc46b, 0xff8a6b, 0x7fd4c0, 0xf2a7c3].map(c =>
      new THREE.MeshBasicMaterial({ color: c }));
    const posts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      posts.push(new THREE.Vector3(v.x + Math.cos(a) * 19, 0, v.z + Math.sin(a) * 19));
    }
    posts.forEach(pt => { pt.y = groundHeight(pt.x, pt.z) + 5.0; });
    const wirePts = [];
    for (let i = 0; i < posts.length; i++) {
      const a = posts[i], b = posts[(i + 1) % posts.length];
      for (let t = 0; t <= 14; t++) {
        const f = t / 14;
        const pos = a.clone().lerp(b, f);
        pos.y -= Math.sin(f * Math.PI) * 2.1;
        wirePts.push(pos);
        if (t > 0 && t < 14 && t % 2 === 0) {
          const bulb = new THREE.Mesh(bulbGeo, bulbMats[(i + t) % 4]);
          bulb.position.copy(pos); bulb.position.y -= 0.32;
          scene.add(bulb);
          const drop = box(0.04, 0.3, 0.04, darkWood, pos.x, pos.y - 0.15, pos.z);
          scene.add(drop);
        }
      }
    }
    const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePts);
    scene.add(new THREE.Line(wireGeo, new THREE.LineBasicMaterial({ color: 0x2c2438 })));
    // Trodden path: flattened warm-grey discs from the green to the gate.
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xcbb8c8, roughness: 1 });
    for (let i = 0; i < 16; i++) {
      const f = i / 15;
      const x = v.x + Math.sin(f * 2.4) * 7 - f * 34;
      const z = v.z + f * 52;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(3.4 - f * 0.8, 18), pathMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(x, groundHeight(x, z) + 0.14, z);
      disc.receiveShadow = true;
      scene.add(disc);
    }
    // Crates, barrels, sacks by the post office.
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x9a7448, roughness: 0.92 });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x6e4a2c, roughness: 0.9 });
    const props = [
      ['crate', v.x - 9, v.z - 8, 0.4], ['crate', v.x - 7.6, v.z - 9.4, 1.1],
      ['crate', v.x - 8.4, v.z - 8.6, 0.2], ['barrel', v.x + 8.5, v.z - 6, 0],
      ['barrel', v.x + 10, v.z - 7.4, 0], ['barrel', v.x - 12, v.z + 4, 0],
      ['crate', v.x + 13, v.z + 6, 0.8], ['crate', v.x - 15, v.z - 2, 0.5],
    ];
    props.forEach(([kind, x, z, ry], idx) => {
      const y = groundHeight(x, z);
      addCircle(x, z, kind === 'crate' ? 1.25 : 0.85, y + (idx === 2 ? 3.8 : 2.0));
      if (kind === 'crate') {
        const lift = idx === 2 ? 1.85 : 0;
        const c = box(1.85, 1.85, 1.85, crateMat, x, y + 0.93 + lift, z, ry);
        scene.add(c);
        scene.add(box(1.95, 0.16, 1.95, roofSnow, x, y + 1.93 + lift, z, ry));
        scene.add(box(1.9, 0.22, 0.3, darkWood, x, y + 0.93 + lift, z + 0.8, ry));
      } else {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.68, 1.9, 14), barrelMat);
        b.position.set(x, y + 0.95, z); b.castShadow = true; scene.add(b);
        for (const hy of [0.45, 1.45]) {
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.05, 6, 18), darkWood);
          hoop.rotation.x = Math.PI / 2; hoop.position.set(x, y + hy, z); scene.add(hoop);
        }
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.16, 14), roofSnow);
        cap.position.set(x, y + 1.96, z); scene.add(cap);
      }
    });
    // Parked wooden sled with a parcel stack.
    const sledG = new THREE.Group();
    for (const sx of [-1, 1]) {
      sledG.add(box(0.18, 0.14, 4.6, darkWood, 0.85 * sx, 0.35, 0));
      const tipS = box(0.18, 0.14, 1.1, darkWood, 0.85 * sx, 0.68, 2.7);
      tipS.rotation.x = -0.6; sledG.add(tipS);
      sledG.add(box(0.14, 0.75, 0.14, darkWood, 0.85 * sx, 0.75, 1.4));
      sledG.add(box(0.14, 0.75, 0.14, darkWood, 0.85 * sx, 0.75, -1.4));
    }
    for (let i = 0; i < 6; i++) sledG.add(box(2.0, 0.12, 0.5, crateMat, 0, 1.15, -1.7 + i * 0.68));
    sledG.add(box(1.4, 1.0, 1.4, new THREE.MeshStandardMaterial({ color: 0xb98a56, roughness: 0.9 }), 0, 1.75, -0.6));
    sledG.add(box(1.1, 0.8, 1.1, crateMat, 0.1, 2.6, -0.6));
    const sgx = v.x + 16, sgz = v.z + 14;
    addCircle(sgx, sgz, 2.2, groundHeight(sgx, sgz) + 3.2);
    sledG.position.set(sgx, groundHeight(sgx, sgz), sgz);
    sledG.rotation.y = -0.7;
    scene.add(sledG);
  }

  // ---- Mirror Ice Lake: cracked mirror disc, sun glint, fishing hut. ----
  const lake = new THREE.Mesh(new THREE.CircleGeometry(90, 64),
    new THREE.MeshStandardMaterial({
      map: iceTexture(), roughness: 0.14, metalness: 0.32,
      transparent: true, opacity: 0.96,
    }));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(PLACES.lake.x, -5.35, PLACES.lake.z);
  lake.receiveShadow = true; scene.add(lake);
  // Sunset glint streak across the ice toward the sun.
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(19, 150),
    new THREE.MeshBasicMaterial({
      map: softDiscTexture('rgba(255,170,100,0.38)', 'rgba(255,170,100,0)'),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
  glint.rotation.x = -Math.PI / 2;
  glint.rotation.z = 0.55;
  glint.position.set(PLACES.lake.x - 18, -5.15, PLACES.lake.z - 12);
  glint.renderOrder = 2;
  scene.add(glint);
  // Pressure-ridge ice shards around the shore.
  for (let i = 0; i < 42; i++) {
    const a = rand() * Math.PI * 2;
    const r = 62 + rand() * 26;
    const x = PLACES.lake.x + Math.cos(a) * r, z = PLACES.lake.z + Math.sin(a) * r;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.55 + rand() * 0.8, 1.4 + rand() * 1.9, 5),
      new THREE.MeshStandardMaterial({
        color: 0xbfe0f2, roughness: 0.3, flatShading: true,
        transparent: true, opacity: 0.92,
      }));
    shard.position.set(x, -5.0 + rand() * 0.8, z);
    shard.rotation.set((rand() - 0.5) * 0.9, rand() * Math.PI, (rand() - 0.5) * 0.9);
    shard.castShadow = true;
    scene.add(shard);
  }
  scene.add(cabin(PLACES.lake.x + 36, PLACES.lake.z + 28, -0.7, 0.85, rand));
  scene.add(lantern(PLACES.lake.x + 16, PLACES.lake.z + 34));

  // Lake dressing: marker flags, dark fishing holes, a canvas tent.
  {
    const flagColors = [0xe85d3d, 0xffd98a, 0x7fd4c0];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.35;
      const r = 34 + (i % 3) * 17;
      const x = PLACES.lake.x + Math.cos(a) * r, z = PLACES.lake.z + Math.sin(a) * r;
      const pole = box(0.09, 3.4, 0.09, darkWood, x, -3.7, z);
      scene.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.85),
        new THREE.MeshStandardMaterial({ color: flagColors[i % 3], side: THREE.DoubleSide, roughness: 0.9 }));
      flag.position.set(x + 0.78, -2.45, z);
      flag.rotation.y = -a;
      scene.add(flag);
    }
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x1c3448 });
    for (let i = 0; i < 7; i++) {
      const a = rand() * Math.PI * 2, r = 16 + rand() * 44;
      const hole = new THREE.Mesh(new THREE.CircleGeometry(1.1 + rand() * 0.7, 16), holeMat);
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(PLACES.lake.x + Math.cos(a) * r, -5.28, PLACES.lake.z + Math.sin(a) * r);
      scene.add(hole);
    }
    // Canvas tent on the shore.
    const tent = new THREE.Group();
    const canvasMat = new THREE.MeshStandardMaterial({ color: 0xd8c8a8, roughness: 0.95, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.6), canvasMat);
      side.position.set(1.55 * sx, 2.0, 0);
      side.rotation.z = sx * 0.72;
      side.rotation.y = Math.PI / 2;
      side.castShadow = true;
      tent.add(side);
    }
    const tentSnow = box(0.7, 0.3, 6.6, roofSnow, 0, 4.15, 0);
    tent.add(tentSnow);
    const tentGlow = new THREE.PointLight(0xffb45e, 55, 36, 1.9);
    tentGlow.position.set(0, 1.6, 0); tent.add(tentGlow);
    const tx = PLACES.lake.x + 52, tz = PLACES.lake.z - 30;
    addCircle(tx, tz, 3.1, groundHeight(tx, tz) + 4.3);
    tent.position.set(tx, groundHeight(tx, tz), tz);
    tent.rotation.y = 0.9;
    scene.add(tent);
  }

  // ---- Veil Falls: shader sheet, foam pool, mist sprites, wet rocks. ----
  const f = PLACES.waterfall;
  const fallMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv;
      void main(){ vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), fr = fract(p);
        vec2 u = fr * fr * (3.0 - 2.0 * fr);
        return mix(mix(hash(i), hash(i + vec2(1,0)), u.x),
                   mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);
      }
      void main(){
        float streaks = noise(vec2(vUv.x * 26.0, vUv.y * 3.0 + uTime * 0.85));
        float streaks2 = noise(vec2(vUv.x * 60.0 + 7.0, vUv.y * 6.0 + uTime * 1.5));
        float body = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float head = smoothstep(1.0, 0.9, vUv.y);
        float foam = smoothstep(0.22, 0.0, vUv.y) * (0.6 + 0.4 * streaks2);
        vec3 col = mix(vec3(0.62, 0.80, 0.94), vec3(0.90, 0.96, 1.0),
                       streaks * 0.45 + streaks2 * 0.3);
        float a = body * head * (0.26 + streaks * 0.32) + foam * body * 0.4;
        gl_FragColor = vec4(col, a);
      }`,
  });
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(17, 60, 1, 24), fallMat);
  fall.position.set(f.x - 19, groundHeight(f.x, f.z) + 27, f.z);
  fall.rotation.y = Math.PI / 2.6;
  fall.renderOrder = 3;
  scene.add(fall);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(36, 40),
    new THREE.MeshStandardMaterial({
      color: 0x5d87ab, roughness: 0.42, metalness: 0.08, emissive: 0x16283c,
      transparent: true, opacity: 0.88,
    }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(f.x, groundHeight(f.x, f.z) + 0.45, f.z);
  pool.receiveShadow = true;
  scene.add(pool);
  const mist = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sharedDisc, color: 0xdff2ff, transparent: true,
      opacity: 0.16 + rand() * 0.14, depthWrite: false,
    }));
    const a = rand() * Math.PI * 2, r = rand() * 20;
    sp.position.set(f.x - 8 + Math.cos(a) * r, groundHeight(f.x, f.z) + 3 + rand() * 9,
      f.z + Math.sin(a) * r);
    sp.scale.setScalar(14 + rand() * 18);
    sp.userData = { phase: rand() * Math.PI * 2, baseY: sp.position.y };
    scene.add(sp); mist.push(sp);
  }

  // ---- Cable Station: lattice tower, station cabin, gondolas. ----
  const cb = PLACES.cable, cbY = groundHeight(cb.x, cb.z);
  const tower = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = box(0.55, 30, 0.55, darkWood, 2.6 * sx, 15, 2.6 * sz);
    leg.rotation.z = -sx * 0.055; leg.rotation.x = sz * 0.055;
    tower.add(leg);
  }
  for (let lvl = 0; lvl < 4; lvl++) {
    const y = 5 + lvl * 7, w = 6.4 - lvl * 0.7;
    tower.add(box(w, 0.4, 0.4, darkWood, 0, y, -w / 2));
    tower.add(box(w, 0.4, 0.4, darkWood, 0, y, w / 2));
    tower.add(box(0.4, 0.4, w, darkWood, -w / 2, y, 0));
    tower.add(box(0.4, 0.4, w, darkWood, w / 2, y, 0));
    const brace = box(0.3, 8.6, 0.3, darkWood, 0, y + 3.4, -w / 2);
    brace.rotation.z = 0.62; tower.add(brace);
    const brace2 = box(0.3, 8.6, 0.3, darkWood, 0, y + 3.4, w / 2);
    brace2.rotation.z = -0.62; tower.add(brace2);
  }
  tower.add(box(17, 1.1, 1.4, darkWood, 0, 30, 0));
  tower.add(box(17.4, 0.5, 2.0, roofSnow, 0, 30.8, 0));
  for (const sx of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.28, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0x33364a, roughness: 0.5, metalness: 0.6 }));
    wheel.position.set(7.6 * sx, 29.2, 0);
    wheel.castShadow = true;
    tower.add(wheel);
  }
  tower.position.set(cb.x, cbY, cb.z); scene.add(tower);
  addCircle(cb.x, cb.z, 3.9, cbY + 30.5);
  scene.add(cabin(cb.x - 14, cb.z + 12, 0.5, 1.15, rand));
  scene.add(lantern(cb.x - 4, cb.z + 14));
  const top = new THREE.Vector3(cb.x + 190, cbY + 122, cb.z - 150);
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(cb.x - 7.6, cbY + 29.4, cb.z), top,
    new THREE.Vector3(cb.x + 7.6, cbY + 29.4, cb.z), top.clone().add(new THREE.Vector3(15.2, 0, 0)),
  ]);
  scene.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x22242e })));
  const gondolas = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    g.add(box(0.3, 2.6, 0.3, darkWood, 0, -1.2, 0));            // hanger
    g.add(box(4.6, 4.4, 4.6, redPaint, 0, -4.8, 0));            // cabin
    g.add(box(5.0, 0.7, 5.0, roofSnow, 0, -2.4, 0));            // snowy roof
    g.add(box(3.9, 1.7, 0.16, windowGlow, 0, -4.4, 2.34));      // windows
    g.add(box(3.9, 1.7, 0.16, windowGlow, 0, -4.4, -2.34));
    g.add(box(0.16, 1.7, 3.9, windowGlow, 2.34, -4.4, 0));
    g.add(box(0.16, 1.7, 3.9, windowGlow, -2.34, -4.4, 0));
    g.add(box(4.8, 0.5, 4.8, darkWood, 0, -7.1, 0));            // skirt
    scene.add(g); gondolas.push(g);
  }

  // ---- Aurora Lighthouse: striped tower, gallery, soft beam. ----
  const lh = PLACES.lighthouse, lhY = groundHeight(lh.x, lh.z);
  const towerG = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.6, 3.2, 20), stone);
  base.position.y = 1.2; base.castShadow = true; base.receiveShadow = true; towerG.add(base);
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(4.35 - i * 0.42, 4.85 - i * 0.42, 7.5, 24),
      i % 2 ? redPaint : whitePaint);
    seg.position.y = 3 + 3.75 + i * 7.5; seg.castShadow = true; seg.receiveShadow = true;
    towerG.add(seg);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(4.62 - i * 0.42, 0.17, 8, 28), darkWood);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 3 + (i + 1) * 7.5;
    towerG.add(trim);
  }
  // Small lit windows spiralling up the tower.
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.6, y = 10 + i * 8.4, r = 4.45 - i * 0.42;
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), windowGlow);
    w.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    w.rotation.y = a;
    towerG.add(w);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 3.6, 1.0, 24), darkWood);
  gallery.position.y = 41.2; gallery.castShadow = true; towerG.add(gallery);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    towerG.add(box(0.12, 1.5, 0.12, darkWood, Math.cos(a) * 4.05, 42.4, Math.sin(a) * 4.05));
  }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(4.05, 0.09, 6, 36), darkWood);
  rail.rotation.x = Math.PI / 2; rail.position.y = 43.15; towerG.add(rail);
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 3.6, 16), windowGlow);
  lampRoom.position.y = 43.6; towerG.add(lampRoom);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    towerG.add(box(0.22, 3.7, 0.22, darkWood, Math.cos(a) * 2.55, 43.6, Math.sin(a) * 2.55));
  }
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.5, 3.6, 16),
    new THREE.MeshStandardMaterial({ color: 0x33364a, roughness: 0.7 }));
  cap.position.y = 47.2; cap.castShadow = true; towerG.add(cap);
  const capSnow = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.1, 16), roofSnow);
  capSnow.position.y = 48.1; towerG.add(capSnow);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), windowGlow);
  finial.position.y = 49.4; towerG.add(finial);
  // Beam: shader cone fading with distance, plus a counter-beam.
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv;
      void main(){ vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv;
      void main(){
        float fade = pow(vUv.y, 1.7);
        float core = 0.55 + 0.45 * sin(vUv.x * 6.2831);
        gl_FragColor = vec4(vec3(1.0, 0.88, 0.58), fade * core * 0.13);
      }`,
  });
  const beamPivot = new THREE.Group();
  for (const dir of [1, -1]) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(13, 175, 24, 1, true), beamMat);
    beam.rotation.z = dir * Math.PI / 2;
    beam.position.x = dir * 87;
    beam.renderOrder = 4;
    beamPivot.add(beam);
  }
  const lampHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sharedDisc, color: 0xffe2a0, transparent: true, opacity: 0.8,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  lampHalo.scale.setScalar(21);
  beamPivot.add(lampHalo);
  beamPivot.position.y = 43.6;
  towerG.add(beamPivot);
  const lhLight = new THREE.PointLight(0xffd98a, 1100, 210, 1.8);
  lhLight.position.y = 43.6; towerG.add(lhLight);
  towerG.position.set(lh.x, lhY, lh.z); scene.add(towerG);
  addCircle(lh.x, lh.z, 8.7, lhY + 49.5);
  scene.add(cabin(lh.x + 17, lh.z + 13, 2.4, 0.95, rand));
  scene.add(lantern(lh.x + 9, lh.z + 6));

  // ---- Pine forest: four-tier instanced trees, snow on every tier,
  // colour variation from deep spruce to blue-green. ----
  const treeCount = 1700;
  const trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.26, 0.46, 3.6, 7), darkWood, treeCount);
  const tierGeo = [
    new THREE.ConeGeometry(2.55, 4.6, 10),
    new THREE.ConeGeometry(2.0, 4.2, 10),
    new THREE.ConeGeometry(1.45, 3.8, 10),
    new THREE.ConeGeometry(0.92, 3.2, 10),
  ];
  const tierMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.95, flatShading: true,
  });
  const tiers = tierGeo.map(g => new THREE.InstancedMesh(g, tierMat, treeCount));
  // Snow dusting: a slightly smaller, flatter cone hugging each tier top.
  const snowTiers = tierGeo.map(g => {
    const r = g.parameters.radius * 0.72, h = g.parameters.height * 0.42;
    return new THREE.InstancedMesh(new THREE.ConeGeometry(r, h, 10), roofSnow, treeCount);
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const s = new THREE.Vector3(), p = new THREE.Vector3();
  const pineA = new THREE.Color(0x123527), pineB = new THREE.Color(0x1f5c40);
  const pineC = new THREE.Color(0x173f4c), pineD = new THREE.Color(0x1c4d34);
  const tc = new THREE.Color();
  let placed = 0, guard = 0;
  while (placed < treeCount && guard++ < 60000) {
    const x = (rand() - 0.5) * 870, z = (rand() - 0.5) * 870;
    const h = groundHeight(x, z);
    if (h < -4 || h > 74) continue;
    const slope = Math.abs(groundHeight(x + 6, z) - h) + Math.abs(groundHeight(x, z + 6) - h);
    if (slope > 11) continue;
    if (Object.values(PLACES).some(pl => Math.hypot(x - pl.x, z - pl.z) < 46)) continue;
    if (Math.hypot(x - PLACES.lake.x, z - PLACES.lake.z) < 98) continue;
    if (Math.hypot(x - PLACES.grotto.x, z - PLACES.grotto.z) < 78) continue; // keep the spring clearing open
    const sc = 0.7 + rand() * 1.15;
    const lean = (rand() - 0.5) * 0.045;
    q.setFromEuler(new THREE.Euler(lean, rand() * Math.PI * 2, lean));
    s.set(sc, sc * (0.92 + rand() * 0.4), sc);
    p.set(x, h + 1.6 * sc, z); m.compose(p, q, s); trunk.setMatrixAt(placed, m);
    const tierY = [4.3, 6.7, 9.0, 11.2];
    tiers.forEach((tier, ti) => {
      p.set(x, h + tierY[ti] * s.y, z); m.compose(p, q, s);
      tier.setMatrixAt(placed, m);
      const snowY = tierY[ti] + tierGeo[ti].parameters.height * 0.3;
      p.set(x, h + snowY * s.y, z); m.compose(p, q, s);
      snowTiers[ti].setMatrixAt(placed, m);
    });
    addCircle(x, z, 0.62 * sc + 0.25, h + 13.5 * s.y);
    const pick = rand();
    tc.copy(pineA).lerp(pick > 0.8 ? pineC : pick > 0.45 ? pineB : pineD, rand());
    tc.offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.045);
    tiers.forEach(tier => tier.setColorAt(placed, tc));
    placed++;
  }
  trunk.count = placed;
  tiers.forEach(t => { t.count = placed; t.castShadow = true; t.receiveShadow = true; });
  snowTiers.forEach(t => { t.count = placed; t.receiveShadow = true; });
  trunk.castShadow = true;
  scene.add(trunk, ...tiers, ...snowTiers);

  // ---- Rocks and snow-dusted bushes scattered for ground detail. ----
  const rockCount = 340;
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.4, 0), stone, rockCount);
  const rockSnow = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.05, 0), roofSnow, rockCount);
  let rp = 0; guard = 0;
  while (rp < rockCount && guard++ < 12000) {
    const x = (rand() - 0.5) * 870, z = (rand() - 0.5) * 870;
    const h = groundHeight(x, z);
    if (h < -5) continue;
    if (Object.values(PLACES).some(pl => Math.hypot(x - pl.x, z - pl.z) < 24)) continue;
    const sc = 0.5 + rand() * 2.1;
    q.setFromEuler(new THREE.Euler(rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6));
    s.set(sc, sc * (0.62 + rand() * 0.4), sc);
    p.set(x, h + 0.35 * sc, z); m.compose(p, q, s); rocks.setMatrixAt(rp, m);
    p.y = h + 0.95 * sc; m.compose(p, q, s); rockSnow.setMatrixAt(rp, m);
    if (sc > 0.95) addCircle(x, z, 1.15 * sc, h + 1.9 * sc);
    rp++;
  }
  rocks.count = rockSnow.count = rp;
  rocks.castShadow = true; rocks.receiveShadow = true;
  scene.add(rocks, rockSnow);

  const bushCount = 420;
  const bushes = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.15, 1),
    new THREE.MeshStandardMaterial({ color: 0x35584c, roughness: 0.95, flatShading: true }),
    bushCount);
  const bushSnow = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.92, 1), roofSnow, bushCount);
  let bp = 0; guard = 0;
  while (bp < bushCount && guard++ < 12000) {
    const x = (rand() - 0.5) * 860, z = (rand() - 0.5) * 860;
    const h = groundHeight(x, z);
    if (h < -4 || h > 60) continue;
    if (Object.values(PLACES).some(pl => Math.hypot(x - pl.x, z - pl.z) < 26)) continue;
    const sc = 0.6 + rand() * 1.1;
    q.setFromEuler(new THREE.Euler(0, rand() * Math.PI * 2, 0));
    s.set(sc, sc * 0.72, sc);
    p.set(x, h + 0.55 * sc, z); m.compose(p, q, s); bushes.setMatrixAt(bp, m);
    p.y = h + 1.0 * sc; m.compose(p, q, s); bushSnow.setMatrixAt(bp, m);
    bp++;
  }
  bushes.count = bushSnow.count = bp;
  bushes.castShadow = true;
  scene.add(bushes, bushSnow);

  // Keepers and signs at every stop on the route.
  const coatColors = { village: 0xb23a30, lake: 0x2e6da4, waterfall: 0x2e8b6e, cable: 0xd98a2b, lighthouse: 0x5b4a9e };
  for (const [key, place] of Object.entries(PLACES)) {
    const keeper = keeperFigure(coatColors[key], Object.keys(PLACES).indexOf(key));
    keeper.position.set(place.x + 4, groundHeight(place.x + 4, place.z + 4), place.z + 4);
    addCircle(place.x + 4, place.z + 4, 1.05, groundHeight(place.x + 4, place.z + 4) + 4.6);
    keeper.rotation.y = 0.8;
    scene.add(keeper); keepers[key] = keeper;
    scene.add(signPost(place, place.name));
  }

  // Golden guide pillar: shader column with rising rings and a ground halo.
  const pillarMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv;
      void main(){ vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      void main(){
        float vertical = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
        float bands = 0.75 + 0.25 * sin(vUv.y * 44.0 - uTime * 2.6);
        float rim = 0.6 + 0.4 * abs(sin(vUv.x * 3.14159));
        gl_FragColor = vec4(vec3(1.0, 0.80, 0.38), vertical * bands * rim * 0.07);
      }`,
  });
  const pillarGroup = new THREE.Group();
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.1, 165, 24, 1, true), pillarMat);
  pillar.position.y = 82;
  pillar.renderOrder = 4;
  pillarGroup.add(pillar);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.6, 165, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe9a8, transparent: true, opacity: 0.07,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
  core.position.y = 82; core.renderOrder = 4;
  pillarGroup.add(core);
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.14, 8, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffd24a, transparent: true, opacity: 0.5,
        depthWrite: false, blending: THREE.AdditiveBlending,
      }));
    ring.rotation.x = Math.PI / 2;
    ring.renderOrder = 4;
    ring.userData.phase = i / 3;
    pillarGroup.add(ring); rings.push(ring);
  }
  const halo = new THREE.Mesh(new THREE.CircleGeometry(7, 32),
    new THREE.MeshBasicMaterial({
      map: softDiscTexture('rgba(255,205,100,0.65)', 'rgba(255,205,100,0)'),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.35; halo.renderOrder = 2;
  pillarGroup.add(halo);
  scene.add(pillarGroup);

  return {
    colliders, keepers, pillar: pillarGroup, pillarMat, rings, beamPivot, gondolas,
    cableTop: top, cableBase: new THREE.Vector3(cb.x, cbY + 29.4, cb.z),
    fall, fallMat, smoke: smokePuffs, mist,
  };
}

// Animate chimney smoke and waterfall mist (called from the main loop).
export function animateLandmarks(world, t) {
  for (const sp of world.smoke) {
    const cycle = (t * 0.09 + sp.userData.phase) % 1;
    sp.position.set(
      sp.userData.baseX + cycle * 3.4 + Math.sin(t * 0.7 + sp.userData.phase * 9) * 0.5,
      sp.userData.baseY + cycle * 8.5,
      sp.userData.baseZ + cycle * 1.6);
    const sc = 1.6 + cycle * 5.2;
    sp.scale.set(sc, sc * 0.82, 1);
    sp.material.opacity = 0.34 * Math.sin(cycle * Math.PI);
  }
  for (const sp of world.mist) {
    sp.position.y = sp.userData.baseY + Math.sin(t * 0.45 + sp.userData.phase) * 1.6;
    sp.material.opacity = 0.15 + 0.07 * Math.sin(t * 0.6 + sp.userData.phase * 2);
  }
  world.fallMat.uniforms.uTime.value = t;
  world.pillarMat.uniforms.uTime.value = t;
  for (const ring of world.rings) {
    const cycle = (t * 0.14 + ring.userData.phase) % 1;
    ring.position.y = 2 + cycle * 46;
    const sc = 1 + cycle * 0.7;
    ring.scale.set(sc, sc, 1);
    ring.material.opacity = 0.55 * (1 - cycle);
  }
}
