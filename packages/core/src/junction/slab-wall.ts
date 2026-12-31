// Napojení desky na stěnu (uložení stropu) podle priority materiálů – jedno pravidlo pro řez, 3D a výkazy
// (základ 7; Archicad priorita průniku, Revit „k jádru“ + Spojit geometrii). Deska a stěna, které se překrývají
// výškou i půdorysem:
// - Nosná deska s prioritou jádra ≥ priorita jádra stěny prořízne jádro stěny a vrstvy na straně desky (vnitřní
//   omítku) ve své výšce; vrstvy za vnějším lícem jádra (zateplení, vnější omítka) jdou přes čelo desky souvisle
//   a desku samy ořízne (deska končí na vnějším líci jádra).
// - Deska s nižší prioritou (dřevo na ŽB stěně) a podlaha (skladba podlahy) do stěny nezasahují – stěna je ořízne.
// - Strop podkroví se stěnou porovná po vrstvách a výřez má jen do její výšky (ceiling-wall.ts).
// Stejný materiál (beton × beton) se v řezu slije bez čáry. Nic se neukládá, počítá se z modelu.
// Fáze: zbouraný a nový prvek spolu nikdy nestojí, proto se nenapojují (hlášení uživatele 2026-11-27).
import { clipRect, planePolygon, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { joinRank } from '../join-priority/rank.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { boxed, type Boxed } from '../room/boxed.ts';
import { simplePieces } from '../section/pieces.ts';
import { signedArea, slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { isStructural, type Slab } from '../slab/types.ts';
import { isStackedWall } from '../wall/band-model.ts';
import { wallGeometryBands } from '../wall/geometry-bands.ts';
import { wallGeometry, type LayerGeometry, type WallGeometry } from '../wall/geometry.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { ceilingWallCuts, jointPlan, type CutSink } from './ceiling-wall.ts';

/** Výřez: jednoduchý mnohoúhelník v půdorysu a výškový rozsah (mm nad ±0,000). */
export interface PlanCut {
  readonly footprint: readonly Vec2[];
  readonly bottom: number;
  readonly top: number;
  /** Prvek, který řeže (deska ve stěně, stěna v desce). */
  readonly by: Id;
}

export interface SlabWallCuts {
  /** Co desky vyřízly ze stěny: index vrstvy → výřezy. */
  readonly wall: ReadonlyMap<Id, ReadonlyMap<number, readonly PlanCut[]>>;
  /** Co stěny vyřízly z desky. */
  readonly slab: ReadonlyMap<Id, readonly PlanCut[]>;
}

const priority = (m: Model, materialId: Id) => joinRank(m, materialId);

/** Priorita jádra desky (nosné vrstvy, jinak nejvyšší ze všech). */
function slabCorePriority(m: Model, s: Slab): number {
  const t = m.slabTypes[s.typeId];
  const layers = (t && m.compositions[t.compositionId]?.layers) || [];
  const core = layers.filter((l) => l.function === 'core');
  return Math.max(0, ...(core.length ? core : layers).map((l) => priority(m, l.materialId)));
}

const area = (polys: readonly PlanePolygon[], ring: readonly Vec2[]) =>
  ring.length >= 3 ? polygonsArea(clipRect(polys, ring)) : 0;

/** Rozdělení vrstev stěny: jádro, strana desky, vzdálená strana (za vnějším lícem jádra). */
function layerSides(layers: readonly LayerGeometry[], plan: readonly PlanePolygon[]) {
  const coreIdx = layers.flatMap((l, i) => (l.span.layer.function === 'core' ? [i] : []));
  const c0 = coreIdx.length ? Math.min(...coreIdx) : 0;
  const c1 = coreIdx.length ? Math.max(...coreIdx) : layers.length - 1;
  const sideArea = (idx: number[]) =>
    idx.reduce((s, i) => s + (layers[i]?.polygons ?? []).reduce((a, p) => a + Math.abs(signedArea(p)), 0), 0);
  const overlap = (idx: number[]) =>
    idx.reduce((s, i) => s + (layers[i]?.polygons ?? []).reduce((a, p) => a + area(plan, p), 0), 0);
  const ref = layers.map((_, i) => i).filter((i) => i < c0);
  const opp = layers.map((_, i) => i).filter((i) => i > c1);
  // Vzdálená strana (zateplení) = vrstvy, nad kterými deska z větší části neleží; deska po obou stranách
  // (vnitřní nosná stěna) = žádná vzdálená strana.
  // Vzdálená strana = strana se zateplením (obvodová stěna); bez izolace rozhodne překryv: vrstvy, nad kterými
  // deska z větší části neleží. Deska po obou stranách (vnitřní nosná stěna) = žádná vzdálená strana.
  const insulated = (idx: number[]) => idx.some((i) => layers[i]?.span.layer.function === 'insulation');
  if (insulated(ref) !== insulated(opp)) return { far: new Set(insulated(ref) ? ref : opp) };
  const outside = (idx: number[]) => idx.length > 0 && overlap(idx) < sideArea(idx) / 2;
  const far =
    outside(ref) && outside(opp)
      ? overlap(ref) <= overlap(opp)
        ? ref
        : opp
      : outside(ref)
        ? ref
        : outside(opp)
          ? opp
          : [];
  return { far: new Set(far) };
}

/** Deska s hodnotami společnými pro všechny stěny (počítají se jednou, až když je první stěna potřebuje). */
function slabFacts(m: Model, s: Slab) {
  let levels: ReturnType<typeof slabLevels> | undefined;
  let plan: { polys: PlanePolygon[]; box: Boxed } | undefined;
  return {
    s,
    levels: () => (levels ??= slabLevels(m, s)),
    plan: () => (plan ??= withBox(jointPlan(m, s))),
  };
}
const withBox = (polys: PlanePolygon[]) => ({ polys, box: boxed(polys.flatMap((p) => p.outer)) });

/** Zasahuje obrys stěny do obálky desky? Bez toho je plocha překryvu nula a průnik se nepočítá. */
function meets(o: readonly Vec2[], b: Boxed): boolean {
  const a = boxed(o);
  return a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;
}

/** Výřezy dvojice, která se výškou překrývá. */
function pairCuts(
  m: Model,
  w: Wall,
  slab: ReturnType<typeof slabFacts>,
  out: { wall: Map<number, PlanCut[]>; slab: PlanCut[] },
) {
  const lv = slab.levels();
  // Výškové pásy skladby (wall/band-model.ts): každý pás ve výšce desky má svoje výřezy a desku ořízne ve své
  // výšce (fronta R1225-2); nad korunou a pod patou stěny platí krajní pás.
  if (!isStackedWall(m, w)) {
    const g = wallGeometry(m, w, Number.NEGATIVE_INFINITY);
    return bandCuts(m, w, slab, g, 0, {
      wall: (i, c) => addTo(out.wall, i, c),
      slab: (c) => out.slab.push(c),
    });
  }
  const seen = new Set<number>();
  for (const b of wallGeometryBands(m, w)) {
    if (b.bottom >= lv.top || b.top <= lv.bottom) continue;
    const first = !seen.has(b.band);
    seen.add(b.band);
    bandCuts(m, w, slab, b.geometry, b.band, {
      wall: (i, c) => first && addTo(out.wall, bandLayer(i, b.band), c),
      slab: (c) => addLevel(out.slab, c, Math.max(b.bottom, c.bottom), Math.min(b.top, c.top)),
    });
  }
}

/** Klíč vrstvy ve výřezech: pořadí v pásu + výškový pás (první pás = samotné pořadí). */
const bandLayer = (layer: number, band: number): number => layer + band * 1000;

const addTo = (map: Map<number, PlanCut[]>, key: number, cuts: readonly PlanCut[]) =>
  map.set(key, [...(map.get(key) ?? []), ...cuts]);

const sameFootprint = (a: readonly Vec2[], b: readonly Vec2[]): boolean =>
  a.length === b.length && a.every((p, i) => p.x === b[i]?.x && p.y === b[i]?.y);

/** Přidá výřez desky ve výšce `bottom`–`top`; navazuje-li na stejný výřez pod ním, jen ho prodlouží. */
function addLevel(cuts: PlanCut[], c: PlanCut, bottom: number, top: number): void {
  if (top <= bottom) return;
  const i = cuts.findIndex(
    (x) => x.by === c.by && x.top === bottom && sameFootprint(x.footprint, c.footprint),
  );
  if (i >= 0) cuts[i] = { ...(cuts[i] as PlanCut), top };
  else cuts.push({ ...c, bottom, top });
}

/**
 * Plochá střecha leží na stěnách, které začínají pod ní a nad ni nevyčnívají. Atika vyčnívá a střechu ořízne sama,
 * stejně jako obruba celá ve výšce skladby – ta by jinak zmizela.
 */
function coversWall(m: Model, w: Wall, s: Slab, lv: { bottom: number; top: number }): boolean {
  if (s.slabFunction !== 'roof') return false;
  const h = wallHeight(m, w);
  return h.bottom < lv.bottom - 1 && h.top <= lv.top + 1;
}

/** Výřezy desky a stěny s jednou skladbou (geometrie `g`). */
function bandCuts(
  m: Model,
  w: Wall,
  slab: ReturnType<typeof slabFacts>,
  g: WallGeometry,
  band: number,
  out: CutSink,
) {
  const { s } = slab;
  const lv = slab.levels();
  const { polys: plan, box } = slab.plan();
  const near = g.outlines.filter((o) => meets(o, box));
  if (!near.length) return;
  countWork('slabWallPair');
  if (!near.some((o) => area(plan, o) > 1)) return;
  const z = { bottom: lv.bottom, top: lv.top };
  const coreWall = Math.max(
    0,
    ...g.layers
      .filter((l) => l.span.layer.function === 'core')
      .map((l) => priority(m, l.span.layer.materialId)),
  );
  if (s.slabFunction === 'ceiling')
    return ceilingWallCuts(m, { wall: w, geometry: g, band, core: coreWall }, s, plan, out);
  const wins = (isStructural(s) || coversWall(m, w, s, lv)) && slabCorePriority(m, s) >= coreWall;
  const { far } = layerSides(g.layers, plan);
  g.layers.forEach((layer, i) => {
    if (wins && !far.has(i)) {
      const cuts = plan.flatMap(simplePieces).map((footprint) => ({ footprint, ...z, by: s.id }));
      out.wall(i, cuts);
    } else for (const p of layer.polygons) out.slab({ footprint: p, ...z, by: w.id });
  });
}

/** Výřezy pro všechny dvojice stěna × deska modelu (hlavní model); drží se jen pro několik posledních modelů. */
export const slabWallCuts: (m: Model) => SlabWallCuts = modelMemo(() => '', computeCuts);

function computeCuts(m: Model): SlabWallCuts {
  const wall = new Map<Id, Map<number, PlanCut[]>>();
  const slab = new Map<Id, PlanCut[]>();
  const slabs = allSlabs(m)
    .filter((s) => s.variant.kind === 'main')
    .map((s) => slabFacts(m, s));
  for (const w of allWalls(m)) {
    if (w.variant.kind !== 'main') continue;
    // Deska jiného podlaží stěnu výškou nepotká – vyřadí se dřív, než se zakládají výřezy.
    const h = slabs.some(({ s }) => canJoinStatus(w.status, s.status)) ? wallHeight(m, w) : null;
    for (const s of slabs) {
      if (!h || !canJoinStatus(w.status, s.s.status)) continue;
      const lv = s.levels();
      if (lv.bottom >= h.top || lv.top <= h.bottom) continue;
      const out = { wall: wall.get(w.id) ?? new Map<number, PlanCut[]>(), slab: slab.get(s.s.id) ?? [] };
      pairCuts(m, w, s, out);
      if (out.wall.size) wall.set(w.id, out.wall);
      if (out.slab.length) slab.set(s.s.id, out.slab);
    }
  }
  return { wall, slab };
}

/** Výřezy desek ve vrstvě stěny; `band` = výškový pás skladby, kterému vrstva patří. */
export const wallLayerSlabCuts = (m: Model, wallId: Id, layer: number, band = 0): readonly PlanCut[] =>
  slabWallCuts(m).wall.get(wallId)?.get(bandLayer(layer, band)) ?? [];

/** Výřezy stěn v desce. */
export const slabCutsByWalls = (m: Model, slabId: Id): readonly PlanCut[] =>
  slabWallCuts(m).slab.get(slabId) ?? [];

/** Plocha průniku jednoduchého mnohoúhelníku s obrysy (mm²) – pro výkazy. */
export const overlapArea = (polys: readonly (readonly Vec2[])[], ring: readonly Vec2[]): number =>
  polys.reduce((s, p) => s + area(planePolygon(p), ring), 0);
