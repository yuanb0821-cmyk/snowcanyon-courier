// Collision for Snowcanyon: every solid thing in the world registers a
// simple footprint (circle, or oriented box for cabins) with a top height.
// A spatial hash keeps checks cheap with ~2000 registered obstacles
// (cabins, trees, rocks, towers, keepers). Resolution pushes the courier
// out horizontally along the shallowest exit, so she slides along walls
// instead of sticking or clipping through. Pure math, no three.js, so it
// can be unit-tested in node.

const CELL = 18;

export function buildCollisionIndex(colliders) {
  const grid = new Map();
  const key = (cx, cz) => cx + ':' + cz;
  for (const c of colliders) {
    const reach = c.type === 'obb' ? Math.hypot(c.hw, c.hd) : c.r;
    const x0 = Math.floor((c.x - reach) / CELL), x1 = Math.floor((c.x + reach) / CELL);
    const z0 = Math.floor((c.z - reach) / CELL), z1 = Math.floor((c.z + reach) / CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = key(cx, cz);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(c);
      }
    }
  }
  return { grid, count: colliders.length };
}

function nearby(index, x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  const out = [];
  const seen = new Set();
  for (let ix = cx - 1; ix <= cx + 1; ix++) {
    for (let iz = cz - 1; iz <= cz + 1; iz++) {
      const cell = index.grid.get(ix + ':' + iz);
      if (!cell) continue;
      for (const c of cell) {
        if (!seen.has(c)) { seen.add(c); out.push(c); }
      }
    }
  }
  return out;
}

// Push a point (pos.x/pos.z mutated) out of every obstacle it overlaps.
// `radius` is the courier's body radius, `feetY` her ground-level height:
// obstacles whose top is below her feet (she is gliding or jumping over
// them) do not block. Returns how many obstacles pushed her.
export function resolveCollisions(pos, feetY, radius, index) {
  // A few passes: pushing out of one obstacle can shove her into a
  // neighbouring one (cabin corner + fence, tree + rock).
  let total = 0;
  for (let pass = 0; pass < 3; pass++) {
    const pushes = resolveOnce(pos, feetY, radius, index);
    total += pushes;
    if (!pushes) break;
  }
  return total;
}

function resolveOnce(pos, feetY, radius, index) {
  let pushes = 0;
  for (const c of nearby(index, pos.x, pos.z)) {
    if (feetY > c.top - 0.4) continue; // cleared it vertically
    if (c.type === 'circle') {
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const min = c.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2);
      if (d < 1e-4) { pos.x = c.x + min; }
      else { pos.x = c.x + (dx / d) * min; pos.z = c.z + (dz / d) * min; }
      pushes++;
    } else { // obb: rotate into the box frame, clamp, push out
      const cos = Math.cos(-c.ry), sin = Math.sin(-c.ry);
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const hw = c.hw + radius, hd = c.hd + radius;
      if (Math.abs(lx) >= hw || Math.abs(lz) >= hd) continue;
      // Shallowest exit axis wins, so she slides along the wall.
      const penX = hw - Math.abs(lx), penZ = hd - Math.abs(lz);
      let nx = lx, nz = lz;
      if (penX < penZ) nx = Math.sign(lx || 1) * hw;
      else nz = Math.sign(lz || 1) * hd;
      const cosB = Math.cos(c.ry), sinB = Math.sin(c.ry);
      pos.x = c.x + nx * cosB - nz * sinB;
      pos.z = c.z + nx * sinB + nz * cosB;
      pushes++;
    }
  }
  return pushes;
}

// True if a point is inside any obstacle footprint (used by tests and the
// camera, which should never end up inside a cabin or the lighthouse).
export function isInsideObstacle(x, y, z, radius, index) {
  const probe = { x, z };
  const before = { ...probe };
  resolveCollisions(probe, y, radius, index);
  return probe.x !== before.x || probe.z !== before.z;
}
