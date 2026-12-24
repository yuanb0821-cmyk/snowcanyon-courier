// Snowcanyon terrain: one analytic height field shared by the mesh, the
// player physics, tree placement and the minimap, so everything agrees.
import * as THREE from 'three';

export const WORLD = 900; // metres across, centred on the origin

// Landmark anchors (x, z). The canyon river runs north-south near x = -40.
export const PLACES = {
  village:   { x: 150,  z: 210,  name: 'Ember Village',   cn: '木屋村' },
  lake:      { x: -190, z: 120,  name: 'Mirror Ice Lake', cn: '冰湖' },
  waterfall: { x: -70,  z: -150, name: 'Veil Falls',      cn: '瀑布峡谷' },
  cable:     { x: 210,  z: -60,  name: 'Cable Station',   cn: '缆车站' },
  lighthouse:{ x: -260, z: -300, name: 'Aurora Lighthouse', cn: '山顶灯塔' },
};

function ridge(x, z, seed) {
  return Math.sin(x * 0.011 + seed) * Math.cos(z * 0.013 - seed * 1.7)
       + 0.55 * Math.sin(x * 0.027 - seed * 2.3) * Math.sin(z * 0.021 + seed);
}

// Height of the snow at (x, z). A carved canyon, a flat ice lake, a village
// shelf and a lighthouse peak are blended into rolling alpine ridges.
export function groundHeight(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z)) / (WORLD / 2);
  let h = 26 * ridge(x, z, 1.3) + 10 * ridge(x * 1.9, z * 1.9, 4.1);
  h += Math.pow(Math.max(0, edge - 0.55), 2) * 420;            // rim mountains
  const canyon = Math.exp(-Math.pow((x + 40 + 55 * Math.sin(z * 0.006)) / 95, 2));
  h = h * (1 - canyon * 0.82) - canyon * 16;                    // river gorge
  const lakeD = Math.hypot(x - PLACES.lake.x, z - PLACES.lake.z);
  h = THREE.MathUtils.lerp(-6, h, THREE.MathUtils.smoothstep(lakeD, 85, 165));
  const vilD = Math.hypot(x - PLACES.village.x, z - PLACES.village.z);
  h = THREE.MathUtils.lerp(14, h, THREE.MathUtils.smoothstep(vilD, 55, 130));
  const cabD = Math.hypot(x - PLACES.cable.x, z - PLACES.cable.z);
  h = THREE.MathUtils.lerp(34, h, THREE.MathUtils.smoothstep(cabD, 45, 120));
  const lhD = Math.hypot(x - PLACES.lighthouse.x, z - PLACES.lighthouse.z);
  h += 95 * Math.exp(-Math.pow(lhD / 150, 2));                  // lighthouse peak
  const fallD = Math.hypot(x - PLACES.waterfall.x, z - PLACES.waterfall.z);
  h = THREE.MathUtils.lerp(-10, h, THREE.MathUtils.smoothstep(fallD, 40, 110));
  return h;
}

export function buildTerrain(scene) {
  const seg = 180;
  const geo = new THREE.PlaneGeometry(WORLD, WORLD, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const snow = new THREE.Color(0xf4f0ff), shade = new THREE.Color(0xb9c8ee);
  const rock = new THREE.Color(0x5a5f78), warm = new THREE.Color(0xffe3c2);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = groundHeight(x, z);
    pos.setY(i, h);
    const slope = Math.abs(groundHeight(x + 6, z) - h) + Math.abs(groundHeight(x, z + 6) - h);
    c.copy(snow).lerp(shade, THREE.MathUtils.clamp(0.5 - h / 90, 0, 0.75));
    if (slope > 7) c.lerp(rock, THREE.MathUtils.clamp((slope - 7) / 14, 0, 0.85));
    if (h > 55) c.lerp(warm, 0.25); // dusk light catches the high snow
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.92, metalness: 0.0, flatShading: true,
  }));
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// Deterministic scatter so screenshots and playthroughs match.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
