// Co řez / pohled kreslí (vyčleněno ze section/draw.ts): konstrukce proříznuté rovinou a pohledové plochy za
// ní, prvek po prvku. Vadný prvek kresbu nezruší (revize 34-1) – přeskočí se a zapíše do záznamníku.
import { beamCut, beamProjection } from '../beam/section.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Id } from '../ids/index.ts';
import type { Element, Model } from '../model/types.ts';
import { roofCut, roofProjection } from '../roof/section.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import type { Detail, ResolvedEffect } from '../style/types.ts';
import { categoryDetailOf } from '../view/effective.ts';
import { slabCut, wallCut, type CutPiece } from './cut.ts';
import { fillItems, type ProjItem } from './draw-fills.ts';
import { fillCutItems, fillFarItems, type FillCutItem } from './fill-cut.ts';
import type { SectionFrame } from './frame.ts';
import { slabProjection, wallProjection } from './projection.ts';
import { sectionRoofWindows } from './roof-windows.ts';
import { sectionStairs } from './stairs.ts';
import { sectionLimits, type Section } from './types.ts';
import type { SectionElements } from './visible.ts';

export interface CutItem {
  readonly elementId: Id;
  readonly g: ResolvedEffect;
  readonly pieces: readonly CutPiece[];
  /** Trám: vlastní obrys i proti sousední konstrukci, číslo = pořadí přednosti (beam-joins.ts). */
  readonly outline?: number;
  /** Vlastní podrobnost kategorie (Style.categoryDetail, např. stěny hrubě v sadě Nábytek). */
  readonly detail?: Detail;
}

/**
 * Grafika vzdálené oblasti (Archicad „Distant Area“): prvek, jehož nejbližší bod je dál než „vzdálená
 * oblast od“, dostane grafiku vzdálené oblasti z nastavení zobrazení (patro 4, úprava pohledu – přebije
 * styl a pravidla, přepis prvku ji dál může změnit). Vrací null, když prvek do vzdálené oblasti nepatří.
 */
function farGraphics(model: Model, s: Section) {
  const { farClip } = sectionLimits(model.sectionPresets, s);
  const effect = model.display.farArea;
  return (el: Element, depth: number): ElementGraphics | null => {
    if (farClip === null || !effect || depth < farClip) return null;
    return resolveGraphics(model.display, s, { ...elementFacts(model, el), zoneEffect: effect });
  };
}

/** Konstrukce proříznuté rovinou řezu. */
function cutItemsOf(m: Model, s: Section, els: SectionElements, f: SectionFrame, log: SkipLog): CutItem[] {
  // Řezané kusy zatím berou jen efekt prvku; položky řezu (obrys, vrstvy, šrafa) doplní etapa NZ4.
  const wallDetail = categoryDetailOf(m.display, s, 'wall');
  const item = (elementId: Id, g: ElementGraphics, pieces: readonly CutPiece[]): CutItem[] => [
    { elementId, g: g.effect, pieces },
  ];
  const wallItem = (elementId: Id, g: ElementGraphics, pieces: readonly CutPiece[]): CutItem[] => [
    { elementId, g: g.effect, pieces, ...(wallDetail ? { detail: wallDetail } : {}) },
  ];
  return [
    ...els.walls.flatMap(
      each(
        log,
        'wall',
        ({ wall, g }) => wallItem(wall.id, g, wallCut(m, wall, f, s.range)),
        (x) => x.wall.id,
      ),
    ),
    ...els.slabs.flatMap(
      each(
        log,
        'slab',
        ({ slab, g }) => item(slab.id, g, slabCut(m, slab, f, s.range)),
        (x) => x.slab.id,
      ),
    ),
    ...els.roofs.flatMap(
      each(
        log,
        'roof',
        ({ roof, g }) => item(roof.id, g, roofCut(m, roof, f, s.range)),
        (x) => x.roof.id,
      ),
    ),
    ...els.beams.flatMap(
      each(
        log,
        'beam',
        ({ beam, g }) => item(beam.id, g, beamCut(m, beam, f, s.range)),
        (x) => x.beam.id,
      ),
    ),
  ];
}

/** Pohledové plochy prvků za rovinou (stěny, desky, okna a dveře, střechy, trámy). */
function projItemsOf(m: Model, s: Section, els: SectionElements, f: SectionFrame, log: SkipLog): ProjItem[] {
  const far = farGraphics(m, s);
  return [
    ...els.walls.flatMap(
      each(
        log,
        'wall',
        ({ wall, g }) => {
          const p = wallProjection(m, wall, f, s.range);
          return p ? [{ ...p, g: far(wall, p.depth) ?? g }] : [];
        },
        (x) => x.wall.id,
      ),
    ),
    ...els.slabs.flatMap(
      each(
        log,
        'slab',
        ({ slab, g }) => {
          const p = slabProjection(m, slab, f, s.range);
          return p ? [{ ...p, g: far(slab, p.depth) ?? g }] : [];
        },
        (x) => x.slab.id,
      ),
    ),
    ...fillItems(m, s, els.walls, f, log),
    ...els.roofs.flatMap(
      each(
        log,
        'roof',
        ({ roof, g }) =>
          roofProjection(m, roof, f, s.range).map((p) => ({ ...p, g: far(roof, p.depth) ?? g })),
        (x) => x.roof.id,
      ),
    ),
    ...els.beams.flatMap(
      each(
        log,
        'beam',
        ({ beam, g }) =>
          beamProjection(m, beam, f, s.range).map((p) => ({ ...p, g: far(beam, p.depth) ?? g })),
        (x) => x.beam.id,
      ),
    ),
  ];
}

/** Řezané kusy, okna proříznutá rovinou a pohledové plochy řezu; u pohledu (fasády) se nic neřeže. */
export function sectionItems(
  m: Model,
  s: Section,
  els: SectionElements,
  f: SectionFrame,
  log: SkipLog,
): { cut: CutItem[]; proj: ProjItem[]; fills: FillCutItem[] } {
  let stairs: ReturnType<typeof sectionStairs> = { cut: [], proj: [] };
  try {
    stairs = sectionStairs(m, s, f);
  } catch (e) {
    log.add('stair', null, e);
  }
  const roofWins = sectionRoofWindows(m, s, f, log);
  const cut = s.kind === 'section' ? [...cutItemsOf(m, s, els, f, log), ...stairs.cut, ...roofWins.cut] : [];
  const fills = fillCutItems(m, s, els.walls, f, log);
  return {
    cut: cut.filter((c) => c.pieces.length),
    proj: [...projItemsOf(m, s, els, f, log), ...fillFarItems(fills), ...stairs.proj, ...roofWins.proj],
    fills,
  };
}
