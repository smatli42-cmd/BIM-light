// Skladba podlahy u nástupu a výstupu schodiště (navrh-schodiste-ai-2 tabulka etap K3, ukázka U1; rozhodl Code
// 117–119): o kolik leží nosná úroveň (horní líc nosné desky bez vrstev nad jádrem) pod hotovou podlahou. Bod
// se bere 150 mm před první hranou (nástup) a za poslední hranou (výstup); nosná deska je nejvyšší nosná deska
// pod bodem, jejíž nosný líc leží do 600 mm pod podlahou. Díly skladby s `auto` z toho berou nosnou úroveň
// (hrubý první stupeň vyšší, poslední nižší). Jen čte model.
import { add, mid, mul, sub, type Vec2 } from '../geometry/index.ts';
import { readValue } from '../memo/read-value.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { isStructural, type Slab } from '../slab/types.ts';
import type { StairLayout } from './layout.ts';

/** Podlaha u konce schodiště: hloubka nosné úrovně pod hotovou podlahou a nosná deska. */
export interface StairFloorAt {
  readonly depth: number;
  readonly slabId: string;
}

export interface StairFloors {
  readonly foot: StairFloorAt | null;
  readonly head: StairFloorAt | null;
}

/** Jak daleko před / za hranou se hledá podlaha (mm). */
export const FLOOR_PROBE = 150;
/** Nejhlubší skladba podlahy, kterou ještě bereme (mm). */
export const FLOOR_MAX = 600;

/** Tloušťka vrstev nad nosným jádrem desky (vrstvy jsou zdola nahoru; bez jádra 0). */
function aboveCore(m: Model, s: Slab): number {
  const layers = m.compositions[m.slabTypes[s.typeId]?.compositionId ?? '']?.layers ?? [];
  let last = -1;
  layers.forEach((l, i) => {
    if (l.function === 'core') last = i;
  });
  return last < 0 ? 0 : layers.slice(last + 1).reduce((a, l) => a + l.thickness, 0);
}

const bearing = (m: Model, s: Slab) => m.slabTypes[s.typeId]?.loadBearing === true || isStructural(s);

const covers = (s: Slab, p: Vec2) =>
  pointInPolygon(p, s.outline) && !(s.holes ?? []).some((h) => pointInPolygon(p, h));

/** Podlaha v bodě `p` s hotovou podlahou na úrovni `level` (mm nad ±0), nebo null bez nosné desky. */
export const floorAt = (m: Model, p: Vec2, level: number): StairFloorAt | null =>
  readValue(m, `floorAt/${p.x},${p.y}/${level}`, (x) => findFloor(x, p, level));

function findFloor(m: Model, p: Vec2, level: number): StairFloorAt | null {
  let best: { top: number; slabId: string } | null = null;
  for (const s of allSlabs(m)) {
    if (s.variant.kind !== 'main' || s.status === 'demolished' || !bearing(m, s) || !covers(s, p)) continue;
    let top: number;
    try {
      top = slabLevels(m, s).top - aboveCore(m, s);
    } catch {
      continue;
    }
    if (top > level + 1 || top < level - FLOOR_MAX) continue;
    if (!best || top > best.top) best = { top, slabId: s.id };
  }
  return best && { depth: Math.max(0, Math.round((level - best.top) * 10) / 10), slabId: best.slabId };
}

/** Podlaha u nástupu (před první hranou) a u výstupu (za poslední hranou). */
export function stairFloors(m: Model, layout: StairLayout, bottom: number, top: number): StairFloors {
  const first = layout.runs[0];
  const last = layout.runs[layout.runs.length - 1];
  const e0 = first?.edges[0];
  const e1 = last?.edges[last.edges.length - 1];
  return {
    foot: first && e0 ? floorAt(m, sub(mid(e0[0], e0[1]), mul(first.dir, FLOOR_PROBE)), bottom) : null,
    head: last && e1 ? floorAt(m, add(mid(e1[0], e1[1]), mul(last.dir, FLOOR_PROBE)), top) : null,
  };
}
