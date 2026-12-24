// The courier: a red-coated post carrier who walks, rides a snowmobile
// and glides on a wing, switching with the 1 / 2 / 3 keys.
import * as THREE from 'three';
import { groundHeight } from './terrain.js';

export const MODES = {
  walk:       { label: 'On foot · 步行',        speed: 15, turn: 2.6 },
  snowmobile: { label: 'Snowmobile · 雪地摩托', speed: 46, turn: 1.7 },
  glide:      { label: 'Gliding · 滑翔翼',      speed: 40, turn: 1.35 },
};

export function buildCourier(scene) {
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.66, 1.2, 6, 14), coat);
  body.position.y = 1.45; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xf2c49b, roughness: 0.65 }));
  head.position.y = 2.88; head.castShadow = true; g.add(head);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.5, 16),
    new THREE.MeshStandardMaterial({ color: 0x2e4a7a, roughness: 0.9 }));
  hat.position.y = 3.32; g.add(hat);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }));
  pom.position.y = 3.66; g.add(pom);
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xffd98a, roughness: 0.9 });
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.17, 8, 20), scarfMat);
  scarf.position.y = 2.48; scarf.rotation.x = Math.PI / 2; g.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.15, 0.1), scarfMat);
  scarfTail.position.set(0.25, 1.95, -0.55); scarfTail.rotation.x = 0.35; g.add(scarfTail);
  // Mail satchel with a glowing letter poking out.
  const satchel = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 }));
  satchel.position.set(0, 1.55, -0.72); satchel.castShadow = true; g.add(satchel);
  const letter = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.5, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xfff6dd }));
  letter.position.set(0, 2.12, -0.72); letter.rotation.z = 0.18; g.add(letter);
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.8, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x2c3550, roughness: 0.9 }));
    leg.position.set(0.3 * side, 0.55, 0); g.add(leg); legs.push(leg);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.85, 4, 8), coat);
    arm.position.set(0.82 * side, 1.85, 0); arm.rotation.z = 0.35 * side; g.add(arm);
  }

  // Snowmobile parked under the courier in ride mode.
  const sled = new THREE.Group();
  const sledBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xd94f30, roughness: 0.45, metalness: 0.25 }));
  sledBody.position.y = 0.75; sledBody.castShadow = true; sled.add(sledBody);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.78, 1.5, 4),
    new THREE.MeshStandardMaterial({ color: 0xb23a30, roughness: 0.5 }));
  nose.position.set(0, 0.8, 2.35); nose.rotation.x = Math.PI / 2; nose.rotation.y = Math.PI / 4; sled.add(nose);
  const shield = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.95),
    new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  shield.position.set(0, 1.55, 1.25); shield.rotation.x = -0.42; sled.add(shield);
  const headlamp = new THREE.PointLight(0xffe2a8, 320, 70, 1.8);
  headlamp.position.set(0, 1.1, 2.6); sled.add(headlamp);
  const lampDot = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff2c0 }));
  lampDot.position.set(0, 1.0, 2.55); sled.add(lampDot);
  for (const side of [-1, 1]) {
    const ski = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 2.1),
      new THREE.MeshStandardMaterial({ color: 0x22242e, roughness: 0.6 }));
    ski.position.set(0.62 * side, 0.16, 1.55); sled.add(ski);
  }
  sled.visible = false; g.add(sled);

  // Glider wing that unfolds overhead in glide mode.
  const wing = new THREE.Group();
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xff8a4a, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x662200,
  });
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.09, 1.7), wingMat);
    panel.position.set(2.25 * side, 0, -0.25);
    panel.rotation.z = 0.16 * side; panel.rotation.y = -0.22 * side;
    panel.castShadow = true; wing.add(panel);
  }
  wing.position.y = 3.95; wing.visible = false; g.add(wing);

  scene.add(g);
  return { group: g, legs, scarfTail, sled, wing };
}

// Advance the courier one frame. Returns the new state for the HUD.
export function moveCourier(state, input, dt) {
  const mode = MODES[state.mode];
  if (input.left) state.heading += mode.turn * dt;
  if (input.right) state.heading -= mode.turn * dt;
  const throttle = (input.forward ? 1 : 0) - (input.back ? 0.45 : 0);
  const target = throttle * mode.speed * (input.hurry ? 1.55 : 1);
  state.speed += (target - state.speed) * Math.min(1, dt * (state.mode === 'glide' ? 0.9 : 2.4));
  if (state.mode === 'glide' && state.speed < 16) state.speed = 16; // wing keeps flying
  const vx = Math.sin(state.heading) * state.speed;
  const vz = Math.cos(state.heading) * state.speed;
  state.pos.x = THREE.MathUtils.clamp(state.pos.x + vx * dt, -430, 430);
  state.pos.z = THREE.MathUtils.clamp(state.pos.z + vz * dt, -430, 430);
  const ground = groundHeight(state.pos.x, state.pos.z);
  if (state.mode === 'glide') {
    const climb = input.jump ? 9 : 0;
    state.pos.y += (climb - 3.2) * dt;
    if (state.pos.y < ground + 2.2) state.pos.y = ground + 2.2;
    if (state.pos.y > ground + 130) state.pos.y = ground + 130;
  } else {
    if (input.jump && state.pos.y <= ground + 0.05) state.vy = 8.5;
    state.vy -= 26 * dt;
    state.pos.y += state.vy * dt;
    if (state.pos.y < ground) { state.pos.y = ground; state.vy = 0; }
  }
  return state;
}
