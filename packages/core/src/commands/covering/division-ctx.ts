// Společné části příkazů dělení ploch (návrh `docs/navrh-deleni-ploch.md` 3.6): plocha z parametru
// `surface`, rozměry úseků, výběr cíle (díl, buňka, bod, zóna) a zápis dělení do místnosti.
import { cellAt } from '../../division/cells.ts';
import { divisionAt } from '../../division/data.ts';
import type { Target } from '../../division/divide.ts';
import { faceExtents } from '../../division/extent.ts';
import { flatExtent, isFlatKey } from '../../division/flat.ts';
import { runLayout, type RunLayout } from '../../division/layout.ts';
import { parseFaceKey } from '../../division/room.ts';
import type { RunExtent } from '../../division/segments.ts';
import type { SurfaceDivision } from '../../division/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { Room } from '../../room/types.ts';
import { roomOf } from '../room/room.ts';
import type { JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';
import { checkWall, setCoverings } from './assign.ts';

export const GROUP = 'Povrchy';

export const SURFACE: JsonSchema = {
  type: 'string',
  description:
    'plocha: `wallId:strana` (líc stěny, strana ref / opp), `floor` (podlaha, u = x, v = y v půdorysu) nebo `ceiling` (strop zespodu, v = −y); u podlahy a stropu start / end = levý / pravý okraj obálky, floor / ceiling = spodní / horní',
};

export const TARGET_PARAMS: Record<string, JsonSchema> = {
  run: { type: 'integer', minimum: 0, description: 'úsek líce (výchozí 0, u dílu jeho úsek)' },
  part: { type: 'string', description: 'id dílu (p1, p2… z covering.division)' },
  cell: { type: 'string', description: 'podpis buňky zóny (covering.division › cells.key)' },
  at: {
    type: 'object',
    description: 'bod na ploše (u mm od začátku líce, v mm nad čistou podlahou) – díl nebo buňka pod ním',
    required: ['u', 'v'],
    additionalProperties: false,
    properties: { u: { type: 'number' }, v: { type: 'number' } },
  },
  zone: { type: 'integer', minimum: 0, description: 'index zóny – největší buňka zóny bez dílu' },
};

export interface TargetSpec {
  run?: number;
  part?: string;
  cell?: string;
  at?: { u: number; v: number };
  zone?: number;
}

export interface FaceCtx {
  readonly room: Room;
  readonly key: string;
  /** Stěna líce (u podlahy a stropu chybí). */
  readonly wallId?: Id;
  readonly division: SurfaceDivision;
  readonly exts: readonly RunExtent[];
  layout(run: number): RunLayout;
}

/** Plocha `surface` místnosti s dělením a rozměry úseků. */
export function faceCtx(model: Model, roomId: Id, surface: string): FaceCtx {
  const room = roomOf(model, roomId);
  const f = isFlatKey(surface) ? null : parseFaceKey(surface);
  if (!f && !isFlatKey(surface))
    fail('invalid-params', `Plocha ${surface}: čekám wallId:strana, floor nebo ceiling`);
  if (f) checkWall(model, f.wallId, f.side);
  const flat = isFlatKey(surface) ? flatExtent(model, room, surface) : null;
  const exts = f ? faceExtents(model, room, f.wallId, f.side) : flat ? [flat] : [];
  if (!exts.length)
    fail('not-found', f ? `Stěna ${f.wallId} (${f.side}) místnost neohraničuje` : 'Místnost není uzavřená');
  const division = divisionAt(room, surface);
  const cache = new Map<number, RunLayout>();
  const layout = (run: number) => {
    const ext = exts[run] ?? fail('not-found', `Úsek ${run} líce neexistuje`);
    const l = cache.get(run) ?? runLayout(division, run, ext);
    cache.set(run, l);
    return l;
  };
  return { room, key: surface, ...(f && { wallId: f.wallId }), division, exts, layout };
}

/** Cíl úpravy: díl (všechny jeho buňky), buňka / bod (díl pod ním, jinak jen buňka zóny), zóna. */
export function targetOf(c: FaceCtx, p: TargetSpec): Target {
  const part = p.part !== undefined ? c.division.parts.find((x) => x.id === p.part) : undefined;
  if (p.part !== undefined && !part) fail('not-found', `Díl ${p.part} neexistuje`);
  const run = p.run ?? part?.run ?? 0;
  const l = c.layout(run);
  const whole = (owner: string | null, k: number): Target => ({
    run,
    owner,
    cells: owner ? l.owner.flatMap((o, n) => (o === owner ? [n] : [])) : [k],
  });
  if (part) {
    const t = whole(part.id, -1);
    return t.cells.length ? t : fail('not-found', `Díl ${part.id} na ploše nemá žádnou buňku`);
  }
  let k = -1;
  if (p.cell !== undefined) k = l.grid.cells.findIndex((x) => x.key === p.cell);
  else if (p.at) k = cellAt(l.grid, p.at.u, p.at.v);
  else if (p.zone !== undefined) {
    const free = l.grid.cells
      .map((x, n) => ({ x, n }))
      .filter(({ x, n }) => x.zone === p.zone && l.owner[n] === null)
      .sort((a, b) => b.x.area - a.x.area);
    k = free[0]?.n ?? -1;
  } else fail('invalid-params', 'Zadej díl (part), buňku (cell), bod (at), nebo zónu (zone)');
  if (k < 0) fail('not-found', 'Na ploše tam není žádná buňka');
  return whole(l.owner[k] ?? null, k);
}

/** Zapíše dělení plochy; prázdné dělení se z místnosti smaže. Počátky spárořezu `drop` dílů se smažou. */
export function putDivision(
  model: Model,
  c: FaceCtx,
  d: SurfaceDivision,
  drop: readonly string[] = [],
): Model {
  const mine = (k: string) => drop.some((id) => k === `${c.key}#${id}` || k.startsWith(`${c.key}#${id}/`));
  return setCoverings(model, c.room.id, (cov) => {
    const { [c.key]: _old, ...rest } = cov.divisions ?? {};
    const empty = !d.dividers.length && !d.parts.length;
    const divisions = empty ? rest : { ...rest, [c.key]: d };
    const origins = Object.entries(cov.tileOrigins ?? {});
    const tileOrigins = origins.some(([k]) => mine(k))
      ? Object.fromEntries(origins.filter(([k]) => !mine(k)))
      : null;
    const { divisions: _d, ...base } = cov;
    return {
      ...base,
      ...(Object.keys(divisions).length && { divisions }),
      ...(tileOrigins && { tileOrigins }),
    };
  });
}

/** Výsledek čisté funkce dělení: text = chyba. */
export const must = <T>(r: T | string): T => (typeof r === 'string' ? fail('invalid', r) : r);
