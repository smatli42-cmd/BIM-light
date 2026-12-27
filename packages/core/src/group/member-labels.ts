// Řádek seznamu „Prvky skupiny“ (maketa menu skupiny, varianta A1): druh a označení prvku („Pracovní deska PD2“)
// a krátký údaj („do T“, „600“). Druh se jmenuje podle části modelu z registru (integrity/names.ts).
import type { Id } from '../ids/index.ts';
import { PART_NAMES } from '../integrity/names.ts';
import type { Model } from '../model/types.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { itemOf } from '../rules/items.ts';
import { cabinetBox } from '../cabinet/frame.ts';
import { worktopJunctionMarks } from '../worktop/marks.ts';
import { itemsOfAssembly } from '../item/furniture-part.ts';
import { orderedMembers } from '../furniture-assembly/member-order.ts';

export interface MemberRow {
  readonly id: Id;
  readonly kind: string;
  readonly label: string;
  readonly detail: string;
}

const SHAPE = { L: 'v rohu', T: 'do T' } as const;

function detailOf(m: Model, id: Id, rec: Record<string, unknown>): string {
  const w = m.worktops?.[id];
  if (w) {
    const marks = worktopJunctionMarks(m, w);
    return marks.length ? [...new Set(marks.map((k) => SHAPE[k.shape]))].join(', ') : `${w.thickness} mm`;
  }
  const c = m.cabinets?.[id];
  if (c) {
    const b = cabinetBox(c);
    return `${Math.round(b.dx)} × ${Math.round(b.dy)}`;
  }
  if (typeof rec.width === 'number' && typeof rec.depth === 'number') return `${rec.width} × ${rec.depth}`;
  return typeof rec.width === 'number' ? String(rec.width) : '';
}

/** Řádek prvku do seznamu skupiny; neznámé id = null. */
export function memberRow(m: Model, id: Id): MemberRow | null {
  const it = itemOf(m, id);
  if (!it) return null;
  const rec = it.record as unknown as Record<string, unknown>;
  const wall = m.elements?.[id]?.category === 'wall' ? m.elements[id] : undefined;
  const noun = wall ? 'Stěna' : (PART_NAMES[CROSS_RULES[it.kind].part]?.[0] ?? it.kind);
  // Zeď nemá označení: ukáže se název jejího typu (Zdivo 300), jako jinde v programu.
  const mark = wall
    ? (m.wallTypes?.[wall.typeId as Id]?.name ?? '')
    : typeof rec.mark === 'string' && rec.mark
      ? rec.mark
      : typeof rec.name === 'string'
        ? rec.name
        : '';
  return { id, kind: it.kind, label: mark ? `${noun} ${mark}` : noun, detail: detailOf(m, id, rec) };
}

/** Řádek sestavy ve skupině (navrh-skupina-sestava 3.5): „Sestava A05 Linka“, údaj = počet kusů. */
export function assemblyRow(m: Model, assemblyId: Id): MemberRow | null {
  const a = m.furnitureAssemblies?.[assemblyId];
  if (!a) return null;
  return {
    id: a.id,
    kind: 'furnitureAssembly',
    label: `Nábytková sestava ${a.mark} ${a.name}`,
    detail: `${a.memberIds.length} ks`,
  };
}

/** Prvky skupiny (i vnořených) jako řádky seznamu; sestava je jeden řádek (klik vybere celou sestavu). */
export function memberRows(m: Model, groupId: Id): MemberRow[] {
  const g = m.groups[groupId];
  if (!g) return [];
  return g.memberIds.flatMap((id) =>
    m.groups[id] ? memberRows(m, id) : (assemblyRow(m, id) ?? memberRow(m, id) ?? []),
  );
}

/** Členové sestavy jako řádky seznamu (navrh-skupina-sestava 3.4): kusy, společné díly, pracovní desky a čalounění. */
export function assemblyRows(m: Model, assemblyId: Id): MemberRow[] {
  const a = m.furnitureAssemblies?.[assemblyId];
  if (!a) return [];
  const own = new Set(a.memberIds);
  const shared = Object.values(m.cabinets ?? {}).filter((c) => c.shared?.assemblyId === a.id);
  const tops = Object.values(m.worktops ?? {}).filter(
    (w) => w.cabinetIds.length > 0 && w.cabinetIds.every((c) => own.has(c)),
  );
  return [
    ...orderedMembers(m, a).map((c) => c.id),
    ...shared.map((c) => c.id),
    ...tops.map((w) => w.id),
    ...itemsOfAssembly(m, a).map((it) => it.id),
  ].flatMap((id) => memberRow(m, id) ?? []);
}
