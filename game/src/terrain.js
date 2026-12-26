// Snowcanyon terrain: one analytic height field shared by the mesh, the
// player physics, tree placement and the minimap, so everything agrees.
// The mesh is smooth-shaded with layered vertex colours (snow, blue shadow
// snow, exposed rock strata, warm dusk-lit crests) plus a procedural detail
// and sparkle pass in the shader, a frozen river ribbon down the canyon and
// two rings of distant peaks for depth.
import * as THREE from 'three';

export const WORLD = 900; // metres across, centred on the origin

// Landmark anchors (x, z). The canyon river runs north-south near x = -40.
export const PLACES = {
  village:   { x: 150,  z: 210,  name: 'Ember Village',   cn: '木屋村' },
  lake:      { x: -190, z: 120,  name: 'Mirror Ice Lake', cn: '冰湖' },
  waterfall: { x: -70,  z: -150, name: 'Veil Falls',      cn: '瀑布峡谷' },
  cable:     { x: 210,  z: -60,  name: 'Cable Station',   cn: '缆车站' },
  lighthouse:{ x: -260, z: -300, name: 'Aurora Lighthouse', cn: '山顶灯塔' },
  grotto:    { x: 320,  z: 110,  name: 'Crystal Grotto',  cn: '冰洞温泉' },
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
  const groD = Math.hypot(x - PLACES.grotto.x, z - PLACES.grotto.z);
  h = THREE.MathUtils.lerp(22, h, THREE.MathUtils.smoothstep(groD, 62, 140)); // grotto shelf
  const fallD = Math.hypot(x - PLACES.waterfall.x, z - PLACES.waterfall.z);
  h = THREE.MathUtils.lerp(-10, h, THREE.MathUtils.smoothstep(fallD, 40, 110));
  return h;
}

// Small deterministic value-noise for colour breakup (no textures needed).
function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function valueNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(hash2(xi, zi), hash2(xi + 1, zi), u),
    THREE.MathUtils.lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
function fbm(x, z) {
  return 0.55 * valueNoise(x, z) + 0.3 * valueNoise(x * 2.3, z * 2.3)
       + 0.15 * valueNoise(x * 5.1, z * 5.1);
}

export function buildTerrain(scene) {
  const seg = 300;
  const geo = new THREE.PlaneGeometry(WORLD, WORLD, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const snowHi  = new THREE.Color(0xf8ead2); // sun-kissed crest snow
  const snow    = new THREE.Color(0xc9d2f0);
  const snowLow = new THREE.Color(0x8798c8); // blue shadow snow in the dips
  const rock    = new THREE.Color(0x3e4258);
  const rockDk  = new THREE.Color(0x272b40);
  const scrub   = new THREE.Color(0x33473f); // dark alpine scrub under thin snow
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = groundHeight(x, z);
    pos.setY(i, h);
    const gx = groundHeight(x + 5, z) - groundHeight(x - 5, z);
    const gz = groundHeight(x, z + 5) - groundHeight(x, z - 5);
    const slope = Math.hypot(gx, gz) / 10;              // ~tan of slope angle
    const n = fbm(x * 0.02 + 9, z * 0.02 - 4);
    const nFine = fbm(x * 0.11, z * 0.11);
    // Base snow: blue in the hollows, warm white up high, noise-broken.
    c.copy(snowLow).lerp(snow, THREE.MathUtils.clamp(0.35 + h / 70, 0, 1));
    c.lerp(snowHi, THREE.MathUtils.clamp((h - 38) / 70, 0, 0.75));
    c.offsetHSL(0, 0, (n - 0.5) * 0.055 + (nFine - 0.5) * 0.03);
    // Thin-snow scrub patches on gentle mid slopes.
    const scrubAmt = THREE.MathUtils.smoothstep(n, 0.58, 0.78)
      * (1 - THREE.MathUtils.smoothstep(slope, 0.55, 1.0))
      * THREE.MathUtils.clamp(1 - Math.abs(h - 6) / 42, 0, 1);
    c.lerp(scrub, scrubAmt * 0.5);
    // Exposed rock on steep faces, banded into strata by height.
    const rockAmt = THREE.MathUtils.smoothstep(slope, 0.62, 1.25);
    if (rockAmt > 0) {
      const strata = 0.5 + 0.5 * Math.sin(h * 0.55 + n * 3.0);
      const rc = rock.clone().lerp(rockDk, strata * 0.8);
      // Snow clings to the ledges even on cliffs.
      rc.lerp(snow, Math.max(0, 0.35 - slope * 0.22) * (0.4 + nFine * 0.6));
      c.lerp(rc, rockAmt * 0.92);
    }
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.94, metalness: 0.0,
  });
  // Procedural micro-detail: wind-packed drifts and snow sparkle glints.
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWp;
        float scHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float scNoise(vec2 p){
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(scHash(i), scHash(i + vec2(1, 0)), u.x),
                     mix(scHash(i + vec2(0, 1)), scHash(i + vec2(1, 1)), u.x), u.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float drift = scNoise(vWp.xz * 0.16) * 0.6 + scNoise(vWp.xz * 0.55) * 0.4;
          diffuseColor.rgb *= 0.93 + drift * 0.13;
          float glint = step(0.9948, scHash(floor(vWp.xz * 2.6)));
          diffuseColor.rgb += glint * vec3(0.7, 0.62, 0.5);
        }`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);

  buildRiver(scene);
  buildDistantPeaks(scene);
  return mesh;
}

// Frozen river ribbon winding down the canyon floor, catching the dusk.
function buildRiver(scene) {
  const pts = [];
  const N = 90;
  for (let i = 0; i <= N; i++) {
    const z = -WORLD / 2 + (i / N) * WORLD;
    const x = -40 + 55 * Math.sin(z * 0.006);
    pts.push(new THREE.Vector3(x, 0, z));
  }
  const positions = [], uvs = [], index = [];
  pts.forEach((p, i) => {
    const next = pts[Math.min(i + 1, N)], prev = pts[Math.max(i - 1, 0)];
    const dir = next.clone().sub(prev).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const w = 13 + 5 * Math.sin(i * 0.7);
    for (const s of [-1, 1]) {
      const vx = p.x + side.x * w * s, vz = p.z + side.z * w * s;
      positions.push(vx, groundHeight(vx, vz) + 0.55, vz);
      uvs.push(s * 0.5 + 0.5, i / N * 22);
    }
    if (i < N) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vWp;
      void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0);
        vWp = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vWp; uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      void main(){
        float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float flow = 0.5 + 0.5 * sin(vUv.y * 26.0 - uTime * 1.6
                     + sin(vUv.x * 9.0) * 2.2);
        float crack = step(0.965, hash(floor(vec2(vUv.x * 7.0, vUv.y * 60.0))));
        vec3 deep = vec3(0.13, 0.30, 0.48);
        vec3 sky  = vec3(0.62, 0.62, 0.86);
        vec3 col = mix(deep, sky, 0.35 + flow * 0.4);
        col += crack * 0.25;
        gl_FragColor = vec4(col, edge * 0.88);
      }`,
  });
  const river = new THREE.Mesh(geo, mat);
  river.renderOrder = 1;
  scene.add(river);
  scene.userData.riverMat = mat;
}

// Two silhouette rings of far peaks so the horizon has layers, not a wall.
// Heights follow smooth layered sines (a ridgeline, not a sawtooth), with a
// snowline row partway down each face.
function buildDistantPeaks(scene) {
  // Snow plain skirt filling the gap between the playfield and the peaks.
  const skirt = new THREE.Mesh(new THREE.CircleGeometry(1550, 48),
    new THREE.MeshBasicMaterial({ color: 0x5d6396, fog: true }));
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.y = -16;
  scene.add(skirt);

  const rings = [
    { radius: 1040, height: 210, color: 0x585d90, snow: 0xa8add2, seed: 1.7 },
    { radius: 1340, height: 340, color: 0x454a76, snow: 0x8b91bc, seed: 4.9 },
  ];
  for (const ring of rings) {
    const count = 180;
    const positions = [], colors = [], index = [];
    const base = new THREE.Color(ring.color), cap = new THREE.Color(ring.snow);
    const c = new THREE.Color();
    const ridgeH = (a) => {
      const n = 0.52
        + 0.26 * Math.sin(a * 7 + ring.seed)
        + 0.16 * Math.sin(a * 13 - ring.seed * 2.2)
        + 0.10 * Math.sin(a * 29 + ring.seed * 4.1)
        + 0.06 * Math.sin(a * 53 - ring.seed);
      return ring.height * Math.max(0.16, n);
    };
    for (let i = 0; i <= count; i++) {
      const a = (i / count) * Math.PI * 2;
      const h = ridgeH(a);
      const r = ring.radius + Math.sin(a * 11 + ring.seed) * 55;
      const rows = [
        { y: h, rr: r, mix: 0.62 },
        { y: h * 0.52, rr: r + 26, mix: 0.16 },
        { y: -170, rr: r + 90, mix: -0.18 },
      ];
      for (const row of rows) {
        positions.push(Math.cos(a) * row.rr, row.y, Math.sin(a) * row.rr);
        if (row.mix >= 0) c.copy(base).lerp(cap, row.mix);
        else c.copy(base).multiplyScalar(0.82);
        colors.push(c.r, c.g, c.b);
      }
      if (i < count) {
        const k = i * 3;
        index.push(k, k + 3, k + 1, k + 1, k + 3, k + 4);
        index.push(k + 1, k + 4, k + 2, k + 2, k + 4, k + 5);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      vertexColors: true, fog: true, side: THREE.DoubleSide,
    }));
    scene.add(mesh);
  }
}

// Deterministic scatter so screenshots and playthroughs match.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
