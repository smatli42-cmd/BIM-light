// Obsah řezu jako data (pro AI a budoucí panel): které prvky rovina řezu protíná (rozsah na výkrese u, z
// a materiály vrstev) a které jsou vidět za ní do hloubky pohledu (nejbližší hloubka). Stejný výpočet jako
// kresba (cut.ts, projection.ts) – AI vidí totéž co výkres.
import { maxOf, minOf } from '../geometry/index.ts';
import { boxCut, boxProjection } from '../beam-box/section.ts';
import { suspendedCut, suspendedProjection } from '../ceiling/section.ts';
import { footingCut } from '../footing/section.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CutPiece } from './cut.ts';
import { shownRoofCut, shownSlabCut, shownWallCut } from './shown-cut.ts';
import { effectiveFrame, type SectionFrame } from './frame.ts';
import { fillSectionCut } from '../window/section-cut.ts';
import { each, SkipLog } from '../draw-guard/skip-log.ts';
import { ringsOf } from './pieces.ts';
import { slabProjection, wallProjection, type Projected } from './projection.ts';
import type { Section } from './types.ts';
import { sectionElements } from './visible.ts';
import { joinSectionCuts } from './joins.ts';
import { roofProjection } from '../roof/section.ts';
import { beamCut, beamProjection } from '../beam/section.ts';
import { sectionFurniture } from './furniture.ts';

export interface CutRow {
  readonly elementId: Id;
  readonly category: string;
  readonly u0: number;
  readonly u1: number;
  readonly bottom: number;
  readonly top: number;
  /** Materiály vrstev v řezu (bez opakování, v pořadí vrstev). */
  readonly materialIds: readonly Id[];
  /** Řezané kusy po vrstvách: materiál a rozsah (u0–u1, bottom–top) – uložení stropu, otvory. */
  readonly pieces: readonly {
    readonly materialId: Id;
    readonly u0: number;
    readonly u1: number;
    readonly bottom: number;
    readonly top: number;
    /** Počet výřezů uvnitř kusu (trám procházející deskou – beam-joins.ts); chybí = žádný. */
    readonly holes?: number;
  }[];
}

export interface SeenRow {
  readonly elementId: Id;
  readonly category: string;
  readonly depth: number;
  readonly u0: number;
  readonly u1: number;
}

function bounds(rings: readonly (readonly { x: number; y: number }[])[]) {
  const pts = rings.flat();
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return {
    u0: minOf(xs),
    u1: maxOf(xs),
    bottom: minOf(ys),
    top: maxOf(ys),
  };
}

function cutRow(id: Id, category: string, pieces: readonly CutPiece[]): CutRow[] {
  if (!pieces.length) return [];
  const b = bounds(pieces.flatMap((p) => ringsOf(p.shapes)));
  // Každá plocha zvlášť (vrstva přerušená stropem = kus pod deskou a kus nad ní).
  const parts = pieces.flatMap((p) =>
    p.shapes.map((sh) => ({
      materialId: p.materialId,
      ...bounds(ringsOf([sh])),
      ...(sh.holes.length ? { holes: sh.holes.length } : {}),
    })),
  );
  return [
    {
      elementId: id,
      category,
      ...b,
      materialIds: [...new Set(pieces.map((p) => p.materialId))],
      pieces: parts,
    },
  ];
}

/** Okno / dveře proříznuté rovinou řezu: rozsah a které díly řez protíná (window/section-cut.ts). */
export interface FillRow {
  readonly elementId: Id;
  readonly mark: string;
  readonly kind: string;
  readonly u0: number;
  readonly u1: number;
  readonly bottom: number;
  readonly top: number;
  /** Díly v rovině řezu: frame, bar, sash, glass, leaf, threshold, railing, innerSill, outerSill. */
  readonly parts: readonly string[];
}

/** Vadné okno se přeskočí (základ 35) – stejně jako v kresbě řezu (fill-cut.ts). */
function fillRows(m: Model, wallIds: ReadonlySet<Id>, f: SectionFrame): FillRow[] {
  return Object.values(m.openings).flatMap(
    each(new SkipLog(), 'opening', (o): FillRow[] => {
      const t = o.fill && wallIds.has(o.hostId) ? m.windowTypes[o.fill.typeId] : undefined;
      const c = t ? fillSectionCut(m, o, f) : null;
      if (!t || !c) return [];
      const b = bounds([c.symbol.box]);
      return [
        {
          elementId: o.id,
          mark: t.mark,
          kind: t.kind,
          ...b,
          parts: [...new Set(c.slices.map((x) => x.role))],
        },
      ];
    }),
  );
}

function seenRow(category: string, p: Projected | null): SeenRow[] {
  if (!p) return [];
  const { u0, u1 } = bounds(ringsOf(p.shapes));
  return [{ elementId: p.elementId, category, depth: p.depth, u0, u1 }];
}

/** Více ploch jednoho prvku (roviny střechy, úseky řezu) jako jeden řádek s nejbližší hloubkou. */
function merged(category: string, elementId: Id, ps: readonly Projected[]): SeenRow[] {
  if (!ps.length) return [];
  const depth = Math.min(...ps.map((p) => p.depth));
  return seenRow(category, { elementId, depth, shapes: ps.flatMap((p) => p.shapes) });
}

export interface SectionContent {
  readonly cut: CutRow[];
  readonly seen: SeenRow[];
  readonly fills: FillRow[];
}

/** Řezané prvky bez zaokrouhlení (délkové kóty v řezu – součet dvou zaokrouhlených krajů by kolísal o 1 mm). */
export function exactCutRows(model: Model, s: Section): CutRow[] {
  if (s.kind !== 'section') return [];
  const f = effectiveFrame(model.sectionPresets, s);
  const els = sectionElements(model, s);
  const m = els.model;
  // Řezané kusy spojené s trámy jako v kresbě (beam-joins.ts): kus konstrukce kolem trámu, trám oříznutý.
  return joinSectionCuts(m, [
    ...els.walls.map((x) => ({
      elementId: x.wall.id,
      cat: 'wall',
      pieces: shownWallCut(m, x, f, s.range),
    })),
    ...els.slabs.map((x) => ({
      elementId: x.slab.id,
      cat: 'slab',
      pieces: shownSlabCut(m, x, f, s.range),
    })),
    ...els.roofs.map((x) => ({
      elementId: x.roof.id,
      cat: 'roof',
      pieces: shownRoofCut(m, x, f, s.range),
    })),
    ...els.beams.map(({ beam }) => ({
      elementId: beam.id,
      cat: 'beam',
      pieces: beamCut(m, beam, f, s.range),
    })),
    ...els.footings.map((x) => ({
      elementId: x.s.footing.id,
      cat: 'footing',
      pieces: footingCut(x.s, f, s.range),
    })),
    ...els.ceilings.map((x) => ({
      elementId: x.s.ceiling.id,
      cat: 'ceiling',
      pieces: suspendedCut(m, x.s, f, s.range),
    })),
    ...els.boxes.map((x) => ({
      elementId: x.s.box.id,
      cat: 'ceiling',
      pieces: boxCut(m, x.s, f, s.range),
    })),
    ...sectionFurniture(m, s).map((x) => ({ elementId: x.id, cat: 'furniture', pieces: x.cut })),
  ]).flatMap((it) => cutRow(it.elementId, it.cat, it.pieces));
}

/** Prvky vidět za rovinou řezu bez zaokrouhlení, od nejbližšího. */
export function exactSeenRows(model: Model, s: Section): SeenRow[] {
  const f = effectiveFrame(model.sectionPresets, s);
  const els = sectionElements(model, s);
  const m = els.model;
  return [
    ...els.walls.flatMap(({ wall }) => seenRow('wall', wallProjection(m, wall, f, s.range))),
    ...els.slabs.flatMap(({ slab }) => seenRow('slab', slabProjection(m, slab, f, s.range))),
    ...els.roofs.flatMap(({ roof }) => merged('roof', roof.id, roofProjection(m, roof, f, s.range))),
    ...els.ceilings.flatMap((x) =>
      merged('ceiling', x.s.ceiling.id, suspendedProjection(m, x.s, f, s.range)),
    ),
    ...els.boxes.flatMap((x) => merged('ceiling', x.s.box.id, boxProjection(m, x.s, f, s.range))),
    ...els.beams.flatMap(({ beam }) => merged('beam', beam.id, beamProjection(m, beam, f, s.range))),
    ...sectionFurniture(m, s).flatMap((x) => merged('furniture', x.id, x.proj)),
  ].sort((a, b) => a.depth - b.depth);
}

function exactFillRows(model: Model, s: Section): FillRow[] {
  if (s.kind !== 'section') return [];
  const els = sectionElements(model, s);
  const walls = new Set(els.walls.map((w) => w.wall.id));
  return fillRows(els.model, walls, effectiveFrame(model.sectionPresets, s));
}

/** Souřadnice a hloubky řádku na celé milimetry. */
function rounded<T extends object>(row: T): T {
  const keys = ['u0', 'u1', 'bottom', 'top', 'depth'];
  return Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k, keys.includes(k) ? Math.round(v as number) : v]),
  ) as T;
}

export const roundedCutRows = (rows: readonly CutRow[]): CutRow[] =>
  rows.map((x) => ({ ...rounded(x), pieces: x.pieces.map(rounded) }));

/** Obsah řezu v celých milimetrech. */
export const sectionContent = (model: Model, s: Section): SectionContent => ({
  cut: roundedCutRows(exactCutRows(model, s)),
  seen: exactSeenRows(model, s).map(rounded),
  fills: exactFillRows(model, s).map(rounded),
});
