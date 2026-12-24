// Dusk sky, aurora ribbons, stars and falling snow for Snowcanyon.
import * as THREE from 'three';
import { seededRandom } from './terrain.js';

export function buildSky(scene) {
  // Gradient dome: indigo zenith melting into a peach horizon.
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 32, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {},
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP;
        void main(){
          float h = normalize(vP).y;
          vec3 zen = vec3(0.10,0.14,0.34);
          vec3 mid = vec3(0.45,0.34,0.58);
          vec3 hor = vec3(0.99,0.62,0.38);
          vec3 c = h > 0.22 ? mix(mid, zen, smoothstep(0.22,0.75,h))
                            : mix(hor, mid, smoothstep(-0.04,0.22,h));
          float sun = pow(max(dot(normalize(vP), normalize(vec3(-0.55,0.10,-0.8))),0.0), 90.0);
          c += vec3(1.0,0.55,0.25) * sun * 0.9;
          gl_FragColor = vec4(c,1.0);
        }`,
    }));
  scene.add(dome);
  scene.fog = new THREE.Fog(0x8d7bb0, 320, 1350);

  // Stars fading in overhead.
  const rand = seededRandom(777);
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const a = rand() * Math.PI * 2, e = 0.25 + rand() * 1.2, r = 1380;
    starPos.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false,
  })));

  // Aurora ribbons: translucent waving bands in the northern sky.
  const auroras = [];
  for (let band = 0; band < 3; band++) {
    const geo = new THREE.PlaneGeometry(1500, 90 + band * 34, 96, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: [0x3dffb0, 0x2fd6ff, 0x9d6bff][band], transparent: true,
      opacity: 0.16 - band * 0.035, side: THREE.DoubleSide, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(-120 + band * 90, 430 + band * 65, -820 - band * 60);
    mesh.rotation.x = 0.32;
    scene.add(mesh); auroras.push(mesh);
  }

  // Falling snow around the camera.
  const snowCount = 2600;
  const snowGeo = new THREE.BufferGeometry();
  const snowPos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos.set([(rand() - 0.5) * 260, rand() * 130, (rand() - 0.5) * 260], i * 3);
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({
    color: 0xffffff, size: 0.32, transparent: true, opacity: 0.85,
  }));
  scene.add(snow);

  return { auroras, snow };
}

export function animateSky(sky, t, cameraPos) {
  sky.auroras.forEach((mesh, band) => {
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, Math.sin(x * 0.008 + t * (0.35 + band * 0.12) + band * 2.1) * 46);
    }
    pos.needsUpdate = true;
    mesh.material.opacity = 0.07 + 0.03 * Math.sin(t * 0.4 + band * 1.7);
  });
  const sp = sky.snow.geometry.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    let y = sp.getY(i) - 0.14 - (i % 5) * 0.02;
    if (y < 0) y = 130;
    sp.setY(i, y);
    sp.setX(i, sp.getX(i) + Math.sin(t * 1.3 + i) * 0.012);
  }
  sp.needsUpdate = true;
  sky.snow.position.set(cameraPos.x, cameraPos.y - 18, cameraPos.z);
}
