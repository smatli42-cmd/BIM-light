// Okolí schodiště pro AI (navrh-schodiste-2 část 3, etapa K0): co AI potřebuje vědět, než schodiště zadá nebo
// upraví – výška k překonání, podlahy a stropy (spodní líc, otvory), stěny s líci, dveře a okna, místnosti.
// Vše v mm modelu; úrovně nad ±0,000. Jen čte model (dotaz stair.context).
import { pathLength, pointAt, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { storeyStack } from '../model/storeys.ts';
import type { Model, Storey } from '../model/types.ts';
import { openingLevels, sillAboveStorey } from '../opening/geometry.ts';
import { openingName } from '../opening/name.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { slabOpeningsOf } from '../slab-opening/geometry.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { allWalls, findWall, wallSection } from '../wall/queries.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import type { Stair } from './types.ts';
import { zoneSide } from './footprint.ts';

export interface Box {
  readonly min: Vec2;
  readonly max: Vec2;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });

export function boxOf(points: readonly Vec2[]): Box | null {
  if (!points.length) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return { min: { x: Math.min(...xs), y: Math.min(...ys) }, max: { x: Math.max(...xs), y: Math.max(...ys) } };
}

export const grow = (b: Box, d: number): Box => ({
  min: { x: b.min.x - d, y: b.min.y - d },
  max: { x: b.max.x + d, y: b.max.y + d },
});

const overlaps = (a: Box, b: Box | null) =>
  !!b && a.min.x <= b.max.x && b.min.x <= a.max.x && a.min.y <= b.max.y && b.min.y <= a.max.y;

/** Body stopy schodiště (okraje ramen a obrysy podest) – obálka pro okolí a výřez kresby. */
export function stairPoints(s: Stair): Vec2[] {
  const zones = s.footprint.flatMap((z) =>
    z.kind === 'flight'
      ? [...zoneSide(z, 'left'), ...zoneSide(z, 'right')]
      : z.outline === 'auto'
        ? []
        : z.outline,
  );
  return zones.length ? zones : [...s.points];
}

/** Podlaží nad zadaným (nebo null u nejvyššího). */
function storeyAbove(m: Model, storeyId: Id): Storey | null {
  const { stack, index } = storeyStack(m, storeyId);
  return stack[index + 1] ?? null;
}

/** Desky v oblasti: podlahy tohoto podlaží, strop nad ním (spodní líc) a podlahy podlaží nad, s otvory. */
function slabsIn(m: Model, box: Box, base: number, top: number) {
  return allSlabs(m)
    .filter((s) => s.variant.kind === 'main' && overlaps(box, boxOf(s.outline)))
    .map((s) => ({ s, lv: slabLevels(m, s) }))
    .filter(({ lv }) => lv.top > base - 1000 && lv.bottom < top + 500)
    .map(({ s, lv }) => {
      const c = m.compositions[m.slabTypes[s.typeId]?.compositionId ?? ''];
      const role = Math.abs(lv.top - base) <= 500 ? 'floor' : lv.bottom > base + 1000 ? 'ceiling' : 'other';
      return {
        id: s.id,
        role,
        storeyId: s.storeyId,
        typeName: m.slabTypes[s.typeId]?.name ?? '',
        slabFunction: s.slabFunction,
        top: r1(lv.top),
        bottom: r1(lv.bottom),
        thickness: r1(lv.thickness),
        layers: (c?.layers ?? []).map((l) => ({
          material: m.materials[l.materialId]?.name ?? '',
          thickness: l.thickness,
          function: l.function,
        })),
        outline: s.outline.map(pt),
        openings: slabOpeningsOf(m, s.id).map((o) => ({
          id: o.id,
          outline: o.outline.map(pt),
          stairId: o.generator?.generatorId ?? null,
        })),
      };
    });
}

/** Stěny podlaží v oblasti s líci (ref = referenční, opp = protější). */
function wallsIn(m: Model, storeyId: Id, box: Box) {
  return allWalls(m)
    .filter((w) => w.storeyId === storeyId)
    .map((w) => ({ w, g: wallGeometry(m, w) }))
    .filter(({ g }) => overlaps(box, boxOf(g.outline)))
    .map(({ w, g }) => ({
      id: w.id,
      typeName: m.wallTypes[w.typeId]?.name ?? '',
      thickness: wallSection(m, w).thickness,
      faces: [
        { side: 'ref', start: pt(g.faces.ref.start), end: pt(g.faces.ref.end) },
        { side: 'opp', start: pt(g.faces.opp.start), end: pt(g.faces.opp.end) },
      ],
    }));
}

/** Dveře, okna a otvory ve stěnách v oblasti: střed na referenční čáře stěny, rozměry a úrovně. */
function openingsIn(m: Model, wallIds: ReadonlySet<Id>, box: Box) {
  return Object.values(m.openings)
    .filter((o) => wallIds.has(o.hostId))
    .flatMap((o) => {
      const host = findWall(m, o.hostId);
      if (!host) return [];
      const len = pathLength(host.path);
      const center = pointAt(host.path, len > 0 ? (o.offset + o.width / 2) / len : 0);
      if (!overlaps(box, { min: center, max: center })) return [];
      const lv = openingLevels(m, o, host);
      return [
        {
          id: o.id,
          name: openingName(m, o),
          wallId: o.hostId,
          center: pt(center),
          width: o.width,
          height: o.height,
          sill: r1(sillAboveStorey(m, o, host)),
          bottom: r1(lv.bottom),
          top: r1(lv.top),
        },
      ];
    });
}

function roomsIn(m: Model, storeyId: Id, box: Box) {
  const geo = allRoomGeometry(m, storeyId);
  return Object.values(m.rooms)
    .filter((r) => r.storeyId === storeyId)
    .flatMap((r) => {
      const g = geo.get(r.id);
      if (!g || !overlaps(box, boxOf(g.outline))) return [];
      return [{ id: r.id, number: r.number, name: r.name, state: g.state, outline: g.outline.map(pt) }];
    });
}

function stairsIn(m: Model, storeyId: Id, box: Box) {
  return allStairs(m)
    .filter((s) => s.storeyId === storeyId && overlaps(box, boxOf(stairPoints(s))))
    .map((s) => {
      const g = stairGeometry(m, s);
      return typeof g === 'string'
        ? { id: s.id, error: g }
        : { id: s.id, risers: g.steps.risers, bottom: r1(g.bottom), top: r1(g.top) };
    });
}

/** Okolí schodiště nebo oblasti `box` na podlaží `storeyId`. */
export function stairContext(m: Model, storeyId: Id, box: Box) {
  const storey = m.storeys[storeyId];
  if (!storey) return null;
  const above = storeyAbove(m, storeyId);
  const top = above?.elevation ?? storey.elevation + storey.height;
  const slabs = slabsIn(m, box, storey.elevation, top);
  const ceilings = slabs.filter((s) => s.role === 'ceiling');
  const walls = wallsIn(m, storeyId, box);
  return {
    storey: { id: storey.id, name: storey.name, elevation: storey.elevation, height: storey.height },
    above: above && { id: above.id, name: above.name, elevation: above.elevation },
    /** Výška k překonání (z úrovně podlaží na úroveň podlaží nad). */
    rise: r1(top - storey.elevation),
    region: { min: pt(box.min), max: pt(box.max) },
    /** Nejnižší spodní líc stropu nad oblastí (null = nad oblastí není deska). */
    ceilingBottom: ceilings.length ? Math.min(...ceilings.map((s) => s.bottom)) : null,
    slabs,
    walls,
    openings: openingsIn(m, new Set(walls.map((w) => w.id)), box),
    rooms: roomsIn(m, storeyId, box),
    stairs: stairsIn(m, storeyId, box),
  };
}
