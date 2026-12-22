// Co řez / pohled kreslí (vyčleněno ze section/draw.ts): konstrukce proříznuté rovinou a pohledové plochy za
// ní, prvek po prvku. Vadný prvek kresbu nezruší (revize 34-1) – přeskočí se a zapíše do záznamníku.
import { beamCut, beamProjection } from '../beam/section.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Id } from '../ids/index.ts';
import { beamLook, layeredLook, type CutLook } from '../layered/look.ts';
import { keptLayers, scopeOf } from '../layered/scope.ts';
import type { Element, Model } from '../model/types.ts';
import { roofLayers } from '../roof/queries.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import { roofCut, roofProjection } from '../roof/section.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { WallLayer } from '../wall-type/types.ts';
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
  /** Čáry a šrafa z položek kresby (stěna, deska, střecha, trám); chybí = z efektu (schodiště, nábytek). */
  readonly look?: CutLook;
  /** Trám: položky kříže a vyčernění oceli (beam/section.ts). */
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

/** Řezaná deska nebo střecha: vrstvy podle rozsahu skladby (celé skladby, ne jen proříznutých vrstev). */
function layeredItem(
  kind: 'slab' | 'roof',
  elementId: Id,
  g: ElementGraphics,
  layers: readonly WallLayer[],
  cut: () => readonly CutPiece[],
): CutItem[] {
  const scope = scopeOf(g, kind);
  if (!scope) return [];
  const fns = layers.map((l) => l.function);
  const pieces = keptLayers(cut(), (p) => p.fn ?? 'finish', scope, fns);
  return [{ elementId, g: g.effect, look: layeredLook(kind, g), pieces }];
}

/** Konstrukce proříznuté rovinou řezu. */
function cutItemsOf(m: Model, s: Section, els: SectionElements, f: SectionFrame, log: SkipLog): CutItem[] {
  return [
    ...els.walls.flatMap(
      each(
        log,
        'wall',
        ({ wall, g }): CutItem[] => {
          const scope = scopeOf(g, 'wall');
          if (!scope) return [];
          const pieces = wallCut(m, wall, f, s.range, scope);
          return [{ elementId: wall.id, g: g.effect, look: layeredLook('wall', g), pieces }];
        },
        (x) => x.wall.id,
      ),
    ),
    ...els.slabs.flatMap(
      each(
        log,
        'slab',
        ({ slab, g }) =>
          layeredItem('slab', slab.id, g, slabLayers(m, slab), () => slabCut(m, slab, f, s.range)),
        (x) => x.slab.id,
      ),
    ),
    ...els.roofs.flatMap(
      each(
        log,
        'roof',
        ({ roof, g }) =>
          layeredItem('roof', roof.id, g, roofLayers(m, roof), () => roofCut(m, roof, f, s.range)),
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
        ({ wall, g }): ProjItem[] => {
          const p = wallProjection(m, wall, f, s.range);
          return p ? [{ ...p, g: far(wall, p.depth) ?? g, edge: 'wall.view' }] : [];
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
    ...fillItems(m, s, els.walls, f, log),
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
