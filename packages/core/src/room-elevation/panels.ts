// Rozvržení rozvinutého pohledu místnosti (výkres obkladu): každý úsek líce stěny je jeden panel (pohled
// zevnitř, u zleva doprava, v nad čistou podlahou), panely vedle sebe s mezerou. Pořadí jako Revit Interior
// Elevation: A = stěna, na kterou se díváme nejvíc k +Y výkresu (sever modelu), dál po směru hodin – další
// panel je stěna vpravo. U celé místnosti druhá řada: podlaha (půdorys) a strop (pohled nahoru zrcadlově,
// tedy v orientaci půdorysu): strop vždy, podlaha s formátem dlaždic. Dno niky je v panelu stěny
// (panel-jambs.ts). Vše se počítá z ploch povrchů (covering/surfaces.ts).
import { faceLevel } from '../covering/face-level.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { boundingWalls } from '../room/bounding.ts';
import { roomInfo } from '../room/queries.ts';
import type { Room } from '../room/types.ts';
import type { Wall } from '../wall/types.ts';
import { faceShape } from '../covering/face-shape.ts';
import { loopRuns, type FaceRun } from '../covering/faces.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { CoveringSurface } from '../covering/surface-types.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import { roomTiling, type SurfaceTiling } from '../covering/tiles.ts';
import { bounds } from '../covering/tiling.ts';
import type { FaceSide } from '../covering/types.ts';
import { faceOpenings, type FaceOpening } from '../covering/wall-surfaces.ts';
import { panelJambs } from './panel-jambs.ts';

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
  /** Plocha → výkres: x = u + dx, y = (flipV ? −v : v) + dy. */
  readonly dx: number;
  readonly dy: number;
  readonly flipV: boolean;
  readonly surfaces: readonly CoveringSurface[];
  readonly tilings: readonly SurfaceTiling[];
  readonly openings: readonly FaceOpening[];
  /** Stěna: střed úseku líce v půdorysu a směr do místnosti (písmeno v orientačním půdorysu, PR1210-1). */
  readonly planMark?: { readonly at: Vec2; readonly inward: Vec2 };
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

interface WallRun {
  readonly run: FaceRun;
  readonly index: number;
  readonly wall: Wall;
}

/** Úseky líců v pořadí jako plochy povrchů (obrys, pak ostrovy), s pořadím úseku téže stěny a strany. */
function wallRuns(model: Model, room: Room): WallRun[] {
  const g = roomInfo(model, room);
  if (g.state !== 'ok' || !g.outline.length) return [];
  const walls = boundingWalls(model, room.storeyId, room.status, room.variant);
  const byId = new Map(walls.map((w) => [w.id, w]));
  const count = new Map<string, number>();
  return [g.outline, ...g.holes].flatMap((loop) =>
    loopRuns(model, walls, loop).flatMap((run) => {
      const wall = byId.get(run.wallId);
      if (!wall) return [];
      const key = `${run.wallId}:${run.side}`;
      const index = count.get(key) ?? 0;
      count.set(key, index + 1);
      return [{ run, index, wall }];
    }),
  );
}

/** Kam se díváme na úsek (vodorovně): u otočené o +90° (u zleva doprava, normála k divákovi). */
function lookOf(r: FaceRun): Vec2 {
  const d = r.at(r.length / 2).dir;
  return { x: -d.y, y: d.x };
}

const neg = (v: Vec2): Vec2 => ({ x: -v.x, y: -v.y });

/** Úhel pohledu po směru hodin od +Y (0 … 2π). */
const azimuth = (look: Vec2) => {
  const a = Math.atan2(look.x, look.y);
  return a < 0 ? a + 2 * Math.PI : a;
};

/**
 * Pořadí stěn: obrys je proti směru hodin (místnost vlevo) a u roste proti němu, takže stěna vpravo je
 * předchozí úsek obrysu – pořadí se obrátí. Začne se stěnou s nejmenším azimutem pohledu (k +Y).
 */
export function orderRuns(runs: readonly WallRun[]): WallRun[] {
  const rev = [...runs].reverse();
  if (!rev.length) return rev;
  let best = 0;
  rev.forEach((r, i) => {
    const a = azimuth(lookOf(r.run));
    const b = azimuth(lookOf((rev[best] as WallRun).run));
    if (a < b - 1e-6 || (Math.abs(a - b) <= 1e-6 && r.run.length > (rev[best] as WallRun).run.length))
      best = i;
  });
  return [...rev.slice(best), ...rev.slice(0, best)];
}

/** Označení A, B, … Z, AA… */
export const markOf = (i: number): string =>
  i < 26 ? String.fromCharCode(65 + i) : markOf(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26));

function wallPanels(model: Model, room: Room, tilings: readonly SurfaceTiling[], gap: number) {
  const floorZ = (model.storeys[room.storeyId]?.elevation ?? 0) + (room.floorOffset ?? 0);
  const level = faceLevel(model, room, floorZ);
  const surfaces = roomSurfaces(model, room);
  let x = 0;
  return orderRuns(wallRuns(model, room)).map(({ run, index, wall }, i): RoomElevationPanel => {
    const { vb, vt, polygons, sloped } = faceShape(model, room, wall, run, level);
    const mine = surfaces.filter(
      (s) => s.place === 'wall' && s.wallId === run.wallId && s.side === run.side && s.run === index,
    );
    const ids = new Set(mine.map((s) => s.id));
    const j = panelJambs(
      surfaces.filter(
        (s) => s.place === 'jamb' && s.wallId === run.wallId && s.side === run.side && s.run === index,
      ),
      tilings,
    );
    const p: RoomElevationPanel = {
      key: `${run.wallId}:${run.side}/${index}`,
      mark: markOf(i),
      place: 'wall',
      wallId: run.wallId,
      side: run.side,
      box: { u0: 0, v0: vb, u1: run.length, v1: Math.max(vb, vt) },
      ...(sloped && { shape: polygons }),
      dx: x,
      dy: 0,
      flipV: false,
      surfaces: [...mine, ...j.shown],
      tilings: [...tilings.filter((t) => ids.has(t.surface.id)), ...j.shownTilings],
      openings: faceOpenings(model, room, wall, run, floorZ),
      planMark: { at: run.at(run.length / 2).point, inward: neg(lookOf(run)) },
      counted: { surfaces: j.hidden, tilings: j.hiddenTilings },
    };
    x += run.length + gap;
    return p;
  });
}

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
    const mine = walls.filter((p) => `${p.wallId}:${p.side}` === face);
    const shift = mine[0]?.dx ?? 0;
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
