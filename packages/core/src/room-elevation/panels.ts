// Rozvržení rozvinutého pohledu místnosti (výkres obkladu): každý úsek líce stěny je jeden panel (pohled
// zevnitř, u zleva doprava, v nad čistou podlahou), panely vedle sebe s mezerou. Pořadí jako Revit Interior
// Elevation: A = stěna, na kterou se díváme nejvíc k +Y výkresu (sever modelu), dál po směru hodin – další
// panel je stěna vpravo. U celé místnosti druhá řada: podlaha (půdorys) a strop (pohled nahoru zrcadlově,
// tedy v orientaci půdorysu): strop vždy, podlaha s formátem dlaždic. Dno niky je v panelu stěny
// (panel-jambs.ts). Vše se počítá z ploch povrchů (covering/surfaces.ts).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { CoveringSurface } from '../covering/surface-types.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import { roomTiling, type SurfaceTiling } from '../covering/tiles.ts';
import { bounds } from '../covering/tiling.ts';
import type { FaceSide } from '../covering/types.ts';
import type { FaceOpening } from '../covering/wall-surfaces.ts';
import { facePanels, type PanelFront } from './front-panels.ts';
import { wallPanels } from './wall-panels.ts';

export { markOf, orderRuns } from './wall-panels.ts';

export interface PanelBox {
  readonly u0: number;
  readonly v0: number;
  readonly u1: number;
  readonly v1: number;
}

export interface RoomElevationPanel {
  /** `wallId:strana/úsek`, `floor`, `ceiling`, nebo `slope/n` (podhled na šikmině). */
  readonly key: string;
  /** Označení stěny (A, B, …); podlaha a strop prázdné. */
  readonly mark: string;
  readonly place: 'wall' | 'floor' | 'ceiling';
  /** Podhled na šikmině: samostatný panel ve své rovině (skutečná plocha), bez dělení na díly. */
  readonly slope?: boolean;
  readonly wallId?: Id;
  readonly side?: FaceSide;
  /** Rozsah v rovině plochy (u, v); u stěny 0…délka × spodek…vršek líce. */
  readonly box: PanelBox;
  /** Líc seříznutý šikminou nebo vrškem stěny (jinak obdélník `box`). */
  readonly shape?: readonly PlanePolygon[];
  /** Obrys stěny i za předstěnou (jinak `shape`). */
  readonly outline?: readonly PlanePolygon[];
  /** Plocha → výkres: x = u + dx, y = (flipV ? −v : v) + dy. */
  readonly dx: number;
  readonly dy: number;
  readonly flipV: boolean;
  readonly surfaces: readonly CoveringSurface[];
  readonly tilings: readonly SurfaceTiling[];
  readonly openings: readonly FaceOpening[];
  /** Stěna: střed úseku líce v půdorysu a směr do místnosti (písmeno v orientačním půdorysu, PR1210-1). */
  readonly planMark?: { readonly at: Vec2; readonly inward: Vec2 };
  /** Předstěny před touto stěnou (jejich panely následují). */
  readonly fronts?: readonly PanelFront[];
  /** Líc předstěny kreslený přes panel stěny za ní: klíč toho panelu. */
  readonly front?: string;
  /** Ostění a boky nik: v pohledu kolmé, nekreslí se, ale počítají se do rozpisky (krok D 2026-12-07). */
  readonly counted?: {
    readonly surfaces: readonly CoveringSurface[];
    readonly tilings: readonly SurfaceTiling[];
  };
}

/** Bod plochy panelu ve výkrese. */
export const toDrawing = (p: RoomElevationPanel, q: Vec2): Vec2 => ({
  x: q.x + p.dx,
  y: (p.flipV ? -q.y : q.y) + p.dy,
});

/** Posun ve výkrese → posun v rovině plochy (strop je zrcadlený). */
export const toPlaneDelta = (p: RoomElevationPanel, d: Vec2): Vec2 => ({ x: d.x, y: p.flipV ? -d.y : d.y });

/** Mezera mezi panely a mezi řadami (mm na papíře; vejdou se kóty obou sousedů). */
export const PANEL_GAP_MM = 32;
export const ROW_GAP_MM = 44;

/** Panel podlahy / stropu (plochy celku i dílů dělení, D3) ve druhé řadě s horní hranou `top` a levou `left`. */
function flatPanel(
  place: 'floor' | 'ceiling',
  ss: readonly CoveringSurface[],
  ts: readonly SurfaceTiling[],
  left: number,
  top: number,
): RoomElevationPanel {
  const b = bounds(ss.flatMap((s) => s.polygons));
  const flipV = place === 'ceiling';
  return {
    key: place,
    mark: '',
    place,
    box: { u0: b.u0, v0: b.v0, u1: b.u1, v1: b.v1 },
    dx: left - b.u0,
    dy: flipV ? top + b.v0 : top - b.v1,
    flipV,
    surfaces: ss,
    tilings: ts,
    openings: [],
  };
}

const planCache = new WeakMap<Model, Map<string, RoomElevationPanel | null>>();

/**
 * Panel podlahy v souřadnicích půdorysu (D3b: dělení podlahy myší v půdorysu): rovina podlahy je u = x, v = y,
 * takže bod půdorysu = bod roviny (dx = dy = 0). Stejné díly, hranice a přichycení jako panel výkresu
 * obkladu. Null u místnosti bez plochy podlahy.
 */
export function floorPlanPanel(model: Model, room: Room): RoomElevationPanel | null {
  const m = planCache.get(model) ?? new Map<string, RoomElevationPanel | null>();
  planCache.set(model, m);
  if (m.has(room.id)) return m.get(room.id) ?? null;
  const ss = roomSurfaces(model, room).filter((x) => x.place === 'floor' && x.polygons.length);
  const ts = roomTiling(model, room).filter((x) => x.surface.place === 'floor');
  const b = ss.length ? bounds(ss.flatMap((s) => s.polygons)) : null;
  const p = b ? flatPanel('floor', ss, ts, b.u0, b.v1) : null;
  m.set(room.id, p);
  return p;
}

/**
 * Panely pohledu: `face` = klíč `wallId:strana` (jen ta stěna), null = všechny stěny + podlaha a strop
 * s formátem. `scale` určí mezery (mm na papíře × měřítko).
 */
export function elevationPanels(
  model: Model,
  room: Room,
  face: string | null,
  scale: number,
): RoomElevationPanel[] {
  // Pamatuje se pro daný model (pohyb myši v okně výkresu se ptá na počátky při každém překreslení).
  const m = cache.get(model) ?? new Map<string, RoomElevationPanel[]>();
  cache.set(model, m);
  const key = `${room.id}|${face ?? ''}|${scale}`;
  const hit = m.get(key);
  if (hit) return hit;
  const out = computePanels(model, room, face, scale);
  m.set(key, out);
  return out;
}

const cache = new WeakMap<Model, Map<string, RoomElevationPanel[]>>();

function computePanels(model: Model, room: Room, face: string | null, scale: number): RoomElevationPanel[] {
  const tilings = roomTiling(model, room);
  const walls = wallPanels(model, room, tilings, PANEL_GAP_MM * scale);
  if (face !== null) {
    const mine = facePanels(walls, face);
    const shift = mine.find((p) => !p.front)?.dx ?? 0;
    return mine.map((p) => ({ ...p, dx: p.dx - shift }));
  }
  const top = -ROW_GAP_MM * scale;
  let left = 0;
  const surfaces = roomSurfaces(model, room);
  const flats = (['floor', 'ceiling'] as const).flatMap((place) => {
    const ts = tilings.filter((x) => x.surface.place === place);
    // Strop vždy (malba = množství barvy, rozhodnutí uživatele 2026-12-07 / D), podlaha s formátem dlaždic
    // nebo s dělením (D3: díly podlahy mají vlastní typ a spárořez).
    const ss = surfaces.filter((x) => x.place === place && x.polygons.length);
    const shown = place === 'ceiling' || ts.length || ss.some((x) => x.region);
    if (!ss.length || !shown) return [];
    const p = flatPanel(place, ss, ts, left, top);
    left += p.box.u1 - p.box.u0 + PANEL_GAP_MM * scale;
    return [p];
  });
  const slopes = surfaces
    .filter((x) => x.place === 'slope')
    .map((s, i): RoomElevationPanel => {
      const b = bounds(s.polygons);
      const at = { dx: left - b.u0, dy: top - b.v1, flipV: false };
      left += b.u1 - b.u0 + PANEL_GAP_MM * scale;
      const box = { u0: b.u0, v0: b.v0, u1: b.u1, v1: b.v1 };
      const own = { box, surfaces: [s], tilings: tilings.filter((x) => x.surface.id === s.id), openings: [] };
      return { key: `slope/${i}`, mark: '', place: 'ceiling', slope: true, ...own, ...at };
    });
  return [...walls, ...flats, ...slopes];
}
