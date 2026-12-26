// Vlastní díl nábytku (STAV-tvary-3d D): typ vlastní šablony, kterou nábytek použije jako úchytku čela, podnož
// stolu, podpěru police nebo čalounění desky. Společné pro všechny: které šablony projektu díl nabízejí, je-li typ dílem,
// tvar pro daný prostor a usazení (osy předmětu: x podél nábytku, y od zad dopředu, z nahoru).
import type { Id } from '../ids/index.ts';
import { PART_LIBRARY } from '../item-template/example-parts.ts';
import type { PartMount, TakeSide } from '../item-template/furniture-part.ts';
import type { ItemFrame } from '../item/frame.ts';
import { itemPlacement } from '../item/mesh-place.ts';
import { shapeSolids } from '../item/shape-solids.ts';
import { templateFor, typeTemplate, type TemplateHolder } from '../item/template-for.ts';
import { fullParams, paramsProblem, type ItemTemplate } from '../item/templates/spec.ts';
import type { ItemParams, ItemShape, ItemType } from '../item/types.ts';
import type { MeshPlacement } from '../mesh/index.ts';
import type { Model } from '../model/types.ts';
import { toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import type { CabinetSolid } from './solids.ts';

/** Model, ze kterého se čtou typy a vlastní šablony dílů. */
export type PartModel = Pick<Model, 'itemTypes'> & TemplateHolder;

/** Vlastní šablony projektu pro díl `mount` v pořadí podle jména. */
export function partTemplates(m: TemplateHolder, mount: PartMount): { id: Id; name: string }[] {
  return Object.values(m.itemTemplates ?? {})
    .filter((t) => templateFor(m, { custom: t.id }).part?.mount === mount)
    .map((t) => ({ id: t.id, name: t.name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
}

/** Šablona projektu, která vznikla ze vzoru knihovny `key` (stejný název a použití); null = v projektu není. */
export function libraryInProject(m: TemplateHolder, key: string): Id | null {
  const lib = PART_LIBRARY[key];
  return (lib && partTemplates(m, lib.mount).find((t) => t.name === lib.def.name)?.id) ?? null;
}

/** Vzory knihovny pro díl `mount`, které v projektu ještě nejsou (klíč = parametr `template`). */
export const libraryParts = (m: TemplateHolder, mount: PartMount): { id: string; name: string }[] =>
  Object.entries(PART_LIBRARY)
    .filter(([key, x]) => x.mount === mount && !libraryInProject(m, key))
    .map(([id, x]) => ({ id, name: x.def.name }));

/** Typ je díl `mount` z vlastní šablony. */
export const isPartType = (
  m: TemplateHolder | undefined,
  t: ItemType | undefined,
  mount: PartMount,
): boolean => !!m && !!t && 'custom' in t.source && typeTemplate(m, t).part?.mount === mount;

/** Id vlastní šablony dílu podle typu; null = vestavěný tvar nebo chybějící typ. */
export function partTemplateId(m: PartModel, typeId: Id | undefined, mount: PartMount): Id | null {
  const t = typeId ? m.itemTypes[typeId] : undefined;
  return t && isPartType(m, t, mount) && 'custom' in t.source ? t.source.custom : null;
}

/** Tvar dílu přizpůsobený prostoru. */
export interface FittedPart {
  readonly type: ItemType;
  readonly template: ItemTemplate;
  readonly params: ItemParams;
  readonly shape: ItemShape;
}

/** Díl typu `typeId` v prostoru `want` s mírami `change` jen pro toto místo; null = typ chybí nebo není dílem `mount`. */
export function fittedPart(
  m: PartModel,
  typeId: Id | undefined,
  mount: PartMount,
  want: Partial<Record<TakeSide, number>>,
  change: ItemParams = {},
): FittedPart | null {
  const type = typeId ? m.itemTypes[typeId] : undefined;
  if (!type || !isPartType(m, type, mount)) return null;
  const template = typeTemplate(m, type);
  const own = { ...fullParams(template, type.params), ...change };
  const params = template.part?.fit(own, want) ?? own;
  return { type, template, params, shape: template.build(params) };
}

/** Proč díl v tomto prostoru nejde postavit (kontroly šablony); null = jde. */
export const fittedProblem = (x: FittedPart): string | null => paramsProblem(x.template, x.params);

/** Díl usazený ve skříni nebo u stolu. */
export interface PlacedPart {
  /** Id tělesa a výběru: `base:1`, `fit:k1:0` (kus podpěry, pole čalounění, noha), `prof:p1:0` (noha stolu). */
  readonly id: string;
  readonly mount: PartMount;
  readonly type: ItemType;
  readonly shape: ItemShape;
  readonly frame: ItemFrame;
  readonly place: MeshPlacement;
  /** Obálka v soustavě skříně. */
  readonly box: LocalBox;
  /** Dílec, na který díl patří (deska stolu, police). */
  readonly hostId: string;
  /** Materiál celého dílu místo materiálů typu (jedna noha stolu jinak). */
  readonly materialId?: Id;
}

/** Usadí tvar: levý okraj `x`, zadní hrana `back`, spodek `z` v soustavě skříně; `mirrored` = zrcadlově po šířce. */
export function placePart(
  f: CabinetFrame,
  p: Pick<PlacedPart, 'id' | 'mount' | 'type' | 'shape' | 'hostId'>,
  at: { x: number; back: number; z: number; mirrored?: boolean },
): PlacedPart {
  const { width, depth, height } = p.shape;
  const s = at.mirrored ? -1 : 1;
  const frame: ItemFrame = {
    origin: toPlan(f, at.x + width / 2, at.back),
    ex: { x: f.ex.x * s, y: f.ex.y * s },
    ey: { x: -f.ey.x, y: -f.ey.y },
    width,
    z0: f.z0 + at.z,
  };
  const box = { x: at.x, y: at.back - depth, z: at.z, dx: width, dy: depth, dz: height };
  return { ...p, frame, place: itemPlacement(frame), box };
}

/** Tělesa usazeného dílu; materiál podle role typu, jinak `fallback`. */
export const placedPartSolids = (p: PlacedPart, fallback: Id | null): CabinetSolid[] =>
  shapeSolids(p.shape, p.place, {
    key: p.id,
    materialId: (role) => p.materialId ?? p.type.materials[role] ?? fallback,
    boardId: () => p.id,
    part: true,
  });
