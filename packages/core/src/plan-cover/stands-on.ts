// Na čem kus stojí: pracovní deska na skříňkách, předmět na desce nebo ve skříni, společný díl na kusech sestavy.
// Podle spodku celku se pozná, jestli je kus celý nad rovinou řezu – deska barového pultu ve výšce 1100 patří ke
// skříňkám, které rovina protíná, a kreslí se proto jako ony, ne jako horní skříňka.
import { cabinetBox, cabinetFrame } from '../cabinet/frame.ts';
import { rangeMembers } from '../furniture-assembly/shared-range.ts';
import type { Id } from '../ids/index.ts';
import { itemHostId } from '../item/host-id.ts';
import type { Model } from '../model/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { itemBottom } from './piece-parts.ts';

/** Kusy, na kterých kus stojí nebo ve kterých je; prázdné = stojí sám. */
export function standsOn(m: Model, id: Id): readonly Id[] {
  const shared = m.cabinets?.[id]?.shared;
  const a = shared && m.furnitureAssemblies?.[shared.assemblyId];
  if (a) return rangeMembers(m, a, shared).map((c) => c.id);
  const it = m.items?.[id];
  const host = it && itemHostId(it);
  if (host) return [host];
  return (m.worktops?.[id]?.cabinetIds ?? []).filter((c) => m.cabinets?.[c]);
}

function ownBottom(m: Model, id: Id): number {
  const c = m.cabinets?.[id];
  if (c) return cabinetFrame(m, c).z0 + cabinetBox(c).z;
  const it = m.items?.[id];
  if (it) return itemBottom(m, it);
  const w = m.worktops?.[id];
  return (w && worktopGeometry(m, w)?.z0) ?? 0;
}

/** Spodek kusu i s tím, na čem stojí (nad ±0). */
export function standingBottom(m: Model, id: Id, depth = 0): number {
  const under = depth < 4 ? standsOn(m, id) : [];
  return Math.min(ownBottom(m, id), ...under.map((x) => standingBottom(m, x, depth + 1)));
}

/** Záznamy, ze kterých se poloha a tvar kusu počítá (on sám a vše, na čem stojí). */
export function recordsUnder(m: Model, id: Id, depth = 0): unknown[] {
  const own = m.cabinets?.[id] ?? m.items?.[id] ?? m.worktops?.[id] ?? m.symbols?.[id];
  const under = depth < 4 ? standsOn(m, id) : [];
  return [own, ...under.flatMap((x) => recordsUnder(m, x, depth + 1))];
}
