// Generátor půdorysu stěn (základy 5, 11; katalog pohledů: „Stěna: smlouva s kreslením“; plán stěn Z2; NZ4).
// Stěna nevolí barvu, šrafu ani pero sama: výplň dá funkce grafiky, čáry a šrafu položky kresby `wall.*`
// (layered/items.ts). Obrys je sjednocený přes všechny viditelné stěny, hranice vrstev jen mezi různými
// materiály. Čelní čára volného konce jen se zapnutými konci stěn (`endLines`).
import type { Primitive } from '../drawing/primitives.ts';
import { layeredLook } from '../layered/look.ts';
import { layerMarks, wallOutward } from '../layered/marks.ts';
import { cutGraphics, type ElementGraphics } from '../style/graphics.ts';
import { drawCutLines, type CutLineItem, type CutLinePiece } from './cut-lines.ts';
import { freeEndCaps } from './draw-extras.ts';
import { layerBandFrame, layerHatch, type DrawLookup } from './draw-hatch.ts';
import type { WallGeometry } from './geometry.ts';

export interface WallDrawItem {
  readonly geom: WallGeometry;
  /** Výsledná grafika stěny (funkce grafiky); neviditelné stěny se sem nedávají. */
  readonly g: ElementGraphics;
}

/** Výplň a šrafy jedné stěny. */
export function drawWallFills(item: WallDrawItem, look: DrawLookup): Primitive[] {
  const { geom } = item;
  const g = item.g.effect;
  const id = geom.wallId;
  const out: Primitive[] = [];
  if (g.fillColor !== null) {
    for (const polygon of geom.outlines)
      out.push({
        kind: 'fill',
        polygon,
        color: g.fillColor,
        transparency: g.transparency,
        source: { elementId: id, role: 'výplň' },
      });
  }
  if (item.g.item('wall.hatch')) {
    for (const layer of geom.layers)
      for (const p of layer.polygons)
        out.push(...layerHatch(layer, p, g, look, id, layerBandFrame(geom, layer)));
  }
  return out;
}

/** Čáry vrstev zvolené ve skladbě stěny. */
function planMarks({ path, section, layers }: WallGeometry) {
  const [first, last] = [section.layers[0], section.layers.at(-1)];
  const side = (last?.to ?? 0) >= (first?.from ?? 0) ? 'left' : 'right';
  return layerMarks(
    layers.map((l) => l.span.layer),
    wallOutward(path, side),
  );
}

/** Čáry všech stěn najednou (obrys sjednocený přes napojené stěny). */
export function drawWallLines(items: readonly WallDrawItem[]): Primitive[] {
  const pieces: CutLinePiece[] = items.flatMap((it, item) => {
    const marks = planMarks(it.geom);
    return it.geom.layers.flatMap((l, layer) =>
      l.polygons.map((polygon) => ({
        polygon,
        item,
        layer,
        materialId: l.span.layer.materialId,
        core: l.span.layer.function === 'core',
        ...(marks?.[layer] ? { mark: marks[layer] } : {}),
      })),
    );
  });
  // Čela volných konců stěn, které mají konce stěn vypnuté (grafika `endLines`), se nekreslí.
  const lineItems: CutLineItem[] = items.map((it) => ({
    elementId: it.geom.wallId,
    look: layeredLook('wall', it.g),
    hiddenCaps: it.g.effect.endLines ? [] : freeEndCaps(it.geom),
  }));
  return drawCutLines(lineItems, pieces);
}

/** Kresba stěn: výplně a šrafy, potom čáry. */
export function drawWalls(walls: readonly WallDrawItem[], look: DrawLookup): Primitive[] {
  // Stěna je v půdorysu vždy řezaná (pravidla s podmínkou `part`).
  const items = walls.map((it) => ({ ...it, g: cutGraphics(it.g) }));
  return [...items.flatMap((it) => drawWallFills(it, look)), ...drawWallLines(items)];
}
