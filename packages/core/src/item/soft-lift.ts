// Panel na očalouněné desce leží na pěně, ne v ní (lavice má pěnu na sedáku a opěráku hned po vložení): o kolik se
// od líce dílce zvedne. Platí jen pro čalouněný panel a jen tam, kde pod ním pole čalounění opravdu je.
import { boardBox, cabinetFrame } from '../cabinet/frame.ts';
import { upholsteryParts } from '../cabinet/upholstery.ts';
import { upholsterySide } from '../cabinet/upholstery-side.ts';
import type { Board } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';
import { itemTemplateOf, ownShape } from './frame.ts';
import type { FaceMount } from './mount-types.ts';
import { panelRing } from './panel-area.ts';
import type { Item } from './types.ts';

/** Osy plochy dílce: u, v a směr od desky. */
const AXES: Readonly<Record<Board['orientation'], readonly ['x' | 'y', 'y' | 'z', 'x' | 'y' | 'z']>> = {
  flat: ['x', 'y', 'z'],
  side: ['y', 'z', 'x'],
  front: ['x', 'z', 'y'],
};

/** Tloušťka pěny pod panelem (mm); 0 = holá deska, jiný kus než panel nebo jiný hostitel. */
export function softLift(m: Model, it: Item, mount: FaceMount): number {
  if (!('board' in mount.host) || !itemTemplateOf(m, it)?.panel) return 0;
  const [cabinetId, boardId] = mount.host.board;
  const c = m.cabinets?.[cabinetId];
  const b = c?.boards.find((x) => x.id === boardId);
  const soft = c?.fittings?.filter((x) => x.kind === 'upholstery' && x.host === boardId) ?? [];
  const s = soft.length ? ownShape(m, it) : null;
  if (!c || !b || !s) return 0;
  const [au, av, out] = AXES[b.orientation];
  const k = boardBox(b);
  const ring = panelRing(mount, s.width, s.height);
  const reach = (n: 'x' | 'y') => [Math.min(...ring.map((p) => p[n])), Math.max(...ring.map((p) => p[n]))];
  const [[u0 = 0, u1 = 0], [v0 = 0, v1 = 0]] = [reach('x'), reach('y')];
  const size = { x: 'dx', y: 'dy', z: 'dz' } as const;
  const under = soft
    .filter((x) => upholsterySide(c, b, x.side) === mount.side)
    .flatMap((x) => upholsteryParts(m, c, cabinetFrame(m, c), x))
    .filter(({ box }) => {
      const [u, v] = [box[au] - k[au], box[av] - k[av]];
      return u < u1 && u + box[size[au]] > u0 && v < v1 && v + box[size[av]] > v0;
    });
  return Math.max(0, ...under.map(({ box }) => box[size[out]]));
}
