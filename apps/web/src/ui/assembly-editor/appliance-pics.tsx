// Vestavné spotřebiče v čele a řezu editoru sestavy: trouba v přihrádce je vidět jako v editoru skříňky a v pohledu
// projektu. Za dvířky nábytku (myčka s integrovaným čelem) je v řezu a ve velkém čele čárkovaně.
import {
  assemblyAxis,
  frontSpacePath,
  hostPath,
  itemFrame,
  itemShape,
  itemToPlan,
  slotOf,
  toLocal,
  type AxisBox,
  type FurnitureAssembly,
  type Model,
} from '@bim-light/core';
import { R } from '../cabinet-panel/draw.tsx';
import { toPx, type Place } from '../cabinet-panel/elevation-pic.tsx';
import { flat } from './assembly-pics.tsx';

export interface AppliancePart {
  readonly key: string;
  readonly role: string;
  readonly box: AxisBox;
  /** Přihrádka má vlastní dvířka nebo zásuvku: zepředu spotřebič vidět není. */
  readonly covered: boolean;
}

/** Tělesa spotřebičů v přihrádkách kusů sestavy v její soustavě, odzadu dopředu. */
export function applianceParts(m: Model, a: FurnitureAssembly): AppliancePart[] {
  const axis = assemblyAxis(m, a);
  if (!axis) return [];
  const floor = m.storeys[a.storeyId]?.elevation ?? 0;
  const parts = Object.values(m.items).flatMap((it) => {
    const host = slotOf(it);
    const c = host && a.memberIds.includes(host.cabinetId) ? m.cabinets[host.cabinetId] : undefined;
    const shape = c && itemShape(m, it);
    if (!host || !c || !shape) return [];
    const f = itemFrame(m, it, shape.width);
    const path = `${hostPath(m, host) ?? host.path}`;
    const covered = c.boards.some((b) => `${frontSpacePath(b)}` === path);
    return shape.boxes.map((b, i): AppliancePart => {
      const p = toLocal(axis, itemToPlan(f, b.x, b.y));
      const q = toLocal(axis, itemToPlan(f, b.x + b.dx, b.y + b.dy));
      const z = f.z0 + b.z - floor;
      const box = {
        ...{ x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), y0: Math.min(p.y, q.y) },
        ...{ y1: Math.max(p.y, q.y), z0: z, z1: z + b.dz },
      };
      return { key: `${it.id}${i}`, role: b.role, box, covered };
    });
  });
  return parts.sort((p, q) => q.box.y0 - p.box.y0);
}

const clsOf = (q: AppliancePart, kind: 'front' | 'section') =>
  kind === 'front' && q.covered ? 'd-hid' : q.role === 'handle' ? 'd-hd' : 'd-bd';

export function AppliancePics(p: {
  m: Model;
  a: FurnitureAssembly;
  at: Place;
  kind: 'front' | 'section';
  cut: number | null;
  /** Velká kresba: i tělo za čelem nábytku, čárkovaně jako v pohledu na výkrese. */
  full?: boolean;
}) {
  const { kind, cut } = p;
  return (
    <g data-testid="asm-appliances">
      {applianceParts(p.m, p.a)
        .filter(({ box, covered }) =>
          kind === 'front' ? !covered || p.full : cut !== null && box.x0 < cut && box.x1 > cut,
        )
        .map((q) => (
          <R key={q.key} {...toPx(p.at, flat(q.box, kind))} c={clsOf(q, kind)} />
        ))}
    </g>
  );
}
