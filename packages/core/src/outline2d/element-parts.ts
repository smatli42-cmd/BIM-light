// Díly prvku pro obrysy pohledů (navrh-pdf-podklad 6.2, PM4): tatáž tělesa jako 3D a kresba (cabinetSolids,
// itemSolids, worktopSolids) seskupená po dílech, s lokální soustavou prvku (osa x po čele doprava, osa y
// dozadu, z od spodku prvku). Umí skříň (i atyp a stůl), předmět a pracovní desku – ostatní druhy hlásí chybu.
import { cabinetSolids } from '../cabinet/solids.ts';
import { cabinetFrame } from '../cabinet/frame.ts';
import { fail } from '../commands/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/vec.ts';
import { itemFrame, itemShape } from '../item/frame.ts';
import { itemSolids } from '../item/solids.ts';
import type { Model } from '../model/types.ts';
import { itemOf, type ElementKind, type ModelItem } from '../rules/index.ts';
import { worktopSolids } from '../worktop/solids.ts';
import { worktopGeometry } from '../worktop/geometry.ts';

/** Lokální soustava prvku v půdorysu. */
export interface ElementAxes {
  readonly origin: Vec2;
  /** Po čele doprava. */
  readonly ex: Vec2;
  /** Dozadu (od čela). */
  readonly ey: Vec2;
  readonly z0: number;
}

export interface ElementPart {
  readonly partId: string;
  readonly name: string;
  readonly faces: readonly (readonly (readonly Vec3[])[])[];
}

export interface ElementParts {
  readonly elementId: string;
  readonly kind: ElementKind;
  readonly name: string;
  readonly axes: ElementAxes;
  readonly parts: readonly ElementPart[];
}

type Solid = { readonly faces: readonly (readonly Vec3[])[]; readonly boardId: string };

/** Tělesa → díly podle boardId (kusy jednoho dílce spolu), v pořadí prvního výskytu. */
function group(solids: readonly Solid[], name: (id: string) => string): ElementPart[] {
  const by = new Map<string, Solid['faces'][]>();
  for (const s of solids) by.set(s.boardId, [...(by.get(s.boardId) ?? []), s.faces]);
  return [...by].map(([partId, faces]) => ({ partId, name: name(partId), faces }));
}

function cabinetParts(
  m: Model,
  it: Extract<ModelItem, { kind: 'cabinet' }>,
): Omit<ElementParts, 'elementId'> {
  const c = it.record;
  const f = cabinetFrame(m, c);
  const names = new Map(c.boards.map((b) => [b.id, b.name]));
  const parts = group(cabinetSolids(m, c), (id) => names.get(id) ?? id);
  return { kind: 'cabinet', name: c.name, axes: f, parts };
}

function itemParts(m: Model, it: Extract<ModelItem, { kind: 'item' }>): Omit<ElementParts, 'elementId'> {
  const r = it.record;
  const f = itemFrame(m, r, itemShape(m, r)?.width ?? 0);
  // Soustava kusu má osu y k čelu a počátek uprostřed šířky; pohled potřebuje osu y dozadu.
  const a = (r.rotation * Math.PI) / 180;
  const axes = {
    origin: r.point,
    ex: { x: Math.cos(a), y: Math.sin(a) },
    ey: { x: -f.ey.x, y: -f.ey.y },
    z0: f.z0,
  };
  const parts = group(itemSolids(m, r), (id) => id.split(':')[0] ?? id);
  return { kind: 'item', name: m.itemTypes[r.typeId]?.name ?? 'předmět', axes, parts };
}

function worktopParts(
  m: Model,
  it: Extract<ModelItem, { kind: 'worktop' }>,
): Omit<ElementParts, 'elementId'> {
  const w = it.record;
  const z0 = worktopGeometry(m, w)?.z0 ?? 0;
  const solids = worktopSolids(m, w).map((s) => ({ faces: s.faces, boardId: `piece:${s.piece}` }));
  const parts = group(solids, (id) => `deska ${id.slice(6)}`);
  return {
    kind: 'worktop',
    name: 'pracovní deska',
    axes: { origin: { x: 0, y: 0 }, ex: { x: 1, y: 0 }, ey: { x: 0, y: 1 }, z0 },
    parts,
  };
}

/** Díly prvku podle id; neznámé id nebo druh bez dílů = chyba. */
export function elementParts(m: Model, id: string): ElementParts {
  const it = itemOf(m, id) ?? fail('not-found', `Prvek ${id} neexistuje`);
  if (it.kind === 'cabinet') return { elementId: id, ...cabinetParts(m, it) };
  if (it.kind === 'item') return { elementId: id, ...itemParts(m, it) };
  if (it.kind === 'worktop') return { elementId: id, ...worktopParts(m, it) };
  return fail('invalid-params', `Obrysy dílů umí skříň, předmět a pracovní deska, ne ${it.kind} (${id}).`);
}
