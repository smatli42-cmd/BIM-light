// Úpravy pasu (návrh 3.4, 3.5): každá úprava je zámek kusu (`manual`), který přežije přepočet; resetManual je zruší.
import { candidateUnderAxis } from '../../footing/attach.ts';
import { withDetached } from '../../footing/detach.ts';
import { solvedFooting } from '../../footing/foundation.ts';
import { foundationRelations, footingUnder } from '../../footing/resolve.ts';
import {
  FOOTING_AXES,
  type Footing,
  type FootingAxis,
  type FootingManual,
  type FootingTop,
} from '../../footing/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import {
  BOTTOM_SCHEMA,
  checkDepth,
  ensureFootingType,
  footingOf,
  footingUnderWall,
  GROUP,
  heightNotes,
  PLACE_SCHEMA,
  placedFootings,
  putFootings,
  TOP_SCHEMA,
  TYPE_SCHEMA,
  withFoundationView,
  type NewFootingPlace,
} from './shared.ts';

const IDS = { type: 'array' as const, minItems: 1, items: S.id, description: 'základy (foundation.list)' };
const notesOf = (m: Model, ids: readonly Id[]) =>
  heightNotes(ids.flatMap((id) => solvedFooting(m, id) ?? []));

interface CreateParams extends NewFootingPlace {
  wallId: Id;
  typeId?: string;
  top?: Partial<FootingTop>;
  bottom?: number;
}

export const footingCreate = defineCommand<CreateParams>({
  name: 'footing.create',
  label: 'Základový pas',
  description:
    'Založí pas pod jednou stěnou (i pod příčkou): osa, šířka, rohy a konce se počítají ze stěny a jdou s ní. ' +
    'Pod celý dům použij foundation.createUnderWalls.',
  group: GROUP,
  examples: [{ wallId: 'WALL_ID', typeId: 'strip-600-blocks', bottom: -1300 }],
  params: S.object(
    { wallId: S.id, typeId: TYPE_SCHEMA, top: TOP_SCHEMA, bottom: BOTTOM_SCHEMA, ...PLACE_SCHEMA },
    ['wallId'],
  ),
  run(model, p, ctx) {
    const wall = wallOf(model, p.wallId);
    if (footingUnder(model, wall.id)) fail('invalid', 'Pod stěnou už základ je');
    const t = ensureFootingType(model, p.typeId, ctx.newId);
    const n = { wall, type: t.type, top: p.top, bottom: p.bottom };
    const { footing, relation } = footingUnderWall(n, ctx.newId, ctx.variant);
    const put = putFootings(t.model, [footing]);
    const bare = { ...put, relations: { ...put.relations, [relation.id]: relation } };
    const m = withFoundationView(placedFootings(bare, [footing.id], p), wall.storeyId, ctx.newId);
    checkDepth(m, [footing.id]);
    return { model: m, created: [footing.id], notes: notesOf(m, [footing.id]) };
  },
});

interface UpdateParams {
  footingIds: Id[];
  axis?: FootingAxis;
  offset?: number;
  width?: number | null;
  top?: Partial<FootingTop>;
  bottom?: number;
  ends?: [number | null, number | null];
  mark?: string;
  followWall?: boolean;
}

/** Ruční hodnoty po úpravě; `null` šířka a oba konce `null` = zase podle typu. */
function manualOf(f: Footing, p: UpdateParams): FootingManual {
  const now = f.manual ?? {};
  const base = now.top ?? f.top;
  const { width: _w, ends: _e, ...rest } = now;
  const width = p.width === undefined ? now.width : (p.width ?? undefined);
  const ends = p.ends ? (p.ends.some((x) => x !== null) ? p.ends : undefined) : now.ends;
  return {
    ...rest,
    ...(width !== undefined && { width }),
    ...(ends && { ends }),
    ...(p.axis && { axis: p.axis }),
    ...(p.offset !== undefined && { offset: p.offset }),
    ...(p.top && { top: { at: p.top.at ?? base.at, offset: p.top.offset ?? (p.top.at ? 0 : base.offset) } }),
    ...(p.bottom !== undefined && { bottom: p.bottom }),
  };
}

const withManual = (f: Footing, manual: FootingManual): Footing => {
  const { manual: _m, ...rest } = f;
  return Object.keys(manual).length ? { ...rest, manual } : rest;
};

/** Jde se stěnou: vypnuté pas osamostatní na místě, zapnuté ho vrátí pod stěnu, na jejíž ose leží. */
function followed(m: Model, id: Id, on: boolean, ctx: CommandContext): Model {
  const f = footingOf(m, id);
  if ((f.place.on === 'host') === on) return m;
  const s = solvedFooting(m, id) ?? fail('not-found', `Základ ${id} nemá stěnu`);
  if (!on) return withDetached(m, s);
  const wall = candidateUnderAxis(m, s) ?? fail('invalid', 'Nad pasem není nosná stěna bez základu');
  const { axis, offset: _o, ends: _e, ...rest } = f.manual ?? {};
  // Osa se drží, jen když se liší od typu (samostatný pas ji má zapsanou vždy).
  const manual = { ...rest, ...(axis && axis !== s.type.axis && { axis }) };
  const rel = ctx.newId();
  const back = putFootings(m, [withManual({ ...f, place: { on: 'host' } }, manual)]);
  return {
    ...back,
    relations: { ...back.relations, [rel]: { id: rel, kind: 'foundation', footingId: id, hostId: wall.id } },
  };
}

/** Pas zpátky pod stěnou na ose typu: bez ručního odsazení a osy, samostatný znovu navázaný. */
export function alignedToWall(m: Model, id: Id, ctx: CommandContext): Model {
  const next = followed(m, id, true, ctx);
  const f = footingOf(next, id);
  const { axis: _a, offset: _o, ...rest } = f.manual ?? {};
  return putFootings(next, [withManual(f, rest)]);
}

export const footingUpdate = defineCommand<UpdateParams>({
  name: 'footing.update',
  label: 'Upravit základ',
  description:
    'Ruční úprava základů (zamčená, přežije změnu stěny; zruší ji footing.resetManual): axis = osa pasu vůči nosné ' +
    'vrstvě stěny (center střed, outer / inner líc v líci s vnější / vnitřní stranou), offset = odsazení osy kladně ' +
    'ven, width = šířka nejširší části (null = podle typu), top = horní líc, bottom = základová spára od podlahy ' +
    'podlaží, ends = přesah začátku a konce v mm (null = podle typu a napojení), mark = vlastní označení, ' +
    'followWall: false = pas se od stěny osamostatní, true = vrátí se pod ni.',
  group: GROUP,
  examples: [
    { footingIds: ['FOOTING_ID'], bottom: -1500 },
    { footingIds: ['FOOTING_ID'], width: 700, axis: 'outer' },
  ],
  params: S.object(
    {
      footingIds: IDS,
      axis: S.enumOf([...FOOTING_AXES], 'osa pasu vůči nosné vrstvě'),
      offset: S.number('odsazení osy (mm, kladně k vnější straně stěny)', { minimum: -5000, maximum: 5000 }),
      width: {
        oneOf: [S.number('šířka (mm)', { minimum: 100, maximum: 10000 }), { type: 'null' as const }],
        description: 'šířka nejširší části pasu; null = podle typu',
      },
      top: TOP_SCHEMA,
      bottom: BOTTOM_SCHEMA,
      ends: {
        type: 'array',
        minItems: 2,
        maxItems: 2,
        items: { oneOf: [S.number('přesah (mm)', { minimum: -5000, maximum: 5000 }), { type: 'null' }] },
        description: 'přesah [začátek, konec]; null = podle typu a napojení',
      },
      mark: { type: 'string', description: 'vlastní označení; prázdné = značka typu' },
      followWall: { type: 'boolean', description: 'jde se stěnou' },
    },
    ['footingIds'],
  ),
  run(model, p, ctx) {
    const follow = p.followWall;
    let m =
      follow === undefined ? model : p.footingIds.reduce((x, id) => followed(x, id, follow, ctx), model);
    m = putFootings(
      m,
      p.footingIds.map((id) => {
        const f = withManual(footingOf(m, id), manualOf(footingOf(m, id), p));
        if (p.mark === undefined) return f;
        const { mark: _k, ...rest } = f;
        return p.mark.trim() ? { ...rest, mark: p.mark.trim() } : rest;
      }),
    );
    checkDepth(m, p.footingIds);
    return { model: m, notes: notesOf(m, p.footingIds) };
  },
});

export const footingSetType = defineCommand<{ footingIds: Id[]; typeId: string }>({
  name: 'footing.setType',
  label: 'Změnit typ základu',
  description: 'Přiřadí základům typ (id typu v projektu, nebo klíč knihovny). Ruční úpravy zůstanou.',
  group: GROUP,
  examples: [{ footingIds: ['FOOTING_ID'], typeId: 'strip-400' }],
  params: S.object({ footingIds: IDS, typeId: TYPE_SCHEMA }, ['footingIds', 'typeId']),
  run(model, p, ctx) {
    const t = ensureFootingType(model, p.typeId, ctx.newId);
    const m = putFootings(
      t.model,
      p.footingIds.map((id) => ({ ...footingOf(model, id), typeId: t.type.id })),
    );
    checkDepth(m, p.footingIds);
    return { model: m, notes: notesOf(m, p.footingIds) };
  },
});

export const footingResetManual = defineCommand<{ footingIds: Id[] }>({
  name: 'footing.resetManual',
  label: 'Zrušit ruční úpravy základu',
  description:
    'Zahodí ruční úpravy základů (osa, odsazení, šířka, výšky, přesahy) a vrátí hodnoty ze založení a typu. ' +
    'Samostatný pas zůstane na své čáře.',
  group: GROUP,
  params: S.object({ footingIds: IDS }, ['footingIds']),
  run(model, p) {
    const list = p.footingIds.map((id): Footing => {
      const f = footingOf(model, id);
      // Samostatný pas: konce a osa jsou součást jeho čáry, ne ruční úprava.
      return withManual(f, f.place.on === 'line' ? { axis: f.manual?.axis ?? 'center', ends: [0, 0] } : {});
    });
    return { model: putFootings(model, list) };
  },
});

export const footingDelete = defineCommand<{ footingIds: Id[] }>({
  name: 'footing.delete',
  label: 'Smazat základ',
  description: 'Smaže základy; stěny zůstanou beze změny.',
  group: GROUP,
  params: S.object({ footingIds: IDS }, ['footingIds']),
  run(model, p) {
    const own = new Set(p.footingIds.map((id) => footingOf(model, id).id));
    const rels = foundationRelations(model).filter((r) => own.has(r.footingId));
    return {
      model: {
        ...model,
        footings: omitIds(model.footings, [...own]),
        relations: omitIds(
          model.relations,
          rels.map((r) => r.id),
        ),
      },
    };
  },
});
