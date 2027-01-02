// Hranice vrstev, na které řez kreslí čáru vrstvy zvolenou ve skladbě (layered/marks.ts). Nástroj Kóta jí dá přednost
// před sousední hranicí, která je na obrazovce hned vedle a čáru nemá.
import { roofLayers } from '../roof/queries.ts';
import type { SectionElements } from '../section/visible.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import type { WallLayer } from '../wall-type/types.ts';
import type { SectionLayerLine } from './layer-lines.ts';

/** Pořadí hranic s čárou; vrstvy od referenčního líce / odspodu, hranice 0 = před první vrstvou. */
const edges = (layers: readonly WallLayer[]): number[] =>
  layers.flatMap((l, i) => (l.line ? [l.line === 'inner' ? i : i + 1] : []));

/** Tytéž čáry, hranice se zapnutou a kreslenou čárou mají `marked`. */
export function withMarked(els: SectionElements, lines: readonly SectionLayerLine[]): SectionLayerLine[] {
  const m = els.model;
  const known = new Map<string, readonly number[]>();
  for (const { wall, g } of els.walls)
    if (g.item('wall.mark'))
      m.wallTypes[wall.typeId]?.bands.forEach((b, i) => known.set(`${wall.id}/${i}`, edges(b.layers)));
  // Deska a střecha: hranice se počítají shora.
  const fromTop = (id: string, layers: readonly WallLayer[]) =>
    known.set(
      `${id}/0`,
      edges(layers).map((k) => layers.length - k),
    );
  for (const { slab, g } of els.slabs) if (g.item('slab.mark')) fromTop(slab.id, slabLayers(m, slab));
  for (const { roof, g } of els.roofs) if (g.item('roof.mark')) fromTop(roof.id, roofLayers(m, roof));
  return lines.map((l) =>
    known.get(`${l.elementId}/${l.band ?? 0}`)?.includes(l.boundary) ? { ...l, marked: true } : l,
  );
}
