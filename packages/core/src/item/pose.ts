// Poloha tvaru v uložení (STAV-nabytek-atyp / panel 2): šablona panelu stojí zády (y = 0) k ploše. Na vodorovné
// ploše se proto položí lícem nahoru nebo dolů, na svislé se otočí v ploše o libovolný úhel. Mění se tvar kusu, ne
// jeho soustava – půdorys, pohled, řez, 3D, IFC i přichytávání z něj čtou beze změny.
import type { Vec3 } from '../covering/frame.ts';
import { templatePlan } from '../item-template/plan.ts';
import { isUpright, type ItemPose } from './mount-types.ts';
import { boxMover, planSolid } from './shape-move.ts';
import type { ItemTemplate } from './templates/spec.ts';
import type { Item, ItemCut, ItemShape } from './types.ts';

const norm = (a: number) => ((a % 360) + 360) % 360;

type Back = Pick<ItemTemplate, 'panel' | 'front' | 'part' | 'mounts'>;

/** Kus drží zády k ploše (panel, úchytka, konzole, ozdoba jen na svislou stranu): na vodorovné ploše leží. */
export const backMounted = (t: Back): boolean =>
  !!t.panel || !!t.front || t.part?.mount === 'shelfSupport' || !!t.mounts?.every((k) => k === 'faceSide');

/** Poloha tvaru podle uložení (volný kus si pamatuje, jak ležel); null = jak ho nakreslila šablona. */
export function poseOf(t: Back, it: Pick<Item, 'mount' | 'mirrored' | 'laid'>): ItemPose | null {
  const m = it.mount;
  if (!m) return it.laid ?? null;
  if (m.kind === 'between') return m.pose === 'seat' && t.panel ? { kind: 'lie' } : null;
  if (m.kind !== 'face') return null;
  if (!isUpright(m.side)) return backMounted(t) ? { kind: m.side === 'top' ? 'lie' : 'hang' } : null;
  // Zrcadlený kus má osu x obráceně, úhel v ploše se proto v jeho soustavě otočí.
  const deg = norm(it.mirrored ? -m.angle : m.angle);
  return deg ? { kind: 'spin', deg } : null;
}

interface Turn {
  readonly to: (p: Vec3) => Vec3;
  readonly size: Pick<ItemShape, 'width' | 'depth' | 'height'>;
}

/** Jen uvnitř: úchytka je nakreslená naležato na čele (z = od čela), jako kus se napřed postaví zády k ploše. */
type Turned = ItemPose | { readonly kind: 'up' };

function turnOf(s: ItemShape, pose: Turned): Turn {
  const { width: w, depth: d, height: h } = s;
  if (pose.kind === 'up')
    return { size: { width: w, depth: h, height: d }, to: (p) => ({ x: p.x, y: p.z, z: d - p.y }) };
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

/** Výřez otočený v ploše: střed se posune, tvar nese úhel. */
function turnedCut(c: ItemCut, to: Turn['to'], deg: number): ItemCut {
  const p = to({ x: c.x + c.dx / 2, y: c.y, z: c.z + c.dz / 2 });
  return { ...c, x: p.x - c.dx / 2, z: p.z - c.dz / 2, angle: deg };
}

function turned(s: ItemShape, pose: Turned): ItemShape {
  const { to, size } = turnOf(s, pose);
  const boxes = s.boxes.map(boxMover(to));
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
export function posedShape(s: ItemShape, pose: Turned | null): ItemShape {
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
