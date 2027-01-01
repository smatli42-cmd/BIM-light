// Úpravy základu (návrh 3.4, 3.5): každá úprava je zámek kusu (`manual`), který přežije přepočet; resetManual je zruší.
import { candidateUnderAxis, postOver } from '../../footing/attach.ts';
import { withDetached } from '../../footing/detach.ts';
import { solvedFooting, type FootingSolved } from '../../footing/foundation.ts';
import { foundationRelations } from '../../footing/resolve.ts';
import {
  FOOTING_AXES,
  type Footing,
  type FootingAxis,
  type FootingManual,
  type FootingTop,
} from '../../footing/types.ts';
import { pathLength, type Path } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { PATH_SCHEMA, S } from '../schema.ts';
import { checkArc } from './place-new.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import {
  BOTTOM_SCHEMA,
  checkDepth,
  ensureFootingType,
  footingOf,
  footingTypeOf,
  GROUP,
  IDS_SCHEMA as IDS,
  notesOf,
  putFootings,
  TOP_SCHEMA,
  TYPE_SCHEMA,
} from './shared.ts';

interface UpdateParams {
  footingIds: Id[];
  axis?: FootingAxis;
  offset?: number;
  offsetY?: number;
  angle?: number;
  width?: number | null;
  length?: number | null;
  top?: Partial<FootingTop>;
  bottom?: number;
  ends?: [number | null, number | null];
  stepOverlap?: number | null;
  mark?: string;
  followWall?: boolean;
  path?: Path;
  status?: Status;
}

/** Rozměr po úpravě: null = zase podle typu, chybí = beze změny. */
const sizeOr = (next: number | null | undefined, now: number | undefined) =>
  next === undefined ? now : (next ?? undefined);

/** Ruční hodnoty po úpravě; `null` rozměr a oba konce `null` = zase podle typu. */
function manualOf(f: Footing, p: UpdateParams): FootingManual {
  const now = f.manual ?? {};
  const base = now.top ?? f.top;
  const { width: _w, length: _l, ends: _e, stepOverlap: _s, ...rest } = now;
  const [width, length] = [sizeOr(p.width, now.width), sizeOr(p.length, now.length)];
  const stepOverlap = sizeOr(p.stepOverlap, now.stepOverlap);
  const ends = p.ends ? (p.ends.some((x) => x !== null) ? p.ends : undefined) : now.ends;
  return {
    ...rest,
    ...(width !== undefined && { width }),
    ...(length !== undefined && { length }),
    ...(ends && { ends }),
    ...(stepOverlap !== undefined && { stepOverlap }),
    ...(p.axis && { axis: p.axis }),
    ...(p.offset !== undefined && { offset: p.offset }),
    ...(p.offsetY !== undefined && { offsetY: p.offsetY }),
    ...(p.angle !== undefined && f.place.on !== 'point' && { angle: p.angle }),
    ...(p.top && { top: { at: p.top.at ?? base.at, offset: p.top.offset ?? (p.top.at ? 0 : base.offset) } }),
    ...(p.bottom !== undefined && { bottom: p.bottom }),
  };
}

const withManual = (f: Footing, manual: FootingManual): Footing => {
  const { manual: _m, ...rest } = f;
  return Object.keys(manual).length ? { ...rest, manual } : rest;
};

/** Co k tvaru nepatří, se odmítne slovy – jinak by se hodnota zapsala a nic neudělala. */
function checkFits(m: Model, f: Footing, p: UpdateParams): void {
  const pad = m.footingTypes[f.typeId]?.shape === 'pad';
  if (pad && (p.axis || p.ends || p.stepOverlap !== undefined))
    fail('invalid', 'Patka osu, přesahy konců ani překrytí v odskoku nemá – jsou jen u pasu');
  if (!pad && [p.offsetY, p.angle, p.length].some((x) => x !== undefined))
    fail('invalid', 'Odsazení Y, natočení a délka jsou jen u patky');
  if (f.place.on === 'point' && (p.offset || p.offsetY))
    fail('invalid', 'Samostatná patka odsazení nemá – posuň ji (selection.move)');
  if (p.path && (f.place.on !== 'line' || p.footingIds.length !== 1))
    fail('invalid', 'Čáru má jen jeden samostatný pas; pas pod stěnou jde s ní');
  if (p.path && pathLength(p.path) < 100) fail('invalid', 'Čára pasu musí mít aspoň 100 mm');
}

/** Hostitel, pod kterého se samostatný základ vrátí. */
function hostFor(m: Model, s: FootingSolved): Id {
  if (s.pad) return (postOver(m, s) ?? fail('invalid', 'Nad patkou není sloupek bez základu')).id;
  return (candidateUnderAxis(m, s) ?? fail('invalid', 'Nad pasem není nosná stěna bez základu')).id;
}

/** Jde se stěnou / sloupkem: vypnuté základ osamostatní na místě, zapnuté ho vrátí pod hostitele nad ním. */
function followed(m: Model, id: Id, on: boolean, ctx: CommandContext): Model {
  const f = footingOf(m, id);
  if ((f.place.on === 'host') === on) return m;
  const s = solvedFooting(m, id) ?? fail('not-found', `Základ ${id} nemá stěnu ani sloupek`);
  if (!on) return withDetached(m, s);
  const hostId = hostFor(m, s);
  const { axis, offset: _o, ends: _e, ...rest } = f.manual ?? {};
  // Osa se drží, jen když se liší od typu (samostatný pas ji má zapsanou vždy).
  const manual = { ...rest, ...(axis && axis !== s.type.axis && { axis }) };
  const rel = ctx.newId();
  const back = putFootings(m, [withManual({ ...f, place: { on: 'host' } }, manual)]);
  return {
    ...back,
    relations: { ...back.relations, [rel]: { id: rel, kind: 'foundation', footingId: id, hostId } },
  };
}

/** Základ zpátky pod hostitelem na ose typu: bez ručního odsazení, osy a natočení, samostatný znovu navázaný. */
export function alignedToWall(m: Model, id: Id, ctx: CommandContext): Model {
  const next = followed(m, id, true, ctx);
  const f = footingOf(next, id);
  const { axis: _a, offset: _o, offsetY: _y, angle: _g, ...rest } = f.manual ?? {};
  return putFootings(next, [withManual(f, rest)]);
}

/** Samostatný základ nese natočení a čáru ve svém místě. */
function placed(f: Footing, { angle, path }: UpdateParams): Footing {
  if (angle !== undefined && f.place.on === 'point') return { ...f, place: { ...f.place, angle } };
  if (path) checkArc(path);
  return path && f.place.on === 'line' ? { ...f, place: { ...f.place, path } } : f;
}

const SHIFT = { minimum: -5000, maximum: 5000 };

export const footingUpdate = defineCommand<UpdateParams>({
  name: 'footing.update',
  label: 'Upravit základ',
  description:
    'Ruční úprava základů (zamčená, přežije změnu stěny a sloupku; zruší ji footing.resetManual): axis = osa pasu vůči nosné ' +
    'vrstvě stěny (center střed, outer / inner líc v líci s vnější / vnitřní stranou), offset = odsazení osy kladně ' +
    'ven, width = šířka nejširší části (null = podle typu). Patka: offset a offsetY = odsazení X, Y od osy sloupku ve ' +
    'směru jeho průřezu, angle = natočení, width a length = vlastní rozměr kusu. top = horní líc, bottom = základová spára od podlahy ' +
    'podlaží, ends = přesah začátku a konce v mm (null = podle typu a napojení), stepOverlap = překrytí betonu v odskocích (null = podle typu), mark = vlastní označení, ' +
    'path = nová čára jednoho samostatného pasu, followWall: false = základ se od stěny nebo sloupku osamostatní, true = vrátí se pod něj.',
  group: GROUP,
  examples: [
    { footingIds: ['FOOTING_ID'], bottom: -1500 },
    { footingIds: ['FOOTING_ID'], width: 700, axis: 'outer' },
    { footingIds: ['PAD_ID'], offset: 50, angle: 45 },
  ],
  params: S.object(
    {
      footingIds: IDS,
      axis: S.enumOf([...FOOTING_AXES], 'osa pasu vůči nosné vrstvě'),
      offset: S.number(
        'odsazení osy (mm, kladně k vnější straně stěny); u patky odsazení X od sloupku',
        SHIFT,
      ),
      offsetY: S.number('patka: odsazení Y od sloupku (mm)', SHIFT),
      angle: S.number('patka: natočení vůči sloupku, u samostatné od osy x (°)', {
        minimum: -360,
        maximum: 360,
      }),
      width: {
        oneOf: [S.number('šířka (mm)', { minimum: 100, maximum: 10000 }), { type: 'null' as const }],
        description: 'šířka nejširší části; null = podle typu',
      },
      length: {
        oneOf: [S.number('délka (mm)', { minimum: 100, maximum: 10000 }), { type: 'null' as const }],
        description: 'patka: délka hlavní části; null = podle typu',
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
      stepOverlap: {
        oneOf: [S.number('překrytí (mm)', { minimum: 0, maximum: 5000 }), { type: 'null' as const }],
        description: 'překrytí betonu v odskocích pasu; null = podle typu',
      },
      mark: { type: 'string', description: 'vlastní označení; prázdné = značka typu' },
      path: PATH_SCHEMA,
      status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový'),
      followWall: { type: 'boolean', description: 'jde se stěnou / se sloupkem' },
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
        const old = footingOf(m, id);
        checkFits(m, old, p);
        const shaped = placed(withManual(old, manualOf(old, p)), p);
        const f = p.status ? { ...shaped, status: p.status } : shaped;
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
  description:
    'Přiřadí základům typ stejného tvaru (id typu v projektu, nebo klíč knihovny). Ruční úpravy zůstanou.',
  group: GROUP,
  examples: [{ footingIds: ['FOOTING_ID'], typeId: 'strip-400' }],
  params: S.object({ footingIds: IDS, typeId: TYPE_SCHEMA }, ['footingIds', 'typeId']),
  run(model, p, ctx) {
    const t = ensureFootingType(model, p.typeId, ctx.newId);
    if (p.footingIds.some((id) => footingTypeOf(model, footingOf(model, id).typeId).shape !== t.type.shape))
      fail('invalid', 'Pas může dostat jen typ pasu a patka jen typ patky');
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
    'Zahodí ruční úpravy základů (osa, odsazení, natočení, rozměry, výšky, přesahy) a vrátí hodnoty ze založení ' +
    'a typu. Samostatný základ zůstane na svém místě.',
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
  description: 'Smaže základy; stěny a sloupky zůstanou beze změny.',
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
