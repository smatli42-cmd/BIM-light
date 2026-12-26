// Uložení na dílcích zrcadlené skříně (pravidla-interakce: Přesun a kopie; cabinet/mirror.ts): dílec se překlopí zleva
// doprava, předmět na něm s ním – levá strana je pravá, střed se měří od druhého konce, úhel je opačný.
import { cabinetBox } from '../cabinet/frame.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { FaceMount } from './mount-types.ts';
import { faceHostIds, faceOf } from './mount-types.ts';
import type { Item } from './types.ts';

function flipped(m: Model, f: FaceMount): FaceMount {
  if ('behind' in f.host) {
    const c = m.cabinets?.[f.host.behind];
    return c ? { ...f, u: cabinetBox(c).dx - f.u, angle: f.angle ? 360 - f.angle : 0 } : f;
  }
  if (!('board' in f.host)) return f;
  const [cabinetId, boardId] = f.host.board;
  const b = m.cabinets?.[cabinetId]?.boards.find((x) => x.id === boardId);
  if (!b) return f;
  const angle = f.angle ? 360 - f.angle : 0;
  if (b.orientation !== 'side') return { ...f, u: b.length - f.u, angle };
  return { ...f, side: f.side === 'left' ? 'right' : f.side === 'right' ? 'left' : f.side, angle };
}

/** Kus s uložením v zrcadle; `m` = model s původní skříní. */
export function flippedMount(m: Model, it: Item): Item {
  const f = faceOf(it);
  return f ? { ...it, mount: flipped(m, f) } : it;
}

/** Předměty na dílcích zrcadlených skříní `cabinets`; zrcadlené i samy (`picked`) příznak dostanou u předmětů. */
export function withMirroredMounts(m: Model, cabinets: ReadonlySet<Id>, picked: ReadonlySet<Id>): Model {
  const next = Object.values(m.items ?? {}).flatMap((it) => {
    const h = faceOf(it)?.host;
    const own = h && faceHostIds(h).cabinet;
    if (!own || !cabinets.has(own)) return [];
    const x = flippedMount(m, it);
    return [[it.id, picked.has(it.id) ? x : { ...x, mirrored: !it.mirrored }] as const];
  });
  return next.length ? { ...m, items: { ...m.items, ...Object.fromEntries(next) } } : m;
}
