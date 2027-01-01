// Založení jednoho základu a změna jeho rozměru (návrh základů 3.1, 3.5). Tažení hrany nebo rohu, číslo v poli typu
// a příkaz jdou stejnou cestou (resized.ts), takže mají stejný výsledek.
import { solvedFooting, type FootingSolved } from '../../footing/foundation.ts';
import { DEFAULT_LINE_WIDTH } from '../../footing/library.ts';
import { padMain, partSize } from '../../footing/pads.ts';
import { mainWidth, widthOf } from '../../footing/resolve.ts';
import { padResized, stripResized } from '../../footing/resized.ts';
import type { FootingTop, FootingType } from '../../footing/types.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Model } from '../../model/types.ts';
import { PATH_SCHEMA, S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { refuseBuried } from './buried.ts';
import { placedFooting, type PlaceParams } from './place-new.ts';
import {
  BOTTOM_SCHEMA,
  checkDepth,
  footingOf,
  freeFootingTypeName,
  GROUP,
  notesOf,
  PLACE_SCHEMA,
  placedFootings,
  putFootings,
  putFootingType,
  TOP_SCHEMA,
  TYPE_SCHEMA,
  withFoundationView,
  type NewFootingPlace,
} from './shared.ts';
import { usedBy } from './type-copy.ts';

type CreateParams = PlaceParams & NewFootingPlace & { top?: Partial<FootingTop> };

export const footingCreate = defineCommand<CreateParams>({
  name: 'footing.create',
  label: 'Základ',
  description:
    'Založí jeden základ; zadej právě jedno místo. wallId = pas pod stěnou (i pod příčkou): osa, šířka, rohy a konce ' +
    'se počítají ze stěny a jdou s ní. postId = patka pod sloupkem (trám s rolí post), jde s ním. path + storeyId = ' +
    'samostatný pas po čáře středu (zídka, plot), rohy s dalšími pasy se spojí samy. at + storeyId = samostatná patka. ' +
    'Základ, který by celý ležel v jiném, se nezaloží. Pod celý dům použij foundation.createUnderWalls.',
  group: GROUP,
  examples: [
    { wallId: 'WALL_ID', typeId: 'strip-600-blocks', bottom: -1300 },
    { postId: 'POST_ID', typeId: 'pad-500' },
    {
      storeyId: 'STOREY_ID',
      path: { kind: 'line', start: { x: 0, y: -3000 }, end: { x: 4000, y: -3000 } },
      typeId: 'strip-400',
    },
  ],
  params: S.object(
    {
      wallId: S.id,
      postId: { ...S.id, description: 'sloupek (trám s rolí post)' },
      storeyId: { ...S.id, description: 'podlaží samostatného základu' },
      path: PATH_SCHEMA,
      width: S.number(`šířka zdi nad pasem po čáře (mm; chybí = ${DEFAULT_LINE_WIDTH})`, {
        minimum: 50,
        maximum: 5000,
      }),
      at: S.point,
      angle: S.number('natočení samostatné patky (°)', { minimum: -360, maximum: 360 }),
      typeId: TYPE_SCHEMA,
      top: TOP_SCHEMA,
      bottom: { ...BOTTOM_SCHEMA, description: `${BOTTOM_SCHEMA.description}; u patky chybí = výška typu` },
      ...PLACE_SCHEMA,
      status: S.enumOf(
        STATUSES,
        'stav: stávající / bourání / nový; chybí = podle stěny nebo sloupku, samostatný nový',
      ),
    },
    [],
  ),
  run(model, p, ctx) {
    const { model: typed, footing, relation } = placedFooting(model, p, ctx);
    if (p.postId || p.at) {
      if (p.axis || p.extension !== undefined || p.offset)
        fail('invalid', 'Osa, odsazení a přesah konců jsou jen u pasu');
    }
    const put = putFootings(typed, [footing]);
    const bare = relation ? { ...put, relations: { ...put.relations, [relation.id]: relation } } : put;
    const m = withFoundationView(placedFootings(bare, [footing.id], p), footing.storeyId, ctx.newId);
    checkDepth(m, [footing.id]);
    refuseBuried(model, m, footing.id);
    return { model: m, created: [footing.id], notes: notesOf(m, [footing.id]) };
  },
});

interface ResizeParams {
  footingId: Id;
  width?: number;
  length?: number;
  own?: boolean;
}

/** Typ s novým rozměrem. */
function resizedType(s: FootingSolved, p: ResizeParams): FootingType {
  if (!s.pad)
    return stripResized(s.type, s.hostWidth, p.width ?? widthOf(mainWidth(s.type, s.hostWidth), s.hostWidth));
  const main = padMain(s.type);
  const now = main ? partSize(main) : { width: 0, length: 0 };
  return padResized(s.type, p.width ?? now.width, p.length ?? now.length);
}

/** Rozměr typu; název s číslem se změní s ním, obsazený dostane další volný. */
function withResizedType(m: Model, s: FootingSolved, p: ResizeParams): Model {
  const t = resizedType(s, p);
  if (t.name === s.type.name) return putFootingType(m, t);
  return putFootingType(m, { ...t, name: freeFootingTypeName(m, t.name) });
}

const SIZE = { minimum: 100, maximum: 10000 };

export const footingResize = defineCommand<ResizeParams>({
  name: 'footing.resize',
  label: 'Změnit rozměr základu',
  description:
    'Změní šířku pasu nebo šířku a délku patky, jako tažení hrany v půdorysu základů. Bez own se změní typ, takže ' +
    'rozměr platí pro všechny základy typu; own: true = jen tento kus (ruční úprava). Kus, který už vlastní rozměr ' +
    'má, mění dál jen sebe.',
  group: GROUP,
  examples: [
    { footingId: 'PAD_ID', width: 600, length: 600 },
    { footingId: 'STRIP_ID', width: 700, own: true },
  ],
  params: S.object(
    {
      footingId: S.id,
      width: S.number('šířka nejširší části (mm)', SIZE),
      length: S.number('délka patky (mm)', SIZE),
      own: { type: 'boolean', description: 'jen tento kus, typ zůstane' },
    },
    ['footingId'],
  ),
  run(model, p) {
    const f = footingOf(model, p.footingId);
    const s = solvedFooting(model, f.id) ?? fail('invalid', 'Základ nemá stěnu ani sloupek');
    if (p.width === undefined && p.length === undefined) fail('invalid-params', 'Zadej width nebo length');
    if (!s.pad && p.length !== undefined)
      fail('invalid', 'Délku má jen patka; u pasu změň přesah konců (ends)');
    const own = f.manual?.width !== undefined || f.manual?.length !== undefined;
    if (p.own || own) {
      const size = {
        ...(p.width !== undefined && { width: p.width }),
        ...(p.length !== undefined && { length: p.length }),
      };
      return { model: putFootings(model, [{ ...f, manual: { ...f.manual, ...size } }]) };
    }
    const m = withResizedType(model, s, p);
    const n = usedBy(m, f.typeId).length;
    return {
      model: m,
      ...(n > 1 && { notes: [`Rozměr typu ${s.type.mark} platí pro všechny jeho kusy (${n}).`] }),
    };
  },
});
