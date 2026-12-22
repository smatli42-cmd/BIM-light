// Seznam typů stěn, desek a střech do kostry okna: skupiny, miniatura skladby, „4 vrstvy · 480 mm“ a počet kusů;
// kusy typu v modelu pro „Vybrat kusy“ a kopii (docs/maketa-editor-typu-ostatni.md, část 1).
import {
  allRoofs,
  allSlabs,
  allWalls,
  roofTypeUsage,
  slabTypeUsage,
  typeProperties,
  wallTypeUsage,
  type Id,
  type Model,
  type WallLayer,
} from '@bim-light/core';
import { miniature } from '../../layer-picture/index.ts';
import { dormerMarks } from '../usage-text.ts';
import type { TypeGroup, TypeRow } from '../shell/types.ts';
import { typesOf, type LayerKind, type LayerType } from './ctx.ts';
import { countText, SLAB_KINDS, SLAB_ORDER, totalText } from './summary.ts';

/** Vrstvy typu, jak je ukazuje seznam: u stěny s více pásy horní (hlavní) pás. */
export function shownLayers(m: Model, t: LayerType): readonly WallLayer[] {
  if ('bands' in t) return t.bands.at(-1)?.layers ?? [];
  return m.compositions[t.compositionId]?.layers ?? [];
}

/** Kolikrát je typ použitý (u stěn a střech i v typech vikýřů, které ho drží). */
export function usageOf(m: Model, kind: LayerKind, id: Id): number {
  if (kind === 'wallType') return wallTypeUsage(m, id);
  return kind === 'slabType' ? slabTypeUsage(m, id) : roofTypeUsage(m, id);
}

/** Kusy typu v modelu. */
export function piecesOf(m: Model, kind: LayerKind, id: Id): Id[] {
  const all = kind === 'wallType' ? allWalls(m) : kind === 'slabType' ? allSlabs(m) : allRoofs(m);
  return all.filter((x) => x.typeId === id).map((x) => x.id);
}

/** „typ vikýře V1“ – typy vikýřů, které typ stěny nebo střechy drží (nález 23-4). */
export function dormersOf(m: Model, kind: LayerKind, id: Id): string {
  const marks = kind === 'slabType' ? [] : dormerMarks(m, id);
  if (!marks.length) return '';
  return `${marks.length === 1 ? 'typ' : 'typy'} vikýře ${marks.join(', ')}`;
}

const thumbs = new WeakMap<readonly WallLayer[], Map<LayerKind, string>>();
function thumbOf(layers: readonly WallLayer[], kind: LayerKind): string {
  const known = thumbs.get(layers) ?? new Map<LayerKind, string>();
  thumbs.set(layers, known);
  const old = known.get(kind);
  if (old !== undefined) return old;
  const svg = thumb(layers, kind);
  known.set(kind, svg);
  return svg;
}

/** Miniatura skladby: stěna stojí, deska leží, střecha je šikmo. */
export const thumb = (
  layers: readonly Pick<WallLayer, 'function' | 'thickness'>[],
  kind: LayerKind,
): string => miniature([...layers].reverse(), kind === 'wallType' ? 'v' : 'h', kind === 'roofType' ? 24 : 0);

function rowOf(m: Model, kind: LayerKind, t: LayerType): TypeRow {
  const layers = shownLayers(m, t);
  return {
    id: t.id,
    mark: t.mark,
    name: t.name,
    size: `${countText(layers.length)} · ${totalText(layers, kind === 'slabType')}`,
    count: usageOf(m, kind, t.id),
    thumb: thumbOf(layers, kind),
  };
}

type Group = readonly [id: string, title: string, chip: string, own: (t: LayerType) => boolean];

const external = (t: LayerType) => 'bands' in t && typeProperties(t).isExternal;
const GROUPS: Readonly<Record<LayerKind, readonly Group[]>> = {
  wallType: [
    ['external', 'Obvodové', 'Obvodové', external],
    ['internal', 'Vnitřní', 'Vnitřní', (t) => !external(t)],
  ],
  slabType: SLAB_ORDER.map((f): Group => [
    f,
    SLAB_KINDS[f][1],
    '',
    (t) => 'slabFunction' in t && t.slabFunction === f,
  ]),
  roofType: [['roofs', 'Šikmé střechy', '', () => true]],
};

export function layerGroups(m: Model, kind: LayerKind): TypeGroup[] {
  const types = Object.values(typesOf(m, kind)).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  return GROUPS[kind].map(([id, title, chip, own]) => ({
    id,
    title,
    chip,
    rows: types.filter(own).map((t) => rowOf(m, kind, t)),
  }));
}
