// Tah úchytky na čele v editoru skříně (standard-rucni-kresleni RK2, E4e): střed úchytky na bod (lokální
// x, z skříně) → poloha cabinet.setHandle. Výška: u středu čela „uprostřed“, jinak nahoře / dole
// s odsazením od hrany (po 10 mm, přichycení k výchozím 60); svislé madlo dvířek navíc odsazení osy od hrany
// na straně úchytky (po 10 mm, přichycení k výchozím 40). free = po 1 mm bez přichycení.
import type { Vec2 } from '../geometry/index.ts';
import { boardBox } from './frame.ts';
import { flapOf } from './door-types.ts';
import { frontCellRef } from './front-grid.ts';
import { cabinetHandles } from './handles.ts';
import { hingeEdges } from './roles.ts';
import type { Model } from '../model/types.ts';
import type { Cabinet } from './types.ts';

export interface HandleDrag {
  readonly params: {
    readonly cabinetId: string;
    readonly path: readonly number[];
    /** Pole nezávislých čel (A2), ne přihrádka. */
    readonly fronts?: true;
    readonly place: 'top' | 'middle' | 'bottom';
    readonly edge?: number;
    readonly side?: number;
  };
  readonly label: string | null;
}

const step = (v: number, free: boolean, def: number, tol: number) =>
  free ? Math.max(0, Math.round(v)) : Math.abs(v - def) <= tol ? def : Math.max(0, Math.round(v / 10) * 10);

/** Úchytka čela `frontId` se středem v bodě `p` (lokální x, z). */
export function handleDrag(
  model: Model,
  c: Cabinet,
  frontId: string,
  p: Vec2,
  free: boolean,
  tol: number,
): HandleDrag | null {
  const b = c.boards.find((x) => x.id === frontId);
  const h = cabinetHandles(c, model).find((x) => x.frontId === frontId);
  const ref = b && frontCellRef(b);
  const path = ref?.path;
  if (!b || !h?.box || !path || h.kind === 'edge') return null;
  const k = boardBox(b);
  const mid = k.z + k.dz / 2;
  const labels: string[] = [];
  let place: HandleDrag['params']['place'] = 'middle';
  let edge: number | undefined;
  if (free || Math.abs(p.y - mid) > tol) {
    place = p.y > mid ? 'top' : 'bottom';
    const raw = place === 'top' ? k.z + k.dz - p.y - h.box.dz / 2 : p.y - h.box.dz / 2 - k.z;
    edge = step(raw, free, 60, tol);
    if (!free && edge === 60) labels.push('výchozí odsazení');
  } else labels.push('střed čela');
  let side: number | undefined;
  const vertical = h.box.dz > h.box.dx && b.role !== 'drawerFront' && !flapOf(b);
  if (vertical) {
    side = step(Math.abs(hingeEdges(b).handle - p.x), free, 40, tol);
    if (!free && side === 40) labels.push('od hrany 40');
  }
  return {
    params: {
      cabinetId: c.id,
      path,
      ...(ref.grid === 'fronts' && { fronts: true as const }),
      place,
      ...(edge !== undefined && { edge }),
      ...(side !== undefined && { side }),
    },
    label: labels.join(' · ') || null,
  };
}

/** Úchytka pod bodem (lokální x, z) do `tol`. */
export function handleAt(model: Model, c: Cabinet, p: Vec2, tol: number): string | null {
  const h = cabinetHandles(c, model).find(
    (x) =>
      x.box &&
      x.kind !== 'edge' &&
      p.x >= x.box.x - tol &&
      p.x <= x.box.x + x.box.dx + tol &&
      p.y >= x.box.z - tol &&
      p.y <= x.box.z + x.box.dz + tol,
  );
  return h?.frontId ?? null;
}
