// Členové sestavy (A5, Rozhodl Code 12 a A5-2): podřízené označení A10.1, A10.2… zleva doprava po čele prvního
// člena, spodní řada před horní (pásy výšky po 300 mm: skříňky na zemi, pak paravan na stole, horní skříňky).
// Označení se ukládá u člena (čtou ho výkres, výpis i popisky) a přepočítá se po každém příkazu (follow.ts).
import { cabinetBox, cabinetFrame, toLocal, toPlan } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { cabinetTypeKeys } from '../furniture/type-key.ts';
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

/** Členové v pořadí označení (spodní řada dřív, pak zleva doprava po čele prvního člena). */
export function orderedMembers(m: Model, a: FurnitureAssembly): Cabinet[] {
  const cabs = assemblyMembers(m, a);
  const first = cabs[0];
  if (!first) return [];
  const axis = cabinetFrame(m, first);
  const key = (c: Cabinet) => {
    const k = cabinetBox(c);
    const mid = toPlan(cabinetFrame(m, c), k.x + k.dx / 2, k.y + k.dy / 2);
    return { row: Math.round(cabinetHeights(m, c).z0 / ROW), x: toLocal(axis, mid).x };
  };
  const keys = new Map(cabs.map((c) => [c.id, key(c)]));
  return [...cabs].sort((p, q) => {
    const [a1, b1] = [keys.get(p.id), keys.get(q.id)];
    return (a1?.row ?? 0) - (b1?.row ?? 0) || (a1?.x ?? 0) - (b1?.x ?? 0);
  });
}

/** Podřízená označení členů (id → A10.1…); stejné kusy sestavy mají stejné (označení po druzích). */
export function memberMarks(m: Model, a: FurnitureAssembly): Map<Id, string> {
  const keys = cabinetTypeKeys(m);
  const numbers = new Map<string, number>();
  const out = new Map<Id, string>();
  for (const c of orderedMembers(m, a)) {
    const key = keys.get(c.id) ?? c.id;
    const n = numbers.get(key) ?? numbers.size + 1;
    numbers.set(key, n);
    out.set(c.id, `${a.mark}.${n}`);
  }
  return out;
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
