// Viditelná část líce stěny v místnosti (fronta-nalezu-2 DP-2): malba, obklad i výkaz končí tam, kde končí
// stěna (štít a příčka připojené ke střeše, koruna pod pozednicí), pod šikminou (spodní líc střechy) a pod
// podhledem místnosti. Souřadnice roviny líce: u po líci, v nad čistou podlahou.
import { linedRoofFaces } from '../ceiling/lining.ts';
import { add, dist, mul, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { lineIntervals, atFrame, type SectionFrame } from '../section/frame.ts';
import { hangingPrisms } from '../room/hanging.ts';
import { roomInfo } from '../room/queries.ts';
import type { Room } from '../room/types.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import type { Prism } from '../wall-roof/prisms.ts';
import type { RoomFace } from '../wall-roof/room-faces.ts';
import { prismCut } from '../wall-roof/section.ts';
import { zAt } from '../wall-roof/underside.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { aboveCeilings, type FaceLevel } from './face-level.ts';
import type { FaceRun } from './faces.ts';
import {
  clipRect,
  difference,
  planePolygon,
  polygonsArea,
  rect,
  unionRings,
  type PlanePolygon,
} from './polygon.ts';

export interface FaceShape {
  /** Svislý rozsah líce nad čistou podlahou. */
  readonly vb: number;
  readonly vt: number;
  /** Tvar líce bez otvorů; obdélník délka × (vb…vt), pod šikminou seříznutý. */
  readonly polygons: readonly PlanePolygon[];
  /** Líc je seříznutý (není to obdélník). */
  readonly sloped: boolean;
}

/** Tětiva oblouku (mm): šikmina se na oblém líci bere po rovných kouscích. */
const CHORD = 200;
const EPS = 1;
/** Podhled přiléhá k líci, když je tak daleko před ním (mm). */
const BESIDE = 5;

interface Chord {
  readonly u0: number;
  readonly length: number;
  /** Přímka líce v půdorysu; `look` míří do stěny. */
  readonly frame: SectionFrame;
}

/** Přímka od bodu `a` k `b` jako rám řezu, posunutá o `into` mm do stěny. */
function chordOf(a: Vec2, b: Vec2, u0: number, into = 0): Chord {
  const length = dist(a, b);
  const right = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
  // Při pohledu z místnosti roste u doprava, stěna je tedy vlevo od směru u.
  const look = { x: -right.y, y: right.x };
  const parts = [{ u0: 0, u1: length, d0: 0 }];
  return { u0, length, frame: { origin: add(a, mul(look, into)), right, look, length, depth: 0, parts } };
}

/** Líc po rovných kouscích: přesně na líci (`face`) a posunutý o `into` mm do stěny (`wall`; záporně do místnosti). */
export function chords(run: FaceRun, into = EPS): { face: Chord; wall: Chord }[] {
  const n = run.frame.kind === 'plane' ? 1 : Math.max(1, Math.ceil(run.length / CHORD));
  return Array.from({ length: n }, (_, i) => {
    const [u0, u1] = [(run.length * i) / n, (run.length * (i + 1)) / n];
    const [a, b] = [run.at(u0).point, run.at(u1).point];
    return { face: chordOf(a, b, u0), wall: chordOf(a, b, u0, into) };
  });
}

/** Líc stěny připojené ke střeše: řez hranoly stěny těsně za lícem. */
function wallRings(cs: readonly Chord[], prisms: readonly Prism[], floorZ: number): Vec2[][] {
  return cs.flatMap((c) =>
    prismCut(prisms, c.frame).map((p) => p.outer.map((q) => ({ x: q.x + c.u0, y: q.y - floorZ }))),
  );
}

/** Část úseku a–b, kde je šikmina nad podlahou (výšky va, vb v krajích); null = celá pod ní. */
function aboveFloor(a: number, b: number, va: number, vb: number): readonly [number, number] | null {
  if (Math.max(va, vb) <= EPS) return null;
  if (Math.min(va, vb) >= 0) return [a, b];
  const u = a + ((b - a) * va) / (va - vb);
  return va < 0 ? [u, b] : [a, u];
}

/**
 * Části líce nad šikminou (mm nad podlahou), po výšku `vt`. Střecha pod podlahou místnosti (nižší přístavek)
 * líc neřeže – stejně jako podhled (slope-surfaces.ts).
 */
function aboveRoof(cs: readonly Chord[], faces: readonly RoomFace[], floorZ: number, vt: number): Vec2[][] {
  const out: Vec2[][] = [];
  for (const c of cs)
    for (const f of faces)
      for (const poly of f.region)
        for (const [a, b] of lineIntervals(c.frame, [poly.outer, ...poly.holes])) {
          const z = (u: number) => zAt(f, atFrame(c.frame, u, 0)) - floorZ;
          const over = aboveFloor(a, b, z(a), z(b));
          if (!over) continue;
          const [ua, ub] = over;
          const [va, vb] = [z(ua), z(ub)];
          if (Math.min(va, vb) >= vt - EPS / 10) continue;
          const high = Math.max(vt, va, vb) + EPS;
          out.push([
            { x: ua + c.u0, y: va },
            { x: ub + c.u0, y: vb },
            { x: ub + c.u0, y: high },
            { x: ua + c.u0, y: high },
          ]);
        }
  return out;
}

const top = (polys: readonly PlanePolygon[]) => Math.max(...polys.flatMap((p) => p.outer.map((q) => q.y)));

/** Části líce nad podhledy, které k němu přiléhají. */
const overCeilings = (run: FaceRun, low: NonNullable<FaceLevel['low']>, vt: number) =>
  chords(run, -BESIDE).flatMap(({ wall }) => aboveCeilings(low, wall.frame, wall.u0, vt));

/** Kde k líci přiléhá stěna nad podlahou (bok vikýře k čelu, stěna pod stropem k obvodu), líc vidět není. */
function behindHanging(model: Model, room: Room, run: FaceRun, floorZ: number): Vec2[][] {
  const prisms = hangingPrisms(model, room, roomInfo(model, room));
  if (!prisms.length) return [];
  const front = chords(run, -BESIDE - (run.recess ?? 0)).map((c) => c.wall);
  return wallRings(front, prisms, floorZ);
}

/**
 * Čelo vikýře v líci fasády končí v modelu zkoseným rohem s bokem, ten ale začíná až nad šikminou. Pod ním líc
 * v místnosti vidět je, proto se doplní do kraje úseku (napojení stěn se nemění).
 */
function toCorners(run: FaceRun, polygons: PlanePolygon[], hanging: readonly Vec2[][], vb: number) {
  if (run.recess === undefined || !hanging.length || !polygons.length) return polygons;
  const xs = polygons.flatMap((p) => p.outer.map((q) => q.x));
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const topAt = (x: number) =>
    Math.max(...polygons.flatMap((p) => p.outer.filter((q) => Math.abs(q.x - x) < EPS).map((q) => q.y)));
  const covered = (box: Vec2[]) => hanging.some((h) => polygonsArea(clipRect(planePolygon(h), box)) > EPS);
  const gaps = [rect(0, vb, x0, topAt(x0)), rect(x1, vb, run.length, topAt(x1))];
  const own = [x0 > EPS, x1 < run.length - EPS];
  return unionRings([...polygons.map((p) => [...p.outer]), ...gaps.filter((g, i) => own[i] && covered(g))]);
}

/** Líc rovné stěny bez střechy pod podhledy různých výšek; pod jedním podhledem je to zase obdélník. */
function underCeilings(
  run: FaceRun,
  low: NonNullable<FaceLevel['low']>,
  vb: number,
  vt: number,
  whole: readonly PlanePolygon[],
): FaceShape {
  const cut = overCeilings(run, low, vt);
  const polygons = cut.length ? difference(whole, cut) : whole;
  if (!polygons.length) return { vb, vt: vb, polygons, sloped: false };
  const high = Math.min(vt, top(polygons));
  const flat = Math.abs(polygonsArea(polygons) - run.length * (high - vb)) < run.length;
  if (!flat) return { vb, vt: high, polygons, sloped: true };
  return { vb, vt: high, polygons: planePolygon(rect(0, vb, run.length, high)), sloped: false };
}

/** Tvar líce úseku stěny v místnosti s podlahou ve výšce `floorZ` a světlou výškou `roomH`. */
export function faceShape(model: Model, room: Room, wall: Wall, run: FaceRun, level: FaceLevel): FaceShape {
  const { floorZ, roomH, low } = level;
  let h: ReturnType<typeof wallHeight>;
  try {
    h = wallHeight(model, wall);
  } catch {
    return { vb: 0, vt: roomH, polygons: planePolygon(rect(0, 0, run.length, roomH)), sloped: false };
  }
  const vb = Math.max(0, h.bottom - floorZ);
  const vt = Math.min(roomH, h.top - floorZ);
  if (vt - vb < EPS || run.length < EPS) return { vb, vt, polygons: [], sloped: false };
  const whole = planePolygon(rect(0, vb, run.length, vt));
  const faces = linedRoofFaces(model, room);
  if (!h.roofTop && !faces.length)
    return low ? underCeilings(run, low, vb, vt, whole) : { vb, vt, polygons: whole, sloped: false };
  const cs = chords(run);
  const hanging = behindHanging(model, room, run, floorZ);
  let polygons = whole;
  if (h.roofTop) {
    const outlines = wallGeometry(model, wall, Number.NEGATIVE_INFINITY).outlines;
    const prisms = wallLayerPrisms(model, wall, outlines, h.bottom, h.flatTop) ?? [];
    const rings = wallRings(
      cs.map((c) => c.wall),
      prisms,
      floorZ,
    );
    polygons = unionRings(rings).flatMap((p) => clipRect([p], rect(0, vb, run.length, vt)));
    polygons = toCorners(run, polygons, hanging, vb);
  }
  const cut = [
    ...aboveRoof(
      // Vnější líc boku vikýře leží na okraji otvoru: o střeše rozhoduje bod před lícem, ne na něm.
      run.hanging ? chords(run, -BESIDE).map((c) => c.wall) : cs.map((c) => c.face),
      faces,
      floorZ,
      vt,
    ),
    ...(low ? overCeilings(run, low, vt) : []),
    ...hanging,
  ];
  polygons = cut.length ? difference(polygons, cut) : polygons;
  if (!polygons.length) return { vb, vt: vb, polygons, sloped: true };
  return { vb, vt: Math.min(vt, top(polygons)), polygons, sloped: !!h.roofTop || cut.length > 0 };
}

/** Líc bez toho, co z něj zakrývají předstěny (front-faces.ts). Výšky zůstanou – zóny a dělení se měří dál od nich. */
export function coveredShape(s: FaceShape, cut: readonly Vec2[][]): FaceShape {
  return cut.length ? { ...s, polygons: difference(s.polygons, cut), sloped: true } : s;
}
