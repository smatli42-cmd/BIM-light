// Obsah popisu skladby z modelu (základ 4): vrstvy typu řezaného prvku v pořadí a řádky textu; bod uchycení
// a kolmice z průřezu (cross.ts), odkazová čára kolmo přes celou konstrukci. Stěna: vrstvy výškového pásu
// v místě bodu uchycení (vícepásový typ), od referenční strany; deska a střecha: skladba shora dolů (střecha
// od krytiny k SDK, číslo = značka typu střechy). Nic se neukládá.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import type { WallLayer } from '../wall-type/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { Wall } from '../wall/types.ts';
import { tagCross } from './cross.ts';
import { rangeText, slabLayerRanges, type LayerRange } from '../flat-roof/layer-ranges.ts';
import type { Slab } from '../slab/types.ts';
import type { OverhangRafter } from '../roof-overhang/zone.ts';
import { normalizeLeader, onPerpendicular } from './leader.ts';
import type { CompositionTag, CompositionTagOptions } from './types.ts';

export { anchorOf, anchorPoint, cutRowOf } from './cross.ts';

export interface TagLayer {
  readonly materialId: string;
  readonly material: string;
  readonly thickness: number;
  /** Rozsah tloušťky proměnné vrstvy desky se spádem (plocha-strecha P4); chybí = stálá tloušťka. */
  readonly range?: LayerRange;
}

function wallLayers(model: Model, wall: Wall, z: number): readonly WallLayer[] {
  const h = wallHeight(model, wall);
  const band = h.bands.find((b) => z >= b.bottom && z <= b.top) ?? (z > h.top ? h.bands.at(-1) : h.bands[0]);
  if (band) return band.layers.map((l) => l.layer);
  return model.wallTypes[wall.typeId]?.bands.at(-1)?.layers ?? [];
}

/** Vrstvy skladby prvku v pořadí popisu a název typu; null = prvek nemá skladbu. */
export function tagLayers(
  model: Model,
  elementId: string,
  z: number,
  reverse: boolean,
  start = 0,
  rafters: readonly OverhangRafter[] = [],
): { title: string; mark: string; layers: TagLayer[] } | null {
  const el = model.elements[elementId];
  if (!el) return null;
  let raw: readonly WallLayer[];
  let title: string;
  let mark: string;
  const names = new Map<WallLayer, string>();
  const ranges = new Map<WallLayer, LayerRange>();
  const own = new Map<WallLayer, number>();
  if (el.category === 'wall') {
    const t = model.wallTypes[el.typeId];
    raw = wallLayers(model, el as Wall, z);
    title = t?.name ?? '';
    mark = t?.mark ?? '';
  } else if (el.category === 'slab' || el.category === 'roof') {
    const t = el.category === 'slab' ? model.slabTypes[el.typeId] : model.roofTypes[el.typeId];
    const comp = t ? model.compositions[t.compositionId] : undefined;
    // Skladba desky i střechy je uložená odspodu; popis jde shora dolů (ČSN, Revit).
    // Střecha nad napojeným stropem: jen zbylé vrstvy (start = první vrstva v místě, slab-roof/zone.ts).
    // V přesahu střechy je vrstva „jen krokve“ dřevem krokví (roof-overhang/zone.ts).
    raw = comp ? swapRafters(model, comp.layers, rafters, names).slice(start).reverse() : [];
    if (el.category === 'slab' && comp) varyingRanges(model, el, comp.layers, raw, ranges, own);
    title = t?.name ?? '';
    mark = t?.mark ?? '';
  } else return null;
  if (!raw.length) return null;
  const ordered = reverse ? [...raw].reverse() : raw;
  const layers = ordered.map((l) => ({
    materialId: l.materialId,
    material: names.get(l) ?? model.materials[l.materialId]?.name ?? l.materialId,
    thickness: own.get(l) ?? l.thickness,
    ...(ranges.get(l) && { range: ranges.get(l) as LayerRange }),
  }));
  return { title, mark, layers };
}

/** Rozsahy proměnných vrstev desky se spádem; vrstvy `raw` jsou tytéž objekty jako ve skladbě. */
function varyingRanges(
  model: Model,
  slab: Slab,
  layers: readonly WallLayer[],
  raw: readonly WallLayer[],
  out: Map<WallLayer, LayerRange>,
  own: Map<WallLayer, number>,
): void {
  const r = slabLayerRanges(model, slab);
  layers.forEach((l, i) => {
    const x = r[i];
    if (!x || !raw.includes(l)) return;
    if (x[0] !== x[1]) out.set(l, x);
    // Nejmenší tloušťku spádové vrstvy může mít deska vlastní (jinak platí typ).
    if (l.variable === 'slope') own.set(l, x[0]);
  });
}

/** Vrstvy „jen krokve“ v přesahu: materiál krokví a název (okap „Krokve – Dřevo“, štít krajní krokev). */
function swapRafters(
  model: Model,
  layers: readonly WallLayer[],
  rafters: readonly OverhangRafter[],
  names: Map<WallLayer, string>,
): readonly WallLayer[] {
  return layers.map((l, i) => {
    const r = rafters.find((x) => x.layer === i);
    if (!r) return l;
    const swapped = { ...l, materialId: r.materialId };
    const wood = model.materials[r.materialId]?.name ?? r.materialId;
    names.set(
      swapped,
      r.kind === 'eave' ? `Krokve – ${wood}` : `Krajní krokev ${r.width} – ${wood} / dutina`,
    );
    return swapped;
  });
}

const mm = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

/** Řádky vrstev popisu: (název typu s celkovou tloušťkou), číslo, materiál, „tl. 20 mm“. */
export function tagLines(
  c: { title: string; layers: readonly TagLayer[] },
  o: Pick<CompositionTagOptions, 'title' | 'numbered' | 'thickness'>,
): string[] {
  const total = c.layers.reduce((a, l) => a + l.thickness, 0);
  const head = o.title && c.title ? [`${c.title} – ${mm(total)} mm`] : [];
  return [
    ...head,
    ...c.layers.map(
      (l, i) =>
        `${o.numbered ? `${i + 1}. ` : ''}${l.material}${o.thickness ? ` tl. ${l.range ? rangeText(l.range) : mm(l.thickness)} mm` : ''}`,
    ),
  ];
}

export interface TagLayout {
  readonly anchor: Vec2;
  /** Odkazová čára: od protilehlého líce konstrukce kolmo přes ni a dál přes body (poslední = spodek popisky). */
  readonly path: readonly Vec2[];
  /** Konec čáry = spodek svislé čáry popisky; nad ním řádky a nahoře kolečko. */
  readonly end: Vec2;
  /** Číslo konstrukce v kolečku; null = bez kolečka. */
  readonly mark: string | null;
  readonly lines: readonly string[];
  readonly layers: readonly TagLayer[];
}

/** Rozvržení popisu z modelu; null = prvek už rovina řezu neprotíná nebo nemá skladbu. */
export function tagLayout(model: Model, s: Section, tag: CompositionTag): TagLayout | null {
  const cross = tagCross(model, s, tag.elementId, tag.anchor);
  if (!cross) return null;
  const { anchor, axis } = cross;
  const c = tagLayers(model, tag.elementId, anchor.y, tag.reverse, cross.start ?? 0, cross.rafters);
  const leader = normalizeLeader(axis, tag.leader) ?? [onPerpendicular(axis, { x: 1000, y: 1000 })];
  if (!c) return null;
  const pts = leader.map((p) => ({ x: anchor.x + p.x, y: anchor.y + p.y }));
  const first = leader[0] as Vec2;
  // Čára protne celou konstrukci: začíná na líci na opačné straně, než jde čára ven.
  const far = first.x * axis.x + first.y * axis.y >= 0 ? cross.back : cross.front;
  return {
    anchor,
    path: [far, ...pts],
    end: pts[pts.length - 1] as Vec2,
    mark: tag.mark && c.mark ? c.mark : null,
    lines: tagLines(c, tag),
    layers: c.layers,
  };
}
