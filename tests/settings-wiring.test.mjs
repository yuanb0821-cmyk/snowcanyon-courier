// Static wiring checks for the settings panel: every slider in the HTML
// is bound in main.js, sensitivity scales the drag-look math, camera /
// move-speed / volume settings reach their consumers, and values persist
// to localStorage. (Browser CLI is unavailable in this environment, so
// the live drag test is replaced by these + the movement unit tests.)
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../game/index.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('../game/src/main.js', import.meta.url), 'utf8');
let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name); }
}
for (const id of ['setSens', 'setCam', 'setSpeed', 'setVol', 'oSens', 'oCam', 'oSpeed', 'oVol',
                  'settings', 'gearBtn', 'setClose', 'setReset', 'modeToast']) {
  check('html has #' + id, html.includes('id="' + id + '"'));
  check('main binds #' + id, main.includes("getElementById('" + id + "')"));
}
check('sensitivity scales drag yaw', /camYaw -= .*settings\.sensitivity/.test(main));
check('sensitivity scales drag pitch', /camPitch = THREE\.MathUtils\.clamp\([\s\S]*?settings\.sensitivity/.test(main));
check('camera distance setting drives camDistTarget', main.includes('settings.camDist + MODE_CAM_OFFSET'));
check('move speed setting reaches moveCourier', /moveCourier\(state, input, dt,[\s\S]*?settings\.moveSpeed \* herd\.boostScale\(elapsed\)[\s\S]*?sideQuests\.blessingScale\(elapsed\) \* soak\.scale\(elapsed\), camYaw\)/.test(main));
check('volume setting drives wind gain', main.includes('settings.volume *'));
check('settings persist to localStorage', main.includes('localStorage.setItem(SETTINGS_KEY'));
check('settings load from localStorage', main.includes('localStorage.getItem(SETTINGS_KEY'));
check('Esc/Tab toggles panel', main.includes("k === 'escape' || k === 'tab'"));
check('mode switch has transition blend', main.includes('applyVehicleBlend') && main.includes('transition'));
check('no glide teleport on switch', !main.includes('groundHeight(state.pos.x, state.pos.z) + 26'));
check('collision resolved every frame', main.includes('resolveCollisions(state.pos'));
check('camera collision resolved', main.includes('resolveCollisions(camPos'));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
