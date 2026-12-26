// Dusk sky for Snowcanyon: layered gradient dome with a low sun and its
// glow, soft cloud sprites, shader aurora curtains with vertical rays,
// round twinkling stars and soft round falling snow.
import * as THREE from 'three';
import { seededRandom } from './terrain.js';

// Soft radial sprite texture shared by snow, stars, clouds and glows.
export function softDiscTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.55)'));
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildSky(scene) {
  // Gradient dome: indigo zenith, violet band, peach horizon, sun disc and
  // a wide warm halo around it, plus a faint counter-glow opposite.
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 40, 22),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {},
      vertexShader: `varying vec3 vP;
        void main(){ vP = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec3 vP;
        void main(){
          vec3 dir = normalize(vP);
          float h = dir.y;
          vec3 zen = vec3(0.016, 0.03, 0.13);
          vec3 up  = vec3(0.09, 0.10, 0.34);
          vec3 mid = vec3(0.34, 0.20, 0.50);
          vec3 hor = vec3(1.12, 0.47, 0.19);
          vec3 low = vec3(0.42, 0.24, 0.34);
          vec3 c = mix(low, hor, smoothstep(-0.16, 0.015, h));
          c = mix(c, mid, smoothstep(0.012, 0.13, h));
          c = mix(c, up,  smoothstep(0.13, 0.38, h));
          c = mix(c, zen, smoothstep(0.38, 0.75, h));
          vec3 sunDir = normalize(vec3(-0.52, 0.055, -0.85));
          float s = max(dot(dir, sunDir), 0.0);
          c += vec3(1.0, 0.48, 0.20) * pow(s, 7.0) * 0.52;    // wide halo
          c += vec3(1.0, 0.55, 0.24) * pow(s, 42.0) * 0.85;   // inner glow
          c += vec3(1.0, 0.78, 0.52) * smoothstep(0.9993, 0.99975, s) * 1.6; // disc
          float anti = max(dot(dir, normalize(vec3(0.52, 0.10, 0.85))), 0.0);
          c += vec3(0.35, 0.22, 0.38) * pow(anti, 5.0) * 0.22; // earth shadow tint
          // Stratified dusk cloud bands + dither against colour banding.
          float strata = sin(h * 90.0 + sin(atan(dir.z, dir.x) * 3.0) * 2.4);
          float bandAmt = smoothstep(0.02, 0.10, h) * smoothstep(0.42, 0.16, h);
          c *= 1.0 - bandAmt * smoothstep(0.35, 0.95, strata) * 0.07;
          c += vec3(0.9, 0.45, 0.25) * bandAmt * smoothstep(0.75, 1.0, -strata) * 0.05;
          float dith = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          c += (dith - 0.5) * 0.012;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
  scene.add(dome);
  scene.fog = new THREE.Fog(0x7d679f, 150, 960);

  const rand = seededRandom(777);
  const disc = softDiscTexture();

  // Stars: round, varied sizes, brighter overhead.
  const starCount = 1400;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const a = rand() * Math.PI * 2, e = 0.16 + Math.pow(rand(), 0.7) * 1.3, r = 1390;
    starPos.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3);
    const b = 0.35 + rand() * 0.65;
    const warm = rand() > 0.82;
    starCol.set(warm ? [b, b * 0.88, b * 0.72] : [b * 0.9, b * 0.95, b], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    map: disc, size: 3.8, sizeAttenuation: false, vertexColors: true,
    transparent: true, opacity: 0.9, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending,
  })));

  // Crescent moon high in the east.
  const moonCv = document.createElement('canvas'); moonCv.width = moonCv.height = 128;
  const mctx = moonCv.getContext('2d');
  mctx.fillStyle = 'rgba(245,242,230,1)';
  mctx.beginPath(); mctx.arc(58, 64, 34, 0, Math.PI * 2); mctx.fill();
  mctx.globalCompositeOperation = 'destination-out';
  mctx.beginPath(); mctx.arc(78, 54, 30, 0, Math.PI * 2); mctx.fill();
  const moonTex = new THREE.CanvasTexture(moonCv);
  moonTex.colorSpace = THREE.SRGBColorSpace;
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({
    map: moonTex, transparent: true, opacity: 0.95, fog: false, depthWrite: false,
  }));
  moon.position.set(760, 640, 520);
  moon.scale.setScalar(150);
  scene.add(moon);

  // Dusk cloud banks: stretched soft sprites tinted peach below, violet above.
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2;
    const r = 1050 + rand() * 320;
    const y = 190 + rand() * 330;
    const warmSide = Math.cos(a + 2.2) * 0.5 + 0.5; // toward the sun
    const col = new THREE.Color(0x8d7bb8).lerp(new THREE.Color(0xffb287), warmSide * 0.75);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: disc, color: col, transparent: true,
      opacity: 0.26 + rand() * 0.26, depthWrite: false, fog: false,
    }));
    sp.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    sp.scale.set(420 + rand() * 520, 60 + rand() * 90, 1);
    scene.add(sp); clouds.push(sp);
  }

  // Aurora curtains: shader ribbons with soft edges and vertical rays.
  const auroras = [];
  const auroraCols = [
    [new THREE.Color(0x2bff9e), new THREE.Color(0x1e9e8f)],
    [new THREE.Color(0x35d6ff), new THREE.Color(0x2b6bff)],
    [new THREE.Color(0x9d6bff), new THREE.Color(0xff5fa8)],
  ];
  for (let band = 0; band < 3; band++) {
    const geo = new THREE.PlaneGeometry(1650, 150 + band * 55, 128, 12);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false,
      uniforms: {
        uTime: { value: 0 },
        uBand: { value: band },
        uColA: { value: auroraCols[band][0] },
        uColB: { value: auroraCols[band][1] },
        uStrength: { value: 0.88 - band * 0.16 },
      },
      vertexShader: `varying vec2 vUv; uniform float uTime; uniform float uBand;
        void main(){
          vUv = uv;
          vec3 p = position;
          float wave = sin(uv.x * 9.0 + uTime * 0.22 + uBand * 2.1) * 55.0
                     + sin(uv.x * 23.0 - uTime * 0.13 + uBand) * 22.0;
          p.z += wave * (0.35 + uv.y);
          p.y += sin(uv.x * 6.0 + uTime * 0.16 + uBand * 1.3) * 26.0 * uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `varying vec2 vUv;
        uniform float uTime; uniform float uBand; uniform float uStrength;
        uniform vec3 uColA; uniform vec3 uColB;
        float hash(float n){ return fract(sin(n) * 43758.5453); }
        void main(){
          float rays = 0.55 + 0.45 * sin(vUv.x * 340.0
            + sin(vUv.x * 40.0 + uTime * 0.3) * 6.0 + uBand * 17.0);
          rays *= 0.7 + 0.3 * hash(floor(vUv.x * 220.0) + uBand * 91.0);
          float body = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.42, vUv.y);
          float ends = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
          float a = body * ends * rays * uStrength;
          a *= 0.82 + 0.18 * sin(uTime * 0.35 + uBand * 1.7 + vUv.x * 5.0);
          vec3 col = mix(uColA, uColB, vUv.y);
          gl_FragColor = vec4(col, a);
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(-140 + band * 110, 470 + band * 80, -860 - band * 70);
    mesh.rotation.x = 0.30;
    mesh.renderOrder = 2;
    scene.add(mesh); auroras.push(mesh);
  }

  // Falling snow around the camera: soft round flakes, two depths.
  const snowCount = 3200;
  const snowPos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos.set([(rand() - 0.5) * 280, rand() * 140, (rand() - 0.5) * 280], i * 3);
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({
    map: disc, color: 0xffffff, size: 0.55, transparent: true, opacity: 0.8,
    depthWrite: false,
  }));
  scene.add(snow);

  return { auroras, snow, clouds };
}

export function animateSky(sky, t, cameraPos) {
  for (const mesh of sky.auroras) mesh.material.uniforms.uTime.value = t;
  sky.clouds.forEach((sp, i) => {
    sp.position.x += Math.sin(t * 0.01 + i) * 0.02;
  });
  const sp = sky.snow.geometry.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    let y = sp.getY(i) - 0.11 - (i % 5) * 0.018;
    if (y < 0) y = 140;
    sp.setY(i, y);
    sp.setX(i, sp.getX(i) + Math.sin(t * 1.2 + i * 0.7) * 0.014);
  }
  sp.needsUpdate = true;
  sky.snow.position.set(cameraPos.x, cameraPos.y - 20, cameraPos.z);
}
