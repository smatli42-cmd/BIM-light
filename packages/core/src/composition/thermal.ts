// Orientační tepelná technika skladby (docs/maketa-editor-typu-ostatni.md 2.1): U = 1 / (Rsi + Σ d/λ + Rse) jen
// z vlastností materiálů v datech, bez tepelných mostů. Odpory při přestupu tepla podle ČSN EN ISO 6946 (směr
// toku). Vrstva bez λ se nezapočte a řekne se která – výsledek je pak horší, než jaká skladba opravdu je.
import type { Id } from '../ids/index.ts';
import type { Material } from '../material/types.ts';
import type { Model } from '../model/types.ts';
import { typeProperties } from '../wall-props/resolve.ts';
import type { WallLayer } from '../wall-type/types.ts';

/** Kde konstrukce je: rozhoduje o odporech při přestupu tepla. */
export type ThermalPlace = 'wall-external' | 'wall-internal' | 'floor' | 'ceiling' | 'flat-roof' | 'roof';

/** [Rsi, Rse] v m²·K/W; vnitřní konstrukce má vnitřní odpor na obou stranách. */
export const SURFACE_RESISTANCE: Readonly<Record<ThermalPlace, readonly [number, number]>> = {
  'wall-external': [0.13, 0.04],
  'wall-internal': [0.13, 0.13],
  floor: [0.17, 0.17],
  ceiling: [0.1, 0.1],
  'flat-roof': [0.1, 0.04],
  roof: [0.1, 0.04],
};

export interface ThermalLayer {
  readonly materialId: Id;
  readonly thickness: number;
  readonly lambda: number | null;
  /** Odpor vrstvy d/λ [m²·K/W]; null = nezapočtená (chybí λ, nebo je nad větranou mezerou). */
  readonly r: number | null;
  /** Vrstva nad pojistnou hydroizolací šikmé střechy: odděluje ji větraná mezera, do U nepatří. */
  readonly ventilated: boolean;
}

export interface ThermalResult {
  /** Součinitel prostupu tepla [W/(m²·K)]; null = žádná vrstva nemá λ. */
  readonly u: number | null;
  /** Odpor skladby s přestupy [m²·K/W]. */
  readonly rTotal: number;
  readonly rsi: number;
  readonly rse: number;
  /** Vrstvy v pořadí dat. */
  readonly layers: readonly ThermalLayer[];
  /** Pořadí vrstev, kterým chybí λ (a započítat by se měly). */
  readonly missing: readonly number[];
  /** Plošná hmotnost [kg/m²]; null = některé vrstvě chybí objemová hmotnost. */
  readonly mass: number | null;
}

type Materials = Readonly<Record<Id, Material>>;

/**
 * První vrstva nad krokvemi, která je fólie (úroveň „Hydroizolace a fólie“): nad ní je větraná mezera s latěmi.
 * U střechy bez krokví ve skladbě větraná mezera není.
 */
function ventilatedFrom(layers: readonly WallLayer[], materials: Materials): number {
  const core = layers.map((l) => l.function).lastIndexOf('core');
  if (core < 0) return layers.length;
  const i = layers.findIndex((l, k) => k > core && materials[l.materialId]?.joinLevelId === 'join-membrane');
  return i < 0 ? layers.length : i + 1;
}

export function thermalOf(
  layers: readonly WallLayer[],
  materials: Materials,
  place: ThermalPlace,
): ThermalResult {
  const [rsi, rse] = SURFACE_RESISTANCE[place];
  const open = place === 'roof' ? ventilatedFrom(layers, materials) : layers.length;
  const rows = layers.map((l, i): ThermalLayer => {
    const lambda = materials[l.materialId]?.lambda ?? null;
    const ventilated = i >= open;
    const r = lambda && !ventilated ? l.thickness / 1000 / lambda : null;
    return { materialId: l.materialId, thickness: l.thickness, lambda, r, ventilated };
  });
  const rTotal = rows.reduce((s, l) => s + (l.r ?? 0), rsi + rse);
  const densities = layers.map((l) => materials[l.materialId]?.density ?? null);
  const mass = densities.reduce<number | null>(
    (s, d, i) => (s === null || d === null ? null : s + (d * (layers[i]?.thickness ?? 0)) / 1000),
    0,
  );
  return {
    u: rows.some((l) => l.r !== null) ? 1 / rTotal : null,
    rTotal,
    rsi,
    rse,
    layers: rows,
    missing: rows.flatMap((l, i) => (!l.lambda && !l.ventilated ? [i] : [])),
    mass,
  };
}

/** Umístění konstrukce typu stěny, desky nebo střechy (null = typ neexistuje). */
export function thermalPlaceOf(m: Model, typeId: Id): ThermalPlace | null {
  const wall = m.wallTypes[typeId];
  if (wall) return typeProperties(wall).isExternal ? 'wall-external' : 'wall-internal';
  const slab = m.slabTypes[typeId];
  if (slab)
    return slab.slabFunction === 'roof' ? 'flat-roof' : slab.slabFunction === 'ceiling' ? 'ceiling' : 'floor';
  return m.roofTypes[typeId] ? 'roof' : null;
}

/** Vrstvy typu v pořadí dat; stěna s více výškovými pásy má bez `band` horní (hlavní) pás, jako editor. */
export function typeLayers(m: Model, typeId: Id, band?: number): readonly WallLayer[] {
  const wall = m.wallTypes[typeId];
  if (wall) return wall.bands.at(band ?? -1)?.layers ?? [];
  const id = (m.slabTypes[typeId] ?? m.roofTypes[typeId])?.compositionId;
  return (id && m.compositions[id]?.layers) || [];
}
