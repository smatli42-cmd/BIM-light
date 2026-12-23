// Sestava v zrcadle: členové se zrcadlí sami (transform/movers-cabinet.ts), vazby společných dílů a vlastní
// kóty jsou v soustavě sestavy – levá a pravá strana, začátek a konec se musí prohodit s nimi.
import { toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import { apply, type Similarity } from '../group/placement.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { assemblyAxis } from './shared-range.ts';
import type { AssemblyDim, SharedBinding } from './types.ts';
import { dimHorizontal } from './user-dims.ts';

const LR: Readonly<Record<string, string>> = { left: 'right', right: 'left' };
const swap = <T extends string>(v: T): T => (LR[v] ?? v) as T;

function mirrorBinding(s: SharedBinding): SharedBinding {
  const { from, to, ...rest } = s;
  // Krycí bok má odsazení po hloubce (vpředu a vzadu), ne po délce řady.
  const lengthwise = s.face !== 'left' && s.face !== 'right';
  return {
    ...rest,
    face: swap(s.face),
    ...(to && { from: to }),
    ...(from && { to: from }),
    ...(lengthwise && { startOffset: s.endOffset, endOffset: s.startOffset }),
    params: { ...s.params, ...(s.params.returns && { returns: swap(s.params.returns) }) },
  };
}

const EDGE = { x0: 'x1', x1: 'x0', y0: 'y0', y1: 'y1', z0: 'z0', z1: 'z1' } as const;

function mirrorDim(d: AssemblyDim, flipX: (x: number) => number): AssemblyDim {
  return {
    ...d,
    points: d.points.map((p) => ({ ...p, x: flipX(p.x) })),
    ...(!dimHorizontal(d.points) && { offset: 0 - d.offset }),
    ...(d.refs && { refs: d.refs.map((r) => r && { ...r, edge: EDGE[r.edge] }) }),
  };
}

/** Sestava `id`, jejíž členové už v `m` stojí zrcadlení shodností `t`; `was` = soustava sestavy před tím. */
export function mirroredAssembly(m: Model, id: Id, t: Similarity, was: CabinetFrame | null): Model {
  const a = m.furnitureAssemblies[id];
  const axis = a && assemblyAxis(m, a);
  if (!a || !axis || !was) return m;
  const cabinets = { ...m.cabinets };
  for (const c of Object.values(m.cabinets))
    if (c.shared?.assemblyId === id) cabinets[c.id] = { ...c, shared: mirrorBinding(c.shared) };
  const flipX = (x: number) => toLocal(axis, apply(t, toPlan(was, x, 0))).x;
  const next = a.dims ? { ...a, dims: a.dims.map((d) => mirrorDim(d, flipX)) } : a;
  return { ...m, cabinets, furnitureAssemblies: { ...m.furnitureAssemblies, [id]: next } };
}

/** Zrcadlení na místě: sestavy, jejichž všichni členové jsou mezi zrcadlenými skříněmi. */
export function mirrorAssemblies(before: Model, m: Model, t: Similarity, cabinetIds: readonly Id[]): Model {
  if (!t.mirrored || !cabinetIds.length) return m;
  const moved = new Set(cabinetIds);
  return Object.values(before.furnitureAssemblies ?? {})
    .filter((a) => a.memberIds.every((id) => moved.has(id)))
    .reduce((acc, a) => mirroredAssembly(acc, a.id, t, assemblyAxis(before, a)), m);
}
