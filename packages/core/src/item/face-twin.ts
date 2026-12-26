// Zrcadlový protějšek kusu na ploše (maketa menu nábytku, „Podle osy: souměrně“): na téže ploše na druhé straně její
// svislé osy; na dvířkách dvoukřídlé skříně na protějších dvířkách.
import { boardBox, cabinetBox } from '../cabinet/frame.ts';
import { isFront } from '../cabinet/roles.ts';
import type { Model } from '../model/types.ts';
import { sourceKey } from './template-for.ts';
import { faceExtent } from './face-edges.ts';
import { itemsOnFace } from './face-snap.ts';
import { faceOf, type FaceHost, type FaceMount } from './mount-types.ts';
import type { Item } from './types.ts';

/** Čelo zrcadlově proti hostiteli podle svislé osy skříně. */
function otherFront(m: Model, h: FaceHost): FaceHost | null {
  if (!('board' in h)) return null;
  const c = m.cabinets?.[h.board[0]];
  const own = c?.boards.find((b) => b.id === h.board[1]);
  if (!c || !own || !isFront(own)) return null;
  const [k, all] = [boardBox(own), cabinetBox(c)];
  const near = (a: number, b: number) => Math.abs(a - b) < 1;
  const hit = c.boards.find((b) => {
    const q = boardBox(b);
    return (
      b.id !== own.id &&
      isFront(b) &&
      near(q.dx, k.dx) &&
      near(q.dz, k.dz) &&
      near(q.z, k.z) &&
      near(q.x + q.dx / 2, 2 * (all.x + all.dx / 2) - k.x - k.dx / 2)
    );
  });
  return hit ? { board: [c.id, hit.id] } : null;
}

/** Kus zrcadlově podle osy; text = proč to nejde. */
export function twinOf(
  m: Model,
  it: Item,
  mount: FaceMount,
): (Pick<Item, 'mirrored'> & { mount: FaceMount }) | string {
  const x = faceExtent(m, it, mount);
  if (!x) return 'plocha neexistuje';
  const host = otherFront(m, mount.host);
  const u = x.u0 + x.u1 - mount.u;
  if (!host && Math.abs(u - mount.u) < x.w - 0.5)
    return 'kus leží na ose plochy – posuň ho ke straně, druhý by ho překrýval';
  const angle = mount.angle ? 360 - mount.angle : 0;
  return { mount: { ...mount, ...(host && { host }), u, angle }, mirrored: !it.mirrored };
}

/** Kusy ze stejné šablony; vlastní potah nebo materiál kusu (vlastní typ) na tom nic nemění. */
export function sameSource(m: Model, a: Item, b: Item): boolean {
  const [x, y] = [a, b].map((it) => m.itemTypes?.[it.typeId]?.source);
  return a.typeId === b.typeId || (!!x && !!y && sourceKey(x) === sourceKey(y));
}

/** Hotový zrcadlový protějšek kusu; null = žádný není. */
export function twinItem(m: Model, it: Item): Item | null {
  const mount = faceOf(it);
  const twin = mount && twinOf(m, it, mount);
  if (!twin || typeof twin === 'string') return null;
  const near = (a: number, b: number) => Math.abs(a - b) < 1;
  return (
    itemsOnFace(m, twin.mount, it.id).find((x) => {
      const f = faceOf(x);
      return !!f && sameSource(m, x, it) && near(f.u, twin.mount.u) && near(f.v, twin.mount.v);
    }) ?? null
  );
}
