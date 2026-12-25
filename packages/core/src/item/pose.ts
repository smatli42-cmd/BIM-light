// Poloha tvaru v uložení (STAV-nabytek-atyp / panel 2): šablona panelu stojí zády (y = 0) k ploše. Na vodorovné
// ploše se proto položí lícem nahoru nebo dolů, na svislé se otočí v ploše o libovolný úhel. Mění se tvar kusu, ne
// jeho soustava – půdorys, pohled, řez, 3D, IFC i přichytávání z něj čtou beze změny.
import type { Vec3 } from '../covering/frame.ts';
import { templatePlan } from '../item-template/plan.ts';
import type { PartSolid } from '../item-template/parts.ts';
import { mapMesh, pointsBox, type TriMesh } from '../mesh/index.ts';
import { isUpright } from './mount-types.ts';
import { prismsOf } from './shape-solids.ts';
import type { ItemTemplate } from './templates/spec.ts';
import type { Item, ItemBox, ItemCut, ItemShape } from './types.ts';

/** Leží lícem nahoru, visí lícem dolů, nebo stojí otočený o `deg` (v soustavě kusu, od osy x k ose z). */
export type Pose = { readonly kind: 'lie' | 'hang' } | { readonly kind: 'spin'; readonly deg: number };

const norm = (a: number) => ((a % 360) + 360) % 360;

/** Poloha tvaru podle uložení; null = jak ho nakreslila šablona. */
export function poseOf(t: Pick<ItemTemplate, 'panel'>, it: Pick<Item, 'mount' | 'mirrored'>): Pose | null {
  const m = it.mount;
  if (m?.kind === 'between') return m.pose === 'seat' && t.panel ? { kind: 'lie' } : null;
  if (m?.kind !== 'face') return null;
  if (!isUpright(m.side)) return t.panel ? { kind: m.side === 'top' ? 'lie' : 'hang' } : null;
  // Zrcadlený kus má osu x obráceně, úhel v ploše se proto v jeho soustavě otočí.
  const deg = norm(it.mirrored ? -m.angle : m.angle);
  return deg ? { kind: 'spin', deg } : null;
}

interface Turn {
  readonly to: (p: Vec3) => Vec3;
  readonly size: Pick<ItemShape, 'width' | 'depth' | 'height'>;
}

function turnOf(s: ItemShape, pose: Pose): Turn {
  const { width: w, depth: d, height: h } = s;
  if (pose.kind !== 'spin') {
    const size = { width: w, depth: h, height: d };
    return pose.kind === 'lie'
      ? { size, to: (p) => ({ x: p.x, y: h - p.z, z: p.y }) }
      : { size, to: (p) => ({ x: p.x, y: p.z, z: d - p.y }) };
  }
  const a = (pose.deg * Math.PI) / 180;
  // Čtvrtotáčka bez zaokrouhlovacího šumu: hrany zůstanou rovné.
  const clean = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v);
  const [c, q] = [clean(Math.cos(a)), clean(Math.sin(a))];
  const [width, height] = [w * Math.abs(c) + h * Math.abs(q), w * Math.abs(q) + h * Math.abs(c)];
  return {
    size: { width, depth: d, height },
    to: (p) => {
      const [x, z] = [p.x - w / 2, p.z - h / 2];
      return { x: width / 2 + x * c - z * q, y: p.y, z: height / 2 + x * q + z * c };
    },
  };
}

function turnedBox(b: ItemBox, to: Turn['to'], mesh: (m: TriMesh) => TriMesh): ItemBox {
  const pieces = b.mesh ? undefined : prismsOf(b).map((p) => ({ a: p.a.map(to), b: p.b.map(to) }));
  const own = b.mesh && mesh(b.mesh);
  const pts = own?.points ?? pieces?.flatMap((p) => [...p.a, ...p.b]) ?? [];
  const { round: _r, ...rest } = b;
  return {
    ...rest,
    ...(pts.length && pointsBox(pts)),
    ...(pieces && { pieces }),
    ...(own && { mesh: own }),
    ...(b.skin && { skin: mesh(b.skin) }),
    ...(b.cord && { cord: { line: b.cord.line.map(to), on: mesh(b.cord.on) } }),
  };
}

/** Výřez otočený v ploše: střed se posune, tvar nese úhel. */
function turnedCut(c: ItemCut, to: Turn['to'], deg: number): ItemCut {
  const p = to({ x: c.x + c.dx / 2, y: c.y, z: c.z + c.dz / 2 });
  return { ...c, x: p.x - c.dx / 2, z: p.z - c.dz / 2, angle: deg };
}

const planSolid = (b: ItemBox, i: number): PartSolid => ({
  ...{ part: `${b.role}:${i}`, name: b.name ?? b.role, role: b.role },
  ...{ x: b.x, y: b.y, z: b.z, dx: b.dx, dy: b.dy, dz: b.dz, r: 0, cut: false },
  ...(b.pieces && { kind: 'extrusion' as const, pieces: b.pieces }),
  ...(b.mesh && { mesh: b.mesh }),
  ...(b.inside && { inside: b.inside }),
  ...(b.cord && { cord: b.cord }),
});

function turned(s: ItemShape, pose: Pose): ItemShape {
  const { to, size } = turnOf(s, pose);
  // Díly drží společné sítě (lem na potahu): stejná síť se převede jednou.
  const done = new Map<TriMesh, TriMesh>();
  const mesh = (m: TriMesh) => {
    const out = done.get(m) ?? mapMesh(m, to);
    done.set(m, out);
    return out;
  };
  const boxes = s.boxes.map((b) => turnedBox(b, to, mesh));
  const cuts = pose.kind === 'spin' ? s.cuts?.map((c) => turnedCut(c, to, pose.deg)) : undefined;
  return {
    ...size,
    boxes,
    ...(cuts?.length && { cuts }),
    plan: templatePlan(boxes.map(planSolid), 'free', false),
  };
}

const DONE = new WeakMap<ItemShape, Map<string, ItemShape>>();

/** Tvar v poloze; stejný tvar a poloha = stejný objekt (umístěné sítě si ho pamatují). */
export function posedShape(s: ItemShape, pose: Pose | null): ItemShape {
  if (!pose) return s;
  const key = pose.kind === 'spin' ? String(pose.deg) : pose.kind;
  const known = DONE.get(s) ?? new Map<string, ItemShape>();
  DONE.set(s, known);
  const old = known.get(key);
  if (old) return old;
  if (known.size > 40) known.clear();
  const out = turned(s, pose);
  known.set(key, out);
  return out;
}
