// Boky kusů pod společným soklem (navrh-nozky 6.1): výřezy a zkrácení se dopočítají ze skutečných dílců soklu
// (i zamčených), kus mimo společný sokl dostane boky v původním tvaru. Běží po umístění společných dílů.
import { boxIn, cabinetFrame, boardBox, type CabinetFrame } from '../cabinet/frame.ts';
import { withPlinthCuts, type PlinthRail } from '../cabinet/plinth-cut.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { stableJson } from '../standards/fingerprint.ts';
import { plinthGap } from './plinth-gap.ts';
import { sharedPlan } from './shared-place.ts';
import { rangeMembers } from './shared-range.ts';
import type { PlinthEnds } from './types.ts';

/** Dílec soklu `b` v soustavě skříně. */
function railIn(from: CabinetFrame, to: CabinetFrame, b: Board): PlinthRail {
  const k = boxIn(from, to, boardBox(b));
  const along = k.dx >= k.dy ? 'x' : 'y';
  const [u, v] = [b.orientation === 'front' ? from.ex : from.ey, along === 'x' ? to.ex : to.ey];
  const same = u.x * v.x + u.y * v.y > 0;
  const { start, end } = b.miter ?? {};
  return {
    along,
    ...(along === 'x'
      ? { lo: k.x, hi: k.x + k.dx, near: k.y, far: k.y + k.dy }
      : { lo: k.y, hi: k.y + k.dy, near: k.x, far: k.x + k.dx }),
    top: from.z0 + k.z + k.dz - to.z0,
    miterLo: same ? start : end,
    miterHi: same ? end : start,
  };
}

const railsIn = (m: Model, parts: readonly Cabinet[], c: Cabinet): PlinthRail[] =>
  parts.flatMap((p) =>
    p.boards
      .filter((b) => b.role === 'plinth' && b.orientation !== 'flat')
      .map((b) => railIn(cabinetFrame(m, p), cabinetFrame(m, c), b)),
  );

/** Model s boky srovnanými se společnými sokly; beze změny tentýž model. */
export function followSideCuts(m: Model): Model {
  const over = new Map<Id, Cabinet[]>();
  for (const p of Object.values(m.cabinets)) {
    const a = p.shared?.kind === 'plinth' && m.furnitureAssemblies?.[p.shared.assemblyId];
    if (!a || !p.shared) continue;
    for (const c of rangeMembers(m, a, p.shared)) over.set(c.id, [...(over.get(c.id) ?? []), p]);
  }
  let cabinets = m.cabinets;
  for (const c of Object.values(m.cabinets)) {
    if (c.shared) continue;
    const parts = plinthGap(m, c) ? [] : (over.get(c.id) ?? []);
    const next = withPlinthCuts(c, railsIn(m, parts, c));
    if (next !== c) cabinets = { ...cabinets, [c.id]: next };
  }
  return cabinets === m.cabinets ? m : { ...m, cabinets };
}

/** Liší se u tohoto soklu obě varianty konců (některý krajní bok jde k podlaze)? */
export function plinthEndsMatter(m: Model, c: Cabinet): boolean {
  if (c.shared?.kind !== 'plinth') return false;
  const { shared } = c;
  const gens = (ends: PlinthEnds) =>
    stableJson(sharedPlan(m, { ...c, shared: { ...shared, params: { ...shared.params, ends } } })?.gens);
  return gens('full') !== gens('between');
}
