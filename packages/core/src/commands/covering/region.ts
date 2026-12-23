// Plocha na líci stěny – obdélník s vlastním typem a spárořezem (krok C připomínek 2026-12-07, Revit Split
// Face + Paint). Od dělení ploch (návrh `docs/navrh-deleni-ploch.md` 3.5) jsou to zkratky nad dělením:
// obdélník = až čtyři čáry omezené na obdélník (hrana na okraji líce, u podlahy nebo stropu čáru nemá)
// a díl uvnitř; pozdější plocha je nahoře. AI a starší recepty fungují beze změny, nové nástroje
// používají covering.divide / divideGrid / mergeParts.
import { nextDividerId, nextPartId } from '../../division/data.ts';
import { unmergePart } from '../../division/edit.ts';
import { partRects, rectsBox } from '../../division/layout.ts';
import { EPS } from '../../division/segments.ts';
import { settle } from '../../division/settle.ts';
import type { Divider, DividerAt, SurfaceDivision } from '../../division/types.ts';
import { faceKey, type FaceSide } from '../../covering/types.ts';
import { zoneBandAt, zoneBands, zonesFor } from '../../covering/zones.ts';
import type { Id } from '../../ids/index.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkType, SIDE, TYPE_ID } from './assign.ts';
import { faceCtx, GROUP, must, putDivision, type FaceCtx } from './division-ctx.ts';

type Bind = 'auto' | 'start' | 'end';
interface Face {
  roomId: Id;
  wallId: Id;
  side: FaceSide;
}
interface Rect {
  u0: number;
  u1: number;
  v0: number;
  v1: number | null;
}

const ctxOf = (model: Parameters<typeof faceCtx>[0], f: Face) =>
  faceCtx(model, f.roomId, faceKey(f.wallId, f.side));

function edgeAt(u: number, length: number, bind: Bind): DividerAt {
  const from = bind === 'start' || bind === 'end' ? bind : u <= length / 2 ? 'start' : 'end';
  return { from, d: Math.round((from === 'start' ? u : length - u) * 10) / 10 };
}

/** Dělení s obdélníkem `r` jako novým dílem `id` (nahoře) na úseku `run`. */
function withRect(
  c: FaceCtx,
  run: number,
  r: Rect,
  id: string,
  typeId: Id | null,
  bind: Bind,
): SurfaceDivision {
  const ext = c.exts[run] ?? fail('not-found', `Úsek ${run} líce neexistuje`);
  const u0 = Math.max(0, Math.min(r.u0, r.u1));
  const u1 = Math.min(ext.length, Math.max(r.u0, r.u1));
  if (!(u1 - u0 > EPS))
    fail('invalid', `Plocha musí mít na líci šířku (líc je dlouhý ${Math.round(ext.length)} mm)`);
  const dividers: Divider[] = [...c.division.dividers];
  const nid = () => nextDividerId({ dividers, parts: [] });
  const add = (d: Omit<Divider, 'id'>) => {
    const x = { id: nid(), ...d } as Divider;
    dividers.push(x);
    return x.id;
  };
  const rr = run > 0 ? { run } : {};
  const L =
    u0 > EPS ? add({ ...rr, dir: 'v', at: edgeAt(u0, ext.length, bind), ends: ['edge', 'edge'] }) : null;
  const R =
    u1 < ext.length - EPS
      ? add({ ...rr, dir: 'v', at: edgeAt(u1, ext.length, bind), ends: ['edge', 'edge'] })
      : null;
  const B =
    r.v0 > EPS
      ? add({ ...rr, dir: 'h', at: { from: 'floor', d: r.v0 }, ends: [L ?? 'edge', R ?? 'edge'] })
      : null;
  const T =
    r.v1 !== null && r.v1 < ext.vt - EPS
      ? add({ ...rr, dir: 'h', at: { from: 'floor', d: r.v1 }, ends: [L ?? 'edge', R ?? 'edge'] })
      : null;
  const fix = (x: string | null) => {
    const k = dividers.findIndex((d) => d.id === x);
    if (k >= 0) dividers[k] = { ...(dividers[k] as Divider), ends: [B ?? 'edge', T ?? 'edge'] };
  };
  fix(L);
  fix(R);
  const terms = [L && `${L}+`, R && `${R}-`, B && `${B}+`, T && `${T}-`].filter(Boolean).sort();
  const part = { id, typeId, ...rr, cells: [terms.join(' ')] };
  return settle({ dividers, parts: [...c.division.parts, part] }, c.exts).division;
}

const FACE_PARAMS = { roomId: S.id, wallId: S.id, side: SIDE };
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
    'Přidá na líc stěny obdélníkový díl dělení ploch s vlastním typem úpravy a spárořezem (zkratka nad ' +
    'covering.divide): u0–u1 po líci od jeho začátku, v0–v1 nad čistou podlahou (v1 null = ke stropu). ' +
    'typeId nezadaný = typ zóny ve středu plochy. Id dílu (p1, p2…) vrací created; díly a čáry ukáže ' +
    'covering.division, počátek spárořezu dílu covering.setOrigin s region.',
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
    const c = ctxOf(model, p);
    if (p.typeId !== undefined) checkType(model, p.typeId);
    if (!(Math.abs(p.u1 - p.u0) > 0.5)) fail('invalid', 'Plocha musí mít šířku (u0 ≠ u1)');
    const v0 = p.v0 ?? 0;
    const v1 = p.v1 ?? null;
    if (v1 !== null && !(v1 > v0)) fail('invalid', 'Horní hrana plochy musí být nad spodní');
    const mid = (v0 + Math.max(v0 + 1, v1 ?? c.exts[p.run ?? 0]?.vt ?? v0)) / 2;
    const typeId =
      p.typeId !== undefined
        ? p.typeId
        : (zoneBandAt(zoneBands(zonesFor(c.room, p.wallId, p.side), 1e6), mid)?.typeId ?? null);
    const id = nextPartId(c.division);
    const d = withRect(c, p.run ?? 0, { u0: p.u0, u1: p.u1, v0, v1 }, id, typeId, p.bind ?? 'auto');
    return { model: putDivision(model, c, d, [id]), created: [id] };
  },
});

type Patch = { u0?: number; u1?: number; v0?: number; v1?: number | null; typeId?: Id | null; bind?: Bind };

export const coveringUpdateRegion = defineCommand<Face & Patch & { regionId: string }>({
  name: 'covering.updateRegion',
  label: 'Upravit plochu na stěně',
  description:
    'Změní díl dělení ploch na líci stěny jako obdélník (regionId = id dílu): typeId = typ úpravy (štětec), ' +
    'u0 / u1 = svislé hrany (mm od začátku líce), v0 / v1 = výšky (v1 null = strop), bind = navázání svislých ' +
    'hran. Se změnou hran se díl nahradí obdélníkem (tvar L se ztratí); jen typ = covering.setPart.',
  group: GROUP,
  params: S.object(
    {
      ...FACE_PARAMS,
      regionId: { type: 'string', description: 'id dílu (p1, p2…)' },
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
    const c = ctxOf(model, p);
    if (p.typeId !== undefined) checkType(model, p.typeId);
    const part =
      c.division.parts.find((x) => x.id === p.regionId) ??
      fail('not-found', `Plocha ${p.regionId} neexistuje`);
    const typeId = p.typeId !== undefined ? p.typeId : part.typeId;
    const geo =
      p.u0 !== undefined || p.u1 !== undefined || p.v0 !== undefined || p.v1 !== undefined || p.bind;
    if (!geo) {
      if (typeId === part.typeId) fail('invalid', 'Plocha se nemění');
      const parts = c.division.parts.map((x) => (x.id === part.id ? { ...x, typeId } : x));
      return { model: putDivision(model, c, { ...c.division, parts }) };
    }
    const run = part.run ?? 0;
    const ext = c.exts[run];
    const box =
      rectsBox(partRects(c.layout(run), part.id)) ?? fail('not-found', `Plocha ${part.id} na líci neleží`);
    const top = box.v1 >= (ext?.vt ?? Infinity) - EPS ? null : box.v1;
    const r = {
      u0: p.u0 ?? box.u0,
      u1: p.u1 ?? box.u1,
      v0: p.v0 ?? box.v0,
      v1: p.v1 !== undefined ? p.v1 : top,
    };
    if (
      r.u0 === box.u0 &&
      r.u1 === box.u1 &&
      r.v0 === box.v0 &&
      r.v1 === top &&
      typeId === part.typeId &&
      !p.bind
    )
      fail('invalid', 'Plocha se nemění');
    if (r.v1 !== null && !(r.v1 > r.v0)) fail('invalid', 'Horní hrana plochy musí být nad spodní');
    const without = must(unmergePart(c.division, c.exts, part.id)).division;
    const d = withRect({ ...c, division: without }, run, r, part.id, typeId, p.bind ?? 'auto');
    return { model: putDivision(model, c, d) };
  },
});

export const coveringRemoveRegion = defineCommand<Face & { regionId: string }>({
  name: 'covering.removeRegion',
  label: 'Smazat plochu na stěně',
  description:
    'Odebere díl dělení ploch z líce stěny (jako covering.unmergePart) – místo něj zase platí výškové zóny; ' +
    'jeho posun počátku spárořezu se smaže.',
  group: GROUP,
  params: S.object({ ...FACE_PARAMS, regionId: { type: 'string', description: 'id dílu (p1, p2…)' } }, [
    'roomId',
    'wallId',
    'side',
    'regionId',
  ]),
  run(model, p) {
    const c = ctxOf(model, p);
    const r = unmergePart(c.division, c.exts, p.regionId);
    if (typeof r === 'string') fail('not-found', `Plocha ${p.regionId} neexistuje`);
    return { model: putDivision(model, c, r.division, r.removed) };
  },
});
