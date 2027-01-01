// Dotaz pro AI na vazbu vršku stěn ke střeše (střechy S3): ke které střeše je vršek připojený, která
// střecha je nad stěnou (kam ji připojí wall.attachRoof bez roofId) a tvar vršku po délce osy (štít).
import { dist, dot, leftNormal, norm, offsetPath, sub } from '../geometry/index.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import type { SectionFrame } from '../section/frame.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { roofAboveWall, wallFootprint, wallLayerPrisms } from '../wall-roof/attach.ts';
import { platesOver } from '../wall-roof/plate-zone.ts';
import { prismCut } from '../wall-roof/section.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Vršek po délce osy přímé stěny: body (x od začátku, z nad ±0) horní hrany řezu osou. */
function axisProfile(m: Model, w: Wall, bottom: number, flatTop: number): { x: number; z: number }[] {
  if (w.path.kind !== 'line') return [];
  const axis = offsetPath(w.path, wallSection(m, w).faces.axis);
  const d = norm(sub(w.path.end, w.path.start));
  const look = leftNormal(d);
  const d0 = dot(sub(axis.start, w.path.start), look);
  const f: SectionFrame = {
    origin: w.path.start,
    right: d,
    look,
    length: dist(w.path.start, w.path.end),
    depth: 0,
    parts: [{ u0: -1e6, u1: 1e6, d0 }],
  };
  const prisms = wallLayerPrisms(m, w, [wallFootprint(m, w)], bottom, flatTop) ?? [];
  const shape = prismCut(prisms, f)[0];
  if (!shape) return [];
  const top = shape.outer.filter((p) => p.y > bottom + 0.5);
  return top.map((p) => ({ x: r1(p.x), z: r1(p.y) })).sort((a, b) => a.x - b.x);
}

/** Zeď pod pozednicí: kde končí nosná vrstva a jak je nastavená; null = pozednice nad nosnou vrstvou není. */
function plateRow(m: Model, w: Wall) {
  const plates = platesOver(m, w).core;
  if (!plates.length) return null;
  const d = w.plateDetail;
  return {
    beamIds: plates.map((p) => p.id),
    coreTop: r1(Math.min(...plates.map((p) => p.z))),
    core: d?.core ?? 'flat',
    outer: d?.outer ?? 'sheathing',
    fill: d?.fill ?? true,
  };
}

function row(m: Model, w: Wall) {
  const h = wallHeight(m, w);
  return {
    wallId: w.id,
    attachedRoofId: w.roofAttach?.roofId ?? null,
    offset: w.roofAttach?.offset ?? null,
    roofAboveId: roofAboveWall(m, w)?.id ?? null,
    plate: plateRow(m, w),
    flatTop: r1(h.flatTop),
    minTop: r1(h.roofTop?.min ?? h.top),
    maxTop: r1(h.roofTop?.max ?? h.top),
    profile: h.roofTop ? axisProfile(m, w, h.bottom, h.flatTop) : [],
  };
}

export const wallRoofTop = defineQuery<{ storeyId?: string; wallIds?: string[] }, unknown>({
  name: 'wall.roofTop',
  label: 'Vršek stěn ke střeše',
  description:
    'Pro každou stěnu: střecha, ke které je připojený vršek (attachedRoofId, offset; null = bez vazby), ' +
    'střecha nad stěnou (roofAboveId – kam ji připojí wall.attachRoof bez roofId), vršek podle výšky stěny ' +
    '(flatTop), pozednice nad nosnou vrstvou (plate: beamIds, coreTop = koruna nosné vrstvy, core, outer, fill jako ve ' +
    'wall.setPlateDetail; null = žádná), nejnižší a nejvyšší bod vršku (minTop, maxTop, mm nad ±0) a u přímé připojené stěny tvar ' +
    'vršku po délce osy (profile: x od začátku stěny, z nad ±0 – štít = trojúhelník). Volitelně podlaží nebo stěny.',
  group: 'Stěna',
  params: S.object({ storeyId: S.id, wallIds: { type: 'array', items: S.id } }, []),
  run: (m, p) =>
    allWalls(m)
      .filter((w) => (!p.storeyId || w.storeyId === p.storeyId) && (!p.wallIds || p.wallIds.includes(w.id)))
      .map((w) => row(m, w)),
});
