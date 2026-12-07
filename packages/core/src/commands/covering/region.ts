// Plochy na líci stěny (prvky stavby 9, připomínky 2026-12-07 krok C; Revit Split Face + Paint): obdélník
// přes výškové zóny s vlastním typem úpravy a vlastním počátkem spárořezu – svislé dělení stěny (kout
// sprchy do stropu), čtverec uprostřed stěny, obklad jen v části délky. Svislé hrany se navážou na začátek
// nebo konec líce (bližší, nebo zadaný), takže plocha v koutě zůstane v koutě i po změně délky stěny.
// Stejné příkazy volá okno výkresu obkladu (svislé dělení, obdélník, úchyty hran, štětec) i AI.
import { regionEdgeAt, edgeU, nextRegionId, regionError, regionsFor } from '../../covering/regions.ts';
import { roomSurfaces } from '../../covering/surfaces.ts';
import { faceKey, type CoveringRegion, type FaceSide, type RegionEdge } from '../../covering/types.ts';
import { zoneBandAt, zoneBands, zonesFor } from '../../covering/zones.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { Room } from '../../room/types.ts';
import { roomOf } from '../room/room.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkType, checkWall, setCoverings, SIDE, TYPE_ID } from './assign.ts';

const GROUP = 'Povrchy';
type Bind = 'auto' | 'start' | 'end';

interface Face {
  roomId: Id;
  wallId: Id;
  side: FaceSide;
}

/** Délka úseku líce v místnosti (plochy povrchů); stěna, která místnost neohraničuje, je chyba. */
function faceLength(model: Model, room: Room, f: Face, run: number): number {
  const s = roomSurfaces(model, room).find(
    (x) => x.place === 'wall' && x.wallId === f.wallId && x.side === f.side && (x.run ?? 0) === run,
  );
  return s?.faceLength ?? fail('not-found', `Stěna ${f.wallId} (${f.side}) místnost neohraničuje`);
}

function start(model: Model, f: Face): Room {
  const room = roomOf(model, f.roomId);
  checkWall(model, f.wallId, f.side);
  return room;
}

function put(model: Model, f: Face, list: readonly CoveringRegion[]): Model {
  for (const r of list) {
    const err = regionError(r);
    if (err) fail('invalid', err);
  }
  const key = faceKey(f.wallId, f.side);
  return setCoverings(model, f.roomId, (c) => {
    const { [key]: _old, ...rest } = c.wallRegions ?? {};
    return { ...c, wallRegions: list.length ? { ...rest, [key]: list } : rest };
  });
}

/** Plocha musí mít po oříznutí na líc šířku (hrany mimo líc se jinak slijí do jednoho bodu). */
function checkWidth(r: CoveringRegion, length: number): void {
  const clamp = (u: number) => Math.max(0, Math.min(length, u));
  const w = Math.abs(clamp(edgeU(r.u1, length)) - clamp(edgeU(r.u0, length)));
  if (!(w > 0.5)) fail('invalid', `Plocha musí mít na líci šířku (líc je dlouhý ${Math.round(length)} mm)`);
}

/** Smaže posuny počátku spárořezu plochy `id` i jejích částí (i osiřelé po dřívější ploše se stejným id). */
function dropOrigin(model: Model, f: Face, id: string): Model {
  const key = `${faceKey(f.wallId, f.side)}#${id}`;
  const mine = (k: string) => k === key || k.startsWith(`${key}/`);
  return setCoverings(model, f.roomId, (c) => {
    const all = Object.entries(c.tileOrigins ?? {});
    if (!all.some(([k]) => mine(k))) return c;
    return { ...c, tileOrigins: Object.fromEntries(all.filter(([k]) => !mine(k))) };
  });
}

const edge = (u: number, length: number, bind: Bind | undefined, old?: RegionEdge): RegionEdge =>
  regionEdgeAt(
    u,
    length,
    bind === 'start' || bind === 'end' ? bind : bind === 'auto' ? undefined : old?.from,
  );

const FACE_PARAMS = {
  roomId: S.id,
  wallId: S.id,
  side: SIDE,
};
const BIND = S.enumOf(
  ['auto', 'start', 'end'],
  'navázání svislých hran: auto = na bližší konec líce, start / end = vzdálenost od začátku / konce',
);
const U = (what: string): JsonSchema => ({
  type: 'number',
  minimum: 0,
  description: `${what} (mm od začátku líce)`,
});
const V1: JsonSchema = {
  oneOf: [{ type: 'number', minimum: 1 }, { type: 'null' }],
  description: 'horní hrana; null = strop',
};

export const coveringAddRegion = defineCommand<
  Face & {
    run?: number;
    u0: number;
    u1: number;
    v0?: number;
    v1?: number | null;
    typeId?: Id | null;
    bind?: Bind;
  }
>({
  name: 'covering.addRegion',
  label: 'Plocha na stěně',
  description:
    'Přidá na líc stěny plochu přes zóny (obdélník s vlastním typem úpravy a vlastním spárořezem): u0–u1 ' +
    'po líci od jeho začátku, v0–v1 nad čistou podlahou (v1 null = ke stropu). Svislé dělení stěny = ' +
    'plocha od místa dělení ke konci líce na celou výšku. typeId nezadaný = typ zóny ve středu plochy ' +
    '(vzhled se nezmění, plochu jde pak obarvit covering.updateRegion). Id plochy (p1, p2…) vrací created ' +
    'a dotaz covering.faceZones › regions; počátek spárořezu plochy covering.setOrigin s region.',
  group: GROUP,
  params: S.object(
    {
      ...FACE_PARAMS,
      run: { type: 'integer', minimum: 0, description: 'úsek líce (výchozí 0)' },
      u0: U('levá hrana'),
      u1: U('pravá hrana'),
      v0: { type: 'number', minimum: 0, description: 'spodní hrana (mm, výchozí 0)' },
      v1: V1,
      typeId: TYPE_ID,
      bind: BIND,
    },
    ['roomId', 'wallId', 'side', 'u0', 'u1'],
  ),
  run(model, p) {
    const room = start(model, p);
    if (p.typeId !== undefined) checkType(model, p.typeId);
    const run = p.run ?? 0;
    const length = faceLength(model, room, p, run);
    if (!(Math.abs(p.u1 - p.u0) > 0.5)) fail('invalid', 'Plocha musí mít šířku (u0 ≠ u1)');
    const v0 = p.v0 ?? 0;
    const v1 = p.v1 ?? null;
    const mid = v1 === null ? v0 + 1 : (v0 + v1) / 2;
    const typeId =
      p.typeId !== undefined
        ? p.typeId
        : (zoneBandAt(zoneBands(zonesFor(room, p.wallId, p.side), 1e6), mid)?.typeId ?? null);
    const list = regionsFor(room, p.wallId, p.side);
    const [a, b] = p.u0 <= p.u1 ? [p.u0, p.u1] : [p.u1, p.u0];
    const region: CoveringRegion = {
      id: nextRegionId(list),
      typeId,
      ...(run !== 0 && { run }),
      u0: edge(Math.min(a, length), length, p.bind ?? 'auto'),
      u1: edge(Math.min(b, length), length, p.bind ?? 'auto'),
      v0,
      v1,
    };
    checkWidth(region, length);
    return { model: dropOrigin(put(model, p, [...list, region]), p, region.id), created: [region.id] };
  },
});

type Patch = { u0?: number; u1?: number; v0?: number; v1?: number | null; typeId?: Id | null; bind?: Bind };

function patched(r: CoveringRegion, p: Patch, length: number): CoveringRegion {
  const u0 = p.u0 ?? edgeU(r.u0, length);
  const u1 = p.u1 ?? edgeU(r.u1, length);
  const [a, b] = u0 <= u1 ? [u0, u1] : [u1, u0];
  return {
    ...r,
    ...(p.typeId !== undefined && { typeId: p.typeId }),
    u0: p.u0 !== undefined || p.u1 !== undefined || p.bind ? edge(a, length, p.bind, r.u0) : r.u0,
    u1: p.u0 !== undefined || p.u1 !== undefined || p.bind ? edge(b, length, p.bind, r.u1) : r.u1,
    ...(p.v0 !== undefined && { v0: p.v0 }),
    ...(p.v1 !== undefined && { v1: p.v1 }),
  };
}

export const coveringUpdateRegion = defineCommand<Face & Patch & { regionId: string }>({
  name: 'covering.updateRegion',
  label: 'Upravit plochu na stěně',
  description:
    'Změní plochu přes zóny na líci stěny (regionId z covering.faceZones › regions): typeId = typ úpravy ' +
    '(štětec), u0 / u1 = svislé hrany (mm od začátku líce), v0 / v1 = výšky (v1 null = strop), bind = ' +
    'navázání svislých hran (bez bind zůstane dosavadní). Tažení hrany ve výkresu volá totéž.',
  group: GROUP,
  params: S.object(
    {
      ...FACE_PARAMS,
      regionId: { type: 'string', description: 'id plochy (p1, p2…)' },
      u0: U('levá hrana'),
      u1: U('pravá hrana'),
      v0: { type: 'number', minimum: 0 },
      v1: V1,
      typeId: TYPE_ID,
      bind: BIND,
    },
    ['roomId', 'wallId', 'side', 'regionId'],
  ),
  run(model, p) {
    const room = start(model, p);
    if (p.typeId !== undefined) checkType(model, p.typeId);
    const list = regionsFor(room, p.wallId, p.side);
    const r = list.find((x) => x.id === p.regionId) ?? fail('not-found', `Plocha ${p.regionId} neexistuje`);
    const length = faceLength(model, room, p, r.run ?? 0);
    const next = patched(r, p, length);
    checkWidth(next, length);
    if (JSON.stringify(next) === JSON.stringify(r)) fail('invalid', 'Plocha se nemění');
    return {
      model: put(
        model,
        p,
        list.map((x) => (x.id === r.id ? next : x)),
      ),
    };
  },
});

export const coveringRemoveRegion = defineCommand<Face & { regionId: string }>({
  name: 'covering.removeRegion',
  label: 'Smazat plochu na stěně',
  description:
    'Odebere plochu přes zóny z líce stěny – místo ní zase platí výškové zóny líce; její posun počátku ' +
    'spárořezu se smaže.',
  group: GROUP,
  params: S.object({ ...FACE_PARAMS, regionId: { type: 'string', description: 'id plochy (p1, p2…)' } }, [
    'roomId',
    'wallId',
    'side',
    'regionId',
  ]),
  run(model, p) {
    const room = start(model, p);
    const list = regionsFor(room, p.wallId, p.side);
    if (!list.some((x) => x.id === p.regionId)) fail('not-found', `Plocha ${p.regionId} neexistuje`);
    const next = put(
      model,
      p,
      list.filter((x) => x.id !== p.regionId),
    );
    return { model: dropOrigin(next, p, p.regionId) };
  },
});
