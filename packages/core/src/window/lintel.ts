// Překlad nad oknem / dveřmi (formulář okna-dveře q.preklad „překlad jako data“, česká praxe DPS): vlastnost
// typu – výška, uložení na každou stranu a materiál. Leží v tloušťce nosného jádra stěny nad otvorem, od
// nadpraží nahoru. Typ bez údaje (starší projekty) překlad nemá; nové typy ze šablon ho mají zapnutý.
// Řez ho kreslí místo jádra stěny se šrafou svého materiálu (section/cut.ts). Počítá se z modelu.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointAtStation } from '../opening/along.ts';
import { openingLevels, openingSpan, openingsOf } from '../opening/geometry.ts';
import { wallSection } from '../wall/queries.ts';
import { fracAt } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import type { WindowLintel, WindowType } from './types.ts';

/** Výchozí překlad nových typů: ŽB / keramický překlad výšky 250 mm, uložení 150 mm na stranu. */
export const DEFAULT_LINTEL: WindowLintel = { on: true, height: 250, bearing: 150, materialId: null };

/** Krok zhuštění půdorysu překladu po stěně (oblouková stěna, mm). */
const STEP = 200;

/** Zapnutý překlad typu, nebo null. */
export const lintelOf = (t: WindowType | undefined): WindowLintel | null => (t?.lintel?.on ? t.lintel : null);

/** Materiál překladu: zadaný, jinak Železobeton z knihovny v projektu, jinak materiál jádra stěny. */
export function lintelMaterial(model: Model, l: WindowLintel, coreMaterialId: Id): Id {
  if (l.materialId && model.materials[l.materialId]) return l.materialId;
  const rc = Object.values(model.materials).find((m) => m.source?.itemId === 'reinforced-concrete');
  return rc?.id ?? coreMaterialId;
}

export interface LintelBlock {
  readonly openingId: Id;
  /** Půdorys překladu (v tloušťce jádra, s uložením po stranách). */
  readonly footprint: readonly Vec2[];
  readonly bottom: number;
  readonly top: number;
  readonly materialId: Id;
}

/** Překlady nad otvory stěny (jen výplně, jejichž typ má překlad zapnutý). */
export function lintelBlocks(model: Model, wall: Wall): LintelBlock[] {
  return openingsOf(model, wall.id).flatMap((o): LintelBlock[] => {
    const l = o.fill ? lintelOf(model.windowTypes[o.fill.typeId]) : null;
    if (!l || l.height <= 0) return [];
    const { s0, s1 } = openingSpan(o);
    const sec = wallSection(model, wall, undefined, fracAt(wall, (s0 + s1) / 2));
    const core = sec.layers.filter((x) => x.layer.function === 'core');
    const spans = core.length ? core : sec.layers;
    const offs = spans.flatMap((x) => [x.from, x.to]);
    const [a, b] = [Math.min(...offs), Math.max(...offs)];
    const [sa, sb] = [s0 - l.bearing, s1 + l.bearing];
    const n = Math.max(1, Math.ceil((sb - sa) / STEP));
    const ss = Array.from({ length: n + 1 }, (_, i) => sa + ((sb - sa) * i) / n);
    const footprint = [
      ...ss.map((s) => pointAtStation(wall.path, s, a)),
      ...[...ss].reverse().map((s) => pointAtStation(wall.path, s, b)),
    ];
    const top = openingLevels(model, o, wall).top;
    const coreMat = (spans[0] ?? sec.layers[0])?.layer.materialId ?? '';
    return [
      {
        openingId: o.id,
        footprint,
        bottom: top,
        top: top + l.height,
        materialId: lintelMaterial(model, l, coreMat),
      },
    ];
  });
}
