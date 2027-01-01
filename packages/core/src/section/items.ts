// Co řez / pohled kreslí (vyčleněno ze section/draw.ts): konstrukce proříznuté rovinou a pohledové plochy za
// ní, prvek po prvku. Vadný prvek kresbu nezruší (revize 34-1) – přeskočí se a zapíše do záznamníku.
import { beamCut, beamProjection } from '../beam/section.ts';
import { projectedFixtures } from '../ceiling-fixture/section.ts';
import { boxCut, boxProjection } from '../beam-box/section.ts';
import type { BoxSolved } from '../beam-box/solve.ts';
import { suspendedCut, suspendedProjection } from '../ceiling/section.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Stroke } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import { footingCut, footingProjection } from '../footing/section.ts';
import { beamLook, layeredLook, type CutLook } from '../layered/look.ts';
import type { LayeredKind } from '../layered/scope.ts';
import type { Element, Model } from '../model/types.ts';
import { copingProjection } from '../parapet/view.ts';
import { roofLayers } from '../roof/queries.ts';
import { roofProjection } from '../roof/section.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import { elementFacts } from '../style/conditions.ts';
import { cutGraphics, resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { CutPiece } from './cut.ts';
import { fillItems, type ProjItem } from './draw-fills.ts';
import { fillCutItems, fillFarItems, type FillCutItem } from './fill-cut.ts';
import { shadingCutItems, type ShadingCutItem } from './shading-cut.ts';
import type { SectionFrame } from './frame.ts';
import { markedCut, markedWallCut } from './marked-cut.ts';
import { slabProjection, wallProjection } from './projection.ts';
import { sectionRoofWindows } from './roof-windows.ts';
import { shownRoofCut, shownSlabCut, shownWallCut } from './shown-cut.ts';
import { sectionStairs } from './stairs.ts';
import { sectionLimits, type Section } from './types.ts';
import type { SectionElements } from './visible.ts';

export interface CutItem {
  readonly elementId: Id;
  readonly g: ResolvedEffect;
  readonly pieces: readonly CutPiece[];
  /** Trám: vlastní obrys i proti sousední konstrukci, číslo = pořadí přednosti (beam-joins.ts). */
  readonly outline?: number;
  /** Čáry a šrafa z položek kresby (konstrukce, schodiště, zábradlí); chybí = z efektu (nábytek). */
  readonly look?: CutLook;
  /** Nábytek: čára obrysu řezu z položky „Řez nábytkem tlustou čarou“ (stairs.ts); chybí = pero řezu. */
  readonly cutLine?: Stroke;
  /** Trám, schodiště, zábradlí: položky kříže a vyčernění oceli (beam/section.ts, stair/section.ts). */
  readonly gx?: ElementGraphics;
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

/** Řezaná vrstvená konstrukce: čáry z položek kresby, kusy podle rozsahu skladby (shown-cut.ts). */
const layeredItem = (
  kind: LayeredKind,
  elementId: Id,
  g: ElementGraphics,
  pieces: readonly CutPiece[],
): CutItem[] => [{ elementId, g: g.effect, look: layeredLook(kind, g), pieces }];

/** Kaslík na stropu z desky a na střeše pokračuje jejich obložením, čáry má jako ony. */
function boxLook(els: SectionElements, b: BoxSolved): CutLook | null {
  if (b.box.graphicOverride) return null;
  const ids = b.spans.flatMap((p) => [p.left, p.right]).flatMap((e) => e.surface?.id ?? []);
  const slab = els.slabs.find((x) => ids.includes(x.slab.id));
  if (slab) return layeredLook('slab', slab.g);
  const roof = els.roofs.find((x) => ids.includes(x.roof.id));
  return roof ? layeredLook('roof', roof.g) : null;
}

/** Prvky řezu s grafikou své řezané části (pravidla s podmínkou `part`); za rovinou platí grafika prvku. */
function cutSide(els: SectionElements): SectionElements {
  const own = <T extends { readonly g: ElementGraphics }>(list: readonly T[]): T[] =>
    list.map((x) => ({ ...x, g: cutGraphics(x.g) }));
  return {
    ...els,
    walls: own(els.walls),
    slabs: own(els.slabs),
    roofs: own(els.roofs),
    beams: own(els.beams),
    footings: own(els.footings),
    ceilings: own(els.ceilings),
    boxes: own(els.boxes),
  };
}

/** Konstrukce proříznuté rovinou řezu. */
function cutItemsOf(m: Model, s: Section, els: SectionElements, f: SectionFrame, log: SkipLog): CutItem[] {
  return [
    ...els.walls.flatMap(
      each(
        log,
        'wall',
        (x) =>
          layeredItem('wall', x.wall.id, x.g, markedWallCut(m, x.wall, f, shownWallCut(m, x, f, s.range))),
        (x) => x.wall.id,
      ),
    ),
    ...els.slabs.flatMap(
      each(
        log,
        'slab',
        (x) =>
          layeredItem(
            'slab',
            x.slab.id,
            x.g,
            markedCut(slabLayers(m, x.slab), shownSlabCut(m, x, f, s.range)),
          ),
        (x) => x.slab.id,
      ),
    ),
    ...els.roofs.flatMap(
      each(
        log,
        'roof',
        (x) =>
          layeredItem(
            'roof',
            x.roof.id,
            x.g,
            markedCut(roofLayers(m, x.roof), shownRoofCut(m, x, f, s.range)),
          ),
        (x) => x.roof.id,
      ),
    ),
    ...els.beams.flatMap(
      each(
        log,
        'beam',
        ({ beam, g }): CutItem[] => [
          { elementId: beam.id, g: g.effect, gx: g, look: beamLook(g), pieces: beamCut(m, beam, f, s.range) },
        ],
        (x) => x.beam.id,
      ),
    ),
    ...els.footings.flatMap(
      each(
        log,
        'footing',
        (x): CutItem[] => [{ elementId: x.s.footing.id, g: x.g.effect, pieces: footingCut(x.s, f, s.range) }],
        (x) => x.s.footing.id,
      ),
    ),
    ...els.ceilings.flatMap(
      each(
        log,
        'ceiling',
        (x): CutItem[] => [
          { elementId: x.s.ceiling.id, g: x.g.effect, pieces: suspendedCut(m, x.s, f, s.range) },
        ],
        (x) => x.s.ceiling.id,
      ),
    ),
    ...els.boxes.flatMap(
      each(
        log,
        'ceiling',
        (x): CutItem[] => {
          const look = boxLook(els, x.s);
          return [
            {
              elementId: x.s.box.id,
              g: x.g.effect,
              ...(look && { look }),
              pieces: boxCut(m, x.s, f, s.range),
            },
          ];
        },
        (x) => x.s.box.id,
      ),
    ),
  ];
}

/** Pohledové plochy prvků za rovinou (stěny, desky, okna a dveře, střechy, trámy). */
function projItemsOf(m: Model, s: Section, els: SectionElements, f: SectionFrame, log: SkipLog): ProjItem[] {
  const far = farGraphics(m, s);
  const farWalls = new Set<Id>();
  return [
    ...els.walls.flatMap(
      each(
        log,
        'wall',
        ({ wall, g }): ProjItem[] => {
          const p = wallProjection(m, wall, f, s.range);
          const fg = p && far(wall, p.depth);
          if (fg) farWalls.add(wall.id);
          const all = p ? [p, ...copingProjection(m, wall, f, s.range)] : [];
          return all.map((x) => ({ ...x, g: fg ?? g, edge: 'wall.view' }));
        },
        (x) => x.wall.id,
      ),
    ),
    ...els.slabs.flatMap(
      each(
        log,
        'slab',
        ({ slab, g }): ProjItem[] => {
          const p = slabProjection(m, slab, f, s.range);
          return p ? [{ ...p, g: far(slab, p.depth) ?? g, edge: 'slab.view' }] : [];
        },
        (x) => x.slab.id,
      ),
    ),
    // Okno a dveře ve vzdálené oblasti jako jejich stěna (stěny jsou v seznamu dřív).
    ...fillItems(m, s, els.walls, f, log, (id) => (farWalls.has(id) ? (m.display.farArea ?? null) : null)),
    ...els.roofs.flatMap(
      each(
        log,
        'roof',
        ({ roof, g }): ProjItem[] =>
          roofProjection(m, roof, f, s.range).map((p) => ({
            ...p,
            g: far(roof, p.depth) ?? g,
            edge: 'roof.view',
          })),
        (x) => x.roof.id,
      ),
    ),
    ...els.beams.flatMap(
      each(
        log,
        'beam',
        ({ beam, g }): ProjItem[] =>
          beamProjection(m, beam, f, s.range).map((p) => ({
            ...p,
            g: far(beam, p.depth) ?? g,
            edge: 'beam.view',
          })),
        (x) => x.beam.id,
      ),
    ),
    // Základ za rovinou je v zemi: kreslí se, jen když se položka zapne (v pohledu fasády nikdy).
    ...els.footings.flatMap(({ s: ft, g }): ProjItem[] =>
      s.kind === 'section' && g.item('footing.view')
        ? footingProjection(ft, f, s.range).map((p) => ({ ...p, g, edge: 'footing.view' }))
        : [],
    ),
    ...els.ceilings.flatMap(
      each(
        log,
        'ceiling',
        (x): ProjItem[] =>
          suspendedProjection(m, x.s, f, s.range).map((p) => ({ ...p, g: x.g, edge: 'ceiling.view' })),
        (x) => x.s.ceiling.id,
      ),
    ),
    ...els.boxes.flatMap(
      each(
        log,
        'ceiling',
        (x): ProjItem[] =>
          boxProjection(m, x.s, f, s.range).map((p) => ({ ...p, g: x.g, edge: 'ceiling.view' })),
        (x) => x.s.box.id,
      ),
    ),
    ...projectedFixtures(m, s, f).map((p): ProjItem => ({ ...p, edge: 'ceiling.view' })),
  ];
}

/** Řezané kusy, okna proříznutá rovinou a pohledové plochy řezu; u pohledu (fasády) se nic neřeže. */
export function sectionItems(
  m: Model,
  s: Section,
  els: SectionElements,
  f: SectionFrame,
  log: SkipLog,
): { cut: CutItem[]; proj: ProjItem[]; fills: FillCutItem[]; shading: ShadingCutItem[] } {
  let stairs: ReturnType<typeof sectionStairs> = { cut: [], proj: [] };
  try {
    stairs = sectionStairs(m, s, f);
  } catch (e) {
    log.add('stair', null, e);
  }
  const roofWins = sectionRoofWindows(m, s, f, log);
  const cut =
    s.kind === 'section' ? [...cutItemsOf(m, s, cutSide(els), f, log), ...stairs.cut, ...roofWins.cut] : [];
  const fills = fillCutItems(m, s, els.walls, f, log);
  const shading = shadingCutItems(m, s, els.walls, f, log);
  return {
    cut: cut.filter((c) => c.pieces.length),
    proj: [...projItemsOf(m, s, els, f, log), ...fillFarItems(fills), ...stairs.proj, ...roofWins.proj],
    fills,
    shading,
  };
}
