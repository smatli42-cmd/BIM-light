// Věnec na zdi (docs/navrh-podkrovi-detaily.md 5): železobetonový pás v šířce nosné vrstvy, který drží na vršku zdi.
// Uložená je jen výška a materiál (`wall.ringBeam`), poloha se vždy počítá: u rovného vršku od něj dolů, pod pozednicí od
// jejího spodku, u štítu ve výšce věnce okapové zdi, se kterou se v rohu potká (věnec obíhá dům v jedné výšce). Je to
// vodorovný pás výšek – ostatní výstupy v něm jen vymění materiál nosné vrstvy, nic se nekreslí navíc (základ 4).
import type { Id } from '../ids/index.ts';
import { joinedWalls } from '../junction/joined.ts';
import { basicMaterial } from '../material/named.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { builtModel } from '../wall/built-model.ts';
import { wallGeometry, type WallGeometry } from '../wall/geometry.ts';
import type { LayerSpan } from '../wall/layers.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall, WallRingBeam } from '../wall/types.ts';
import { layerLevels, wallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { plateZone } from '../wall-roof/plate-zone.ts';
import { prismTopRange } from '../wall-roof/prisms.ts';

export interface RingLevel {
  /** Spodek a vršek věnce (mm nad ±0). */
  readonly bottom: number;
  readonly top: number;
  readonly materialId: Id;
}

/** Nejnižší bod koruny nosné vrstvy zdi připojené ke střeše. */
function crownMin(model: Model, wall: Wall): number | null {
  const h = wallHeight(model, wall);
  const core = wallGeometry(model, wall, Number.NEGATIVE_INFINITY)
    .layers.filter((l) => l.span.layer.function === 'core')
    .flatMap((l) => l.polygons);
  return prismTopRange(wallLayerPrisms(model, wall, core, h.bottom, h.flatTop) ?? [])?.min ?? null;
}

function ringTop(model: Model, wall: Wall): number {
  const h = wallHeight(model, wall);
  if (!h.roofTop) {
    const band = h.bands.length - 1;
    const core = (h.bands[band]?.layers ?? []).findIndex((l) => l.layer.function === 'core');
    return core < 0 ? h.top : layerLevels(h, core, band).top;
  }
  const own = plateZone(model, wall);
  if (own) return own.z;
  const near = joinedWalls(model, wall).flatMap((id) => {
    const zone = plateZone(model, model.elements[id] as Wall);
    return zone ? [zone.z] : [];
  });
  const min = crownMin(model, wall) ?? h.top;
  return Math.min(min, ...near);
}

const levels = modelMemo(
  () => '',
  () => new WeakMap<Wall, RingLevel | null>(),
);

function levelOf(model: Model, wall: Wall): RingLevel | null {
  const r = wall.ringBeam;
  const core = wallSection(model, wall).layers.find((l) => l.layer.function === 'core');
  if (!r || !core) return null;
  const top = ringTop(model, wall);
  const bottom = Math.max(wallHeight(model, wall).bottom, top - r.height);
  if (top - bottom < 1) return null;
  return { bottom, top, materialId: ringMaterial(model, r) ?? core.layer.materialId };
}

/** Železobeton projektu, ze kterého je věnec bez zvoleného materiálu; null = v projektu není. */
export const ringConcrete = (m: Model): Id | null => basicMaterial(m, 'Železobeton', 'reinforced-concrete');

const ringMaterial = (m: Model, { materialId }: WallRingBeam): Id | null =>
  materialId && m.materials[materialId] ? materialId : ringConcrete(m);

/** Výška a materiál věnce zdi; null = zeď věnec nemá. */
export function ringLevel(given: Model, wall: Wall): RingLevel | null {
  if (!wall.ringBeam) return null;
  const model = builtModel(given);
  const known = levels(model);
  let hit = known.get(wall);
  if (hit === undefined) known.set(wall, (hit = levelOf(model, wall)));
  return hit;
}

/** Geometrie zdi v úrovni věnce: nosné vrstvy mají jeho materiál, půdorys zůstává. */
export const withRing = (g: WallGeometry, materialId: Id): WallGeometry => {
  const swap = (s: LayerSpan): LayerSpan =>
    s.layer.function === 'core' ? { ...s, layer: { ...s.layer, materialId } } : s;
  return {
    ...g,
    section: { ...g.section, layers: g.section.layers.map(swap) },
    layers: g.layers.map((l) => ({ ...l, span: swap(l.span) })),
  };
};

/** Geometrie zdi v rovině řezu půdorysu (`level` nad ±0): prochází-li věncem, je v nosné vrstvě jeho materiál. */
export function ringAtLevel(model: Model, wall: Wall, g: WallGeometry, level: number): WallGeometry {
  const r = ringLevel(model, wall);
  return r && level > r.bottom && level < r.top ? withRing(g, r.materialId) : g;
}

/** Výchozí výška věnce (mm): modul keramického zdiva. */
export const DEFAULT_RING_HEIGHT = 250;
