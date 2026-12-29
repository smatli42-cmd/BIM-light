// Členové sestavy (A5, Rozhodl Code 12): kusy, jejich výšky a pořadí po ose prvního člena. Pořadí označení
// (po řadách) je v member-order.ts.
import { cabinetBox, cabinetFrame, toLocal, toPlan } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { FurnitureAssembly } from './types.ts';

const ROW = 300;

export const allAssemblies = (m: Model): FurnitureAssembly[] => Object.values(m.furnitureAssemblies ?? {});

export const assemblyMembers = (m: Model, a: FurnitureAssembly): Cabinet[] =>
  a.memberIds.map((id) => m.cabinets?.[id]).filter((c): c is Cabinet => !!c);

/** Sestava, do které skříň patří (skříň je nejvýš v jedné sestavě). */
export const assemblyOfMember = (m: Model, cabinetId: Id): FurnitureAssembly | null =>
  allAssemblies(m).find((a) => a.memberIds.includes(cabinetId)) ?? null;

/** Spodní a horní líc skříně nad ±0 (mm). */
export function cabinetHeights(m: Model, c: Cabinet): { z0: number; z1: number } {
  const k = cabinetBox(c);
  const z = cabinetFrame(m, c).z0 + k.z;
  return { z0: z, z1: z + k.dz };
}

/**
 * Souřadnice pro řazení na 0,1 mm: kusy nad sebou (dvě řady zády k sobě) mají po otočení stejné x jen skoro a o pořadí
 * by rozhodl šum výpočtu; takhle zůstanou v pořadí, ve kterém do sestavy patří.
 */
export const orderKey = (v: number): number => Math.round(v * 10 + 0.3);

/** Členové po ose prvního člena (spodní pás dřív, pak zleva doprava); řady do L a ostrůvek viz member-order.ts. */
export function membersByAxis(m: Model, a: FurnitureAssembly): Cabinet[] {
  const cabs = assemblyMembers(m, a);
  const first = cabs[0];
  if (!first) return [];
  const axis = cabinetFrame(m, first);
  const key = (c: Cabinet) => {
    const k = cabinetBox(c);
    const mid = toPlan(cabinetFrame(m, c), k.x + k.dx / 2, k.y + k.dy / 2);
    return { row: Math.round(cabinetHeights(m, c).z0 / ROW), x: orderKey(toLocal(axis, mid).x) };
  };
  const keys = new Map(cabs.map((c) => [c.id, key(c)]));
  return [...cabs].sort((p, q) => {
    const [a1, b1] = [keys.get(p.id), keys.get(q.id)];
    return (a1?.row ?? 0) - (b1?.row ?? 0) || (a1?.x ?? 0) - (b1?.x ?? 0);
  });
}

/** Sestava, jíž je prvek členem nebo společným dílem (krycí deska, sokl… – A5c). */
export function assemblyOfPart(m: Model, id: Id): FurnitureAssembly | null {
  const shared = m.cabinets?.[id]?.shared;
  if (shared) return m.furnitureAssemblies?.[shared.assemblyId] ?? null;
  return assemblyOfMember(m, id);
}

/** Sestava kusu: člen, společný díl, nebo deska ležící jen na členech jedné sestavy (S2). */
export function pieceAssembly(m: Model, id: Id): FurnitureAssembly | null {
  const w = m.worktops?.[id];
  if (!w) return assemblyOfPart(m, id);
  const a = w.cabinetIds[0] === undefined ? null : assemblyOfMember(m, w.cabinetIds[0]);
  return a && w.cabinetIds.every((c) => a.memberIds.includes(c)) ? a : null;
}

/** Co výběr sestavy obsahuje: členové a společné díly (Rozhodl Code A5-1 – sestava nemá vlastní polohu). */
export const assemblyPickIds = (m: Model, a: FurnitureAssembly): Id[] => [
  ...a.memberIds,
  ...Object.values(m.cabinets ?? {})
    .filter((c) => c.shared?.assemblyId === a.id)
    .map((c) => c.id),
];

/** Sestavy na stejném podlaží seřazené od nejbližší ke kusu c (nabídka Přidat do sestavy, A5c bod 8). */
export function nearestAssemblies(m: Model, c: Cabinet): FurnitureAssembly[] {
  const far = (a: FurnitureAssembly) =>
    Math.min(
      ...a.memberIds.map((id) => {
        const o = m.cabinets[id];
        return o ? Math.hypot(o.position.x - c.position.x, o.position.y - c.position.y) : Infinity;
      }),
    );
  return allAssemblies(m)
    .filter((a) => a.storeyId === c.storeyId)
    .map((a) => ({ a, d: far(a) }))
    .sort((p, q) => p.d - q.d)
    .map((p) => p.a);
}
