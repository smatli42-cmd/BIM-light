// Terén v řezu (navrh-teren T1b): čára průniku terénu s rovinou řezu, pod ní pruh zeminy. Uvnitř domu (i pod jeho
// podlahou a v suterénu) zemina není a čára pokračuje čárkovaně. Zemina v rovině řezu zakryje, co je za ní.
import { keyhole, rect } from '../../covering/polygon.ts';
import type { Primitive } from '../../drawing/primitives.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { scaleHatch } from '../../hatch/scale.ts';
import { libraryHatch } from '../../hatch/registry.ts';
import type { Model } from '../../model/types.ts';
import { horizontal } from '../../section/cut.ts';
import { atFrame, lineIntervals, type SectionFrame, type SectionPart } from '../../section/frame.ts';
import type { CutItem } from '../../section/items.ts';
import type { Section } from '../../section/types.ts';
import { blendColor } from '../../style/hatch-graphics.ts';
import { DEFAULT_HALFTONE } from '../../style/layer-mode.ts';
import { styleOfView } from '../../view/effective.ts';
import { hatchLayerMode } from '../../view/hatch-layers.ts';
import { HATCH_ORIGIN } from '../../wall/draw-hatch.ts';
import { houseShapeIn } from '../house-place.ts';
import type { Terrain } from '../types.ts';
import { BIG, cropLine, groundShapes, splitLine } from './ground-line.ts';
import { TERRAIN_ROLE, terrainLine, terrainLook, type TerrainLook } from './look.ts';
import { terrainProfile } from './profile.ts';

export interface TerrainInDrawing {
  /** Zemina jako řezaný kus: zakrývá hrany a výplně za sebou, sama se nekreslí. */
  readonly cover: CutItem;
  readonly primitives: readonly Primitive[];
}

/** O kolik smí být dům nad terénem, aby pod ním ještě stál (sokl, násyp pod deskou); mm. */
const STANDS = 1000;

/** Řez nábytkem ani pohled na něj terén nemá. */
export const showsTerrain = (s: Section): boolean => !s.purpose || s.purpose === 'building';

/** Čáry terénu nad úsekem roviny řezu v souřadnicích výkresu. */
export function partLines(m: Model, t: Terrain, f: SectionFrame, part: SectionPart): Vec2[][] {
  const [a, b] = [atFrame(f, part.u0, part.d0), atFrame(f, part.u1, part.d0)];
  return terrainProfile(t, m.project.georef, a, b).map((l) => l.map((p) => ({ x: part.u0 + p.s, y: p.z })));
}

const spread = (ring: readonly Vec2[]) => {
  const [xs, ys] = [ring.map((p) => p.x), ring.map((p) => p.y)];
  return { u0: Math.min(...xs), u1: Math.max(...xs), z0: Math.min(...ys), z1: Math.max(...ys) };
};

/**
 * Místa domu v řezu: od stropu podlaží, které u terénu nebo pod ním stojí, až dolů. Podlaží vyložené vysoko nad
 * terénem (převis) zeminu pod sebou nechá, nad stropem garáže pod zahradou zemina je.
 */
export function houseColumns(
  m: Model,
  s: Section,
  f: SectionFrame,
  part: SectionPart,
  cut: readonly CutItem[],
  lines: readonly (readonly Vec2[])[],
): Vec2[][] {
  const footings = cut
    .filter((c) => m.footings[c.elementId])
    .flatMap((c) => c.pieces.flatMap((p) => p.shapes.map((s) => spread(s.outer))));
  return houseShapeIn(m, s).places.flatMap(({ ring, z0, z1 }) =>
    lineIntervals({ ...f, parts: [part] }, [ring]).flatMap(([u0, u1]) => {
      // Dům stojí na svých základech: spodek je základová spára.
      const own = footings.filter((x) => x.u1 > u0 && x.u0 < u1 && x.z1 > z0 - STANDS && x.z0 < z0);
      const base = Math.min(z0, ...own.map((x) => x.z0));
      const inside = lines.flatMap((l) => splitLine(l, [rect(u0, -BIG, u1, BIG)], []));
      const stands = inside.some((p) => p.where === 'house' && p.points.some((q) => q.y >= base - STANDS));
      return stands ? [rect(u0, -BIG, u1, z1)] : [];
    }),
  );
}

/** Šrafa zeminy v měřítku šraf stylu; vlastní úprava šrafy v projektu má přednost. */
function soil(m: Model, s: Section, look: TerrainLook, polygons: readonly Vec2[][]): Primitive[] {
  const item = look.gx.item('terrain.soil');
  // Vrstva Šrafy › Šrafy řezu platí i pro zeminu: skrytá = bez šrafy, šedá = prolnutá s bílou.
  const layer = hatchLayerMode(m.display, s, 'cut')?.mode;
  const hatch = m.display.hatches['hatch.teren'] ?? libraryHatch('hatch.teren');
  if (!item || !hatch || layer === 'hidden' || !look.gx.item('hatch.cut')) return [];
  const { color, pen } = item.stroke;
  const style = styleOfView(m.display, s);
  const shared = {
    kind: 'hatch' as const,
    hatch: scaleHatch(hatch, style.hatchScale ?? 1),
    pen,
    lineColor: layer === 'halftone' ? blendColor(color, (style.halftone ?? DEFAULT_HALFTONE).blend) : color,
    fillColor: null,
    origin: HATCH_ORIGIN,
    source: { elementId: look.t.id, role: TERRAIN_ROLE.soil },
  };
  return polygons.map((polygon) => ({ ...shared, polygon }));
}

/** Zemina jako řezaný kus bez vlastní kresby (jen zakrývání). */
export const coverItem = (look: TerrainLook, shapes: CutItem['pieces'][number]['shapes']): CutItem => ({
  elementId: look.t.id,
  g: look.gx.effect,
  pieces: [{ elementId: look.t.id, materialId: '', core: false, shapes, band: horizontal(0, 1, 0, 0) }],
});

export function sectionTerrain(
  m: Model,
  s: Section,
  f: SectionFrame,
  cut: readonly CutItem[],
): TerrainInDrawing | null {
  const look = m.site?.terrain && showsTerrain(s) ? terrainLook(m, s) : null;
  if (!look) return null;
  const line = look.gx.item('terrain.line');
  const through = look.gx.item('terrain.throughHouse');
  const depth = Number(look.gx.itemState('terrain.soil').options.depth ?? 5) * s.scale;
  const pieces = cut.flatMap((c) => c.pieces.flatMap((p) => p.shapes.map((x) => x.outer)));
  const [cover, band, lines]: [CutItem['pieces'][number]['shapes'][number][], Vec2[][], Primitive[]] = [[], [], []]; // prettier-ignore
  for (const part of f.parts) {
    const drawn = partLines(m, look.t, f, part);
    const house = houseColumns(m, s, f, part, cut, drawn);
    for (const l of drawn) {
      cover.push(...groundShapes(l, null, house, null));
      band.push(...groundShapes(l, depth, [...house, ...pieces], s.range).map(keyhole));
      for (const p of splitLine(l, house, pieces)) {
        const item = p.where === 'house' ? through : p.where === 'ground' ? line : null;
        const role = p.where === 'house' ? TERRAIN_ROLE.through : TERRAIN_ROLE.line;
        if (item)
          lines.push(...cropLine(p.points, s.range).map((q) => terrainLine(look.t.id, q, item.stroke, role)));
      }
    }
  }
  return { cover: coverItem(look, cover), primitives: [...soil(m, s, look, band), ...lines] };
}
