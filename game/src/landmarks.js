// The five delivery landmarks of Snowcanyon, built from primitives with
// warm window light so each one reads at a glance in a screenshot.
import * as THREE from 'three';
import { PLACES, groundHeight, seededRandom } from './terrain.js';

const wood = new THREE.MeshStandardMaterial({ color: 0x6e4a2f, roughness: 0.9 });
const darkWood = new THREE.MeshStandardMaterial({ color: 0x4a3120, roughness: 0.95 });
const roofSnow = new THREE.MeshStandardMaterial({ color: 0xf7f3ff, roughness: 0.85 });
const windowGlow = new THREE.MeshBasicMaterial({ color: 0xffc46b });
const redPaint = new THREE.MeshStandardMaterial({ color: 0xb23a30, roughness: 0.7 });
const whitePaint = new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.75 });

function box(w, h, d, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function cabin(x, z, ry, scale = 1) {
  const g = new THREE.Group();
  const y = groundHeight(x, z);
  g.add(box(10, 6, 8, wood, 0, 3, 0));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 4.2, 4), roofSnow);
  roof.position.y = 8.1; roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.8);
  roof.castShadow = true; g.add(roof);
  g.add(box(1.2, 3, 1.2, darkWood, 2.6, 8.6, 0));               // chimney
  for (const wx of [-2.8, 0, 2.8]) g.add(box(1.5, 1.7, 0.15, windowGlow, wx, 3.4, 4.05));
  g.add(box(1.8, 3.4, 0.18, darkWood, 0, 1.7, -4.05));          // door
  const lamp = new THREE.PointLight(0xffb45e, 120, 48, 1.9);
  lamp.position.set(0, 4.5, 7); g.add(lamp);
  g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(scale);
  return g;
}

function signPost(place, text) {
  const g = new THREE.Group();
  const y = groundHeight(place.x, place.z);
  g.add(box(0.35, 5.4, 0.35, darkWood, 0, 2.7, 0));
  g.add(box(4.6, 1.15, 0.18, redPaint, 0, 4.9, 0));
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#b23a30'; ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#fff3da'; ctx.font = 'bold 52px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(text, 256, 84);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }));
  sign.position.set(0, 4.9, 0.11); g.add(sign);
  g.position.set(place.x + 7, y, place.z + 7);
  return g;
}

// A friendly post-keeper figure waiting at each landmark.
export function keeperFigure(coatColor) {
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.85 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 1.15, 6, 12), coat);
  body.position.y = 1.35; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0xf2c49b, roughness: 0.7 }));
  head.position.y = 2.72; head.castShadow = true; g.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.85, 14), redPaint);
  hat.position.y = 3.28; g.add(hat);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xffd98a, roughness: 0.9 }));
  scarf.position.y = 2.32; scarf.rotation.x = Math.PI / 2; g.add(scarf);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.85, 4, 8), coat);
  arm.position.set(0.78, 2.05, 0); arm.rotation.z = -2.25; g.add(arm); // waving
  g.userData.waveArm = arm;
  return g;
}

export function buildLandmarks(scene) {
  const keepers = {};
  const rand = seededRandom(20261224);

  // Ember Village: a ring of lit cabins around a post office.
  const v = PLACES.village;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, r = 26 + rand() * 20;
    scene.add(cabin(v.x + Math.cos(a) * r, v.z + Math.sin(a) * r, -a + Math.PI / 2, 0.9 + rand() * 0.45));
  }
  scene.add(cabin(v.x, v.z - 14, 0, 1.35)); // post office

  // Mirror Ice Lake: glassy disc with cracks and a fishing hut.
  const lake = new THREE.Mesh(new THREE.CircleGeometry(88, 48),
    new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.92 }));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(PLACES.lake.x, -5.4, PLACES.lake.z);
  lake.receiveShadow = true; scene.add(lake);
  scene.add(cabin(PLACES.lake.x + 34, PLACES.lake.z + 26, -0.6, 0.8));

  // Veil Falls: a translucent falling sheet into a misty plunge pool.
  const f = PLACES.waterfall;
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(15, 58, 1, 24),
    new THREE.MeshBasicMaterial({ color: 0xd8f2ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
  fall.position.set(f.x - 18, groundHeight(f.x, f.z) + 26, f.z);
  fall.rotation.y = Math.PI / 2.6;
  scene.add(fall);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(34, 36),
    new THREE.MeshStandardMaterial({ color: 0x7fc4de, roughness: 0.15, metalness: 0.3 }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(f.x, groundHeight(f.x, f.z) + 0.4, f.z);
  scene.add(pool);

  // Cable Station: tower, gondolas on a line up the eastern ridge.
  const cb = PLACES.cable, cbY = groundHeight(cb.x, cb.z);
  const tower = new THREE.Group();
  tower.add(box(2.2, 30, 2.2, darkWood, 0, 15, 0));
  tower.add(box(16, 1.2, 1.2, darkWood, 0, 29, 0));
  tower.position.set(cb.x, cbY, cb.z); scene.add(tower);
  scene.add(cabin(cb.x - 12, cb.z + 10, 0.5, 1.1));
  const top = new THREE.Vector3(cb.x + 190, cbY + 120, cb.z - 150);
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(cb.x - 8, cbY + 29, cb.z), top,
    new THREE.Vector3(cb.x + 8, cbY + 29, cb.z), top.clone().add(new THREE.Vector3(16, 0, 0)),
  ]);
  scene.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x2c2f3a })));
  const gondolas = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    g.add(box(4.4, 4.6, 4.4, redPaint, 0, -3.4, 0));
    g.add(box(4.7, 0.7, 4.7, roofSnow, 0, -0.9, 0));
    g.add(box(3.6, 1.6, 0.15, windowGlow, 0, -3.2, 2.25));
    scene.add(g); gondolas.push(g);
  }

  // Aurora Lighthouse: striped tower, rotating beam, keeper's cottage.
  const lh = PLACES.lighthouse, lhY = groundHeight(lh.x, lh.z);
  const towerG = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(4.6 - i * 0.45, 5.1 - i * 0.45, 7.5, 18),
      i % 2 ? redPaint : whitePaint);
    seg.position.y = 3.75 + i * 7.5; seg.castShadow = true; towerG.add(seg);
  }
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.4, 12), windowGlow);
  lampRoom.position.y = 39.5; towerG.add(lampRoom);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3.4, 12), darkWood);
  cap.position.y = 42.8; towerG.add(cap);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(16, 150, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  beam.rotation.z = Math.PI / 2; beam.position.x = 75;
  const beamPivot = new THREE.Group();
  beamPivot.add(beam); beamPivot.position.y = 39.5; towerG.add(beamPivot);
  const lhLight = new THREE.PointLight(0xffd98a, 900, 190, 1.8);
  lhLight.position.y = 39.5; towerG.add(lhLight);
  towerG.position.set(lh.x, lhY, lh.z); scene.add(towerG);
  scene.add(cabin(lh.x + 16, lh.z + 12, 2.4, 0.9));

  // Pine forest: instanced trunks and snowy canopies on the gentler slopes.
  const treeCount = 900;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.45, 3.2, 6), darkWood, treeCount);
  const canopy = new THREE.InstancedMesh(new THREE.ConeGeometry(2.5, 8.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x2e5d4f, roughness: 0.95, flatShading: true }), treeCount);
  const snowCap = new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 4.6, 8), roofSnow, treeCount);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let placed = 0, guard = 0;
  while (placed < treeCount && guard++ < 20000) {
    const x = (rand() - 0.5) * 860, z = (rand() - 0.5) * 860;
    const h = groundHeight(x, z);
    if (h < -4 || h > 68) continue;
    if (Object.values(PLACES).some(pl => Math.hypot(x - pl.x, z - pl.z) < 34)) continue;
    const sc = 0.8 + rand() * 1.15;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * Math.PI * 2);
    p.set(x, h + 1.4 * sc, z); s.setScalar(sc);
    m.compose(p, q, s); trunk.setMatrixAt(placed, m);
    p.y = h + 6.4 * sc; m.compose(p, q, s); canopy.setMatrixAt(placed, m);
    p.y = h + 8.6 * sc; m.compose(p, q, s); snowCap.setMatrixAt(placed, m);
    placed++;
  }
  trunk.count = canopy.count = snowCap.count = placed;
  canopy.castShadow = true;
  scene.add(trunk, canopy, snowCap);

  // Keepers and signs at every stop on the route.
  const coatColors = { village: 0xb23a30, lake: 0x2e6da4, waterfall: 0x2e8b6e, cable: 0xd98a2b, lighthouse: 0x5b4a9e };
  for (const [key, place] of Object.entries(PLACES)) {
    const keeper = keeperFigure(coatColors[key]);
    keeper.position.set(place.x + 4, groundHeight(place.x + 4, place.z + 4), place.z + 4);
    scene.add(keeper); keepers[key] = keeper;
    scene.add(signPost(place, place.name));
  }

  // Golden guide pillar marking the current delivery target.
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, 150, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffcf6e, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
  pillar.position.y = 75;
  const pillarGroup = new THREE.Group(); pillarGroup.add(pillar);
  scene.add(pillarGroup);

  return { keepers, pillar: pillarGroup, beamPivot, gondolas, cableTop: top, cableBase: new THREE.Vector3(cb.x, cbY + 29, cb.z), fall };
}
