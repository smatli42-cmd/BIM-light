// Kus nábytku pro dočasné kóty: obrys, výšky a co jde s ním. Nový druh nábytku v registru (kategorie Nábytek
// s klíčem výběru) sem musí přidat řádek – hlídá to test přes všechny druhy (furniture-dims.test.ts).
import { cabinetBox, cabinetFrame, boxOutline } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import {
  assemblyMembers,
  assemblyOfMember,
  assemblyPickIds,
  cabinetHeights,
  pieceAssembly,
} from '../furniture-assembly/members.ts';
import type { FurnitureAssembly } from '../furniture-assembly/types.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame, itemOutline, itemShape } from '../item/frame.ts';
import { itemHostId } from '../item/host-id.ts';
import { faceOf, slotOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { selectionByKind } from '../rules/items.ts';
import type { SelectionIds } from '../transform/types.ts';
import { allWorktops, worktopCabinets, worktopGeometry } from '../worktop/geometry.ts';
import type { Worktop } from '../worktop/types.ts';
import type { DimPiece, PiecePart } from '../temp-dims/types.ts';

export const cabinetPart = (m: Model, c: Cabinet): PiecePart => ({
  outline: boxOutline(cabinetFrame(m, c), cabinetBox(c)),
  ...cabinetHeights(m, c),
});

export function itemPart(m: Model, it: Item): PiecePart {
  const s = itemShape(m, it);
  const { z0 } = itemFrame(m, it, s?.width ?? 0);
  return { outline: itemOutline(m, it), z0, z1: z0 + (s?.height ?? 0) };
}

export function worktopParts(m: Model, w: Worktop): PiecePart[] {
  const g = worktopGeometry(m, w);
  return g ? g.outline.map((o) => ({ outline: o.outer, z0: g.z0, z1: g.z1 })) : [];
}

/** Desky ležící na některé z těchto skříněk (posun skříňky desku přestaví, k ní se neměří). */
const worktopsOn = (m: Model, ids: ReadonlySet<Id>): Worktop[] =>
  allWorktops(m).filter((w) => w.cabinetIds.some((c) => ids.has(c)));

const onCabinets = (m: Model, ids: ReadonlySet<Id>): ReadonlySet<Id> =>
  new Set([...ids, ...worktopsOn(m, ids).map((w) => w.id)]);

function cabinetPiece(m: Model, c: Cabinet): DimPiece {
  const own = onCabinets(m, new Set([c.id]));
  return { storeyId: c.storeyId, angle: c.angle, parts: [cabinetPart(m, c)], own };
}

function itemPiece(m: Model, it: Item): DimPiece {
  const mount = faceOf(it);
  // Spotřebič v přihrádce stojí ve své skříni: k ní (a k desce na ní) se neměří.
  const host = slotOf(it) && itemHostId(it);
  const own = new Set([it.id, ...(host ? onCabinets(m, new Set([host])) : [])]);
  const base = { storeyId: it.storeyId, angle: it.rotation, parts: [itemPart(m, it)], own };
  return mount ? { ...base, mount } : base;
}

/** Deska se posouvá se svými skříňkami, měří se proto od celku (na celé sestavě i se společnými díly). */
function worktopPiece(m: Model, w: Worktop): DimPiece {
  const a = pieceAssembly(m, w.id);
  if (a?.memberIds.every((id) => w.cabinetIds.includes(id))) return assemblyPiece(m, a);
  const cabs = worktopCabinets(m, w);
  const own = onCabinets(m, new Set(w.cabinetIds));
  const parts = [...worktopParts(m, w), ...cabs.map((c) => cabinetPart(m, c))];
  return { storeyId: w.storeyId, angle: cabs[0]?.angle ?? 0, parts, own };
}

/**
 * Sestava jako celek: kusy, společné díly a pracovní desky ležící jen na nich (deska i na cizí skříňce se celá
 * neposune); osy prvního kusu.
 */
function assemblyPiece(m: Model, a: FurnitureAssembly): DimPiece {
  const ids = new Set(assemblyPickIds(m, a));
  const cabs = [...ids].flatMap((id) => m.cabinets[id] ?? []);
  const parts = [
    ...cabs.map((c) => cabinetPart(m, c)),
    ...worktopsOn(m, ids)
      .filter((w) => w.cabinetIds.every((c) => ids.has(c)))
      .flatMap((w) => worktopParts(m, w)),
  ];
  const angle = assemblyMembers(m, a)[0]?.angle ?? 0;
  return { storeyId: a.storeyId, angle, parts, own: onCabinets(m, ids) };
}

/** Kus nebo sestava podle id; null = není to nábytek. */
export function dimPiece(m: Model, id: Id): DimPiece | null {
  const c = m.cabinets?.[id];
  if (c) return cabinetPiece(m, c);
  const it = m.items?.[id];
  if (it) return itemPiece(m, it);
  const w = m.worktops?.[id];
  if (w) return worktopPiece(m, w);
  const a = m.furnitureAssemblies?.[id];
  return a ? assemblyPiece(m, a) : null;
}

/** Co se s kusem posune (stejný výběr jako tažení myší). */
export function pieceSelection(m: Model, id: Id): SelectionIds {
  const a = m.furnitureAssemblies?.[id];
  return selectionByKind(m, a ? assemblyPickIds(m, a) : [id]);
}

/** Výběr jako jeden kus: jediný prvek nábytku, nebo celá sestava; jinak (víc kusů, jiný prvek) null. */
export function pieceOfSelection(m: Model, ids: readonly Id[]): Id | null {
  const [first] = ids;
  if (first === undefined) return null;
  if (ids.length === 1) return dimPiece(m, first) ? first : null;
  const a = ids.map((id) => assemblyOfMember(m, id)).find((x) => x);
  if (!a) return null;
  const whole = new Set(assemblyPickIds(m, a));
  return whole.size === ids.length && ids.every((id) => whole.has(id)) ? a.id : null;
}

/** Proč kus nejde posunout sám (poloha se počítá odjinud); null = jde. */
export function pieceLock(m: Model, id: Id): string | null {
  const it = m.items?.[id];
  if (it && slotOf(it))
    return 'Polohu spotřebiče určuje přihrádka skříně – posuň skříň, nebo spotřebič uvolni';
  if (m.cabinets?.[id]?.shared) return 'Polohu společného dílu určují kusy sestavy – posuň celou sestavu';
  return null;
}
