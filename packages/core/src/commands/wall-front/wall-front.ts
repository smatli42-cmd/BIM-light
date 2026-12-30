// Příkazy předstěny (docs/navrh-zarizovaci-predmety.md, Z4): vložení na líc stěny – bez měr vyplní volnou mezeru – a
// změna hloubky, výšky a krajů. Předměty, které na stěně visely, přejdou na předstěnu a osa jim zůstane.
import { faceKey } from '../../covering/types.ts';
import { faceLine, type FaceLine } from '../../fixture/face-line.ts';
import { wallMount } from '../../fixture/place.ts';
import { faceRun } from '../../fixture/run.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { facePose } from '../../item/face-frame.ts';
import type { Item } from '../../item/types.ts';
import { IFC_CLASS } from '../../model/categories.ts';
import type { HeightBinding } from '../../model/height.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { putElements, putRooms } from '../../model/update.ts';
import { coveredHoles, FRONT, FRONT_MIN, gapAt, movedItems, type FrontSize } from '../../wall-front/gap.ts';
import { faceToRoom } from '../../wall-front/face.ts';
import {
  FRONT_FACE,
  hostLine,
  isFlipped,
  isWallFront,
  seat,
  spanOn,
  type FrontSpan,
  type FrontWall,
} from '../../wall-front/place.ts';
import { FRONT_DEPTH, frontType } from '../../wall-front/type.ts';
import { moveElectro } from '../../wall-front/electro.ts';
import { withoutWalls } from '../../wall-front/without.ts';
import { wallHeight } from '../../wall-height/resolve.ts';
import { FLAT_TOP } from '../../wall-height/top-profile.ts';
import type { Wall } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { placedHeight } from '../wall/shared.ts';

const GROUP = 'Stěna';

interface Sizes {
  depth?: number;
  height?: number | null;
  from?: number;
  to?: number;
}

const SIZES = {
  depth: S.number('hloubka i s opláštěním (mm)', { minimum: FRONT_DEPTH.min, maximum: FRONT_DEPTH.max }),
  height: {
    oneOf: [S.number('mm', { exclusiveMinimum: 0 }), { type: 'null' as const }],
    description: 'horní hrana nad podlahou podlaží (mm), null = ke stropu',
  },
  from: S.number('levý kraj od levého rohu úseku stěny při pohledu z místnosti (mm)', { minimum: 0 }),
  to: S.number('pravý kraj od téhož rohu (mm)', { minimum: 0 }),
};

function binding(m: Model, storeyId: Id, height: number | null): HeightBinding {
  if (height === null) return placedHeight(m, storeyId);
  return { baseStoreyId: storeyId, baseOffset: 0, top: { kind: 'height', value: height } };
}

/** Kraje z měr od levého rohu; chybějící kraj zůstane. */
function measured(m: Model, line: FaceLine, was: FrontSpan, p: Sizes): FrontSpan {
  const { left, right } = faceRun(m, line, (was.lo + was.hi) / 2);
  const span = {
    lo: p.from === undefined ? was.lo : left.t + p.from,
    hi: p.to === undefined ? was.hi : left.t + p.to,
  };
  if (span.hi - span.lo < FRONT_MIN) fail('invalid', `Předstěna musí být široká aspoň ${FRONT_MIN} mm`);
  if (span.hi > right.t + 1)
    fail('invalid', `Předstěna přesahuje stěnu, úsek má ${Math.round(right.t - left.t)} mm`);
  return span;
}

/** Předstěna nezakryje dveře, okno ani výklenek, stejně jako při vložení myší; `was` = co zakrývá už teď. */
function keepOpen(m: Model, line: FaceLine, s: FrontSpan, height: number | null, was: readonly Id[] = []) {
  const hole = coveredHoles(m, line, s, height).find((o) => !was.includes(o.id));
  if (!hole) return;
  const { left } = faceRun(m, line, (s.lo + s.hi) / 2);
  const [a, b] = [hole.lo, hole.hi].map((t) => Math.round(t - left.t));
  fail('invalid', `Předstěna by zakryla otvor ve stěně (${a} až ${b} mm od levého rohu); zkrať ji nebo sniž`);
}

/** Uchytí předměty na líc ve stejném místě podél něj. */
function seatItems(m: Model, items: readonly Item[], line: FaceLine): Model {
  if (!items.length) return m;
  const next = items.map((it) => {
    const mount = wallMount(m, it, line, line.tOf(it.point));
    return [it.id, { ...it, mount, ...facePose(m, it, mount) }] as const;
  });
  return { ...m, items: { ...m.items, ...Object.fromEntries(next) } };
}

/** Horní hrana předstěny nad podlahou podlaží (mm). */
const topOf = (m: Model, w: Wall) => wallHeight(m, w).top - (m.storeys[w.storeyId]?.elevation ?? 0);

/** Předměty a elektro z líce stěny na líc předstěny, pokud na ně výškou dosáhne; osa i výška zůstanou. */
function onFront(m: Model, line: FaceLine, front: Wall, span: FrontSpan): Model {
  const own = faceLine(m, front.id, FRONT_FACE);
  if (!own) return m;
  const top = topOf(m, front);
  const items = movedItems(m, line, span).filter((it) => it.elevation < top - 1);
  const put = seatItems(m, items, own);
  return moveElectro(put, line, own, (t, h) => t > span.lo && t < span.hi && h < top);
}

/** Předměty a elektro, které užší nebo nižší předstěna přestala nést, zpátky na stěnu za ní. */
export function offFront(m: Model, w: FrontWall, line: FaceLine, span: FrontSpan, top: number): Model {
  const own = faceLine(m, w.id, FRONT_FACE);
  if (!own) return m;
  const out = (t: number) => t <= span.lo || t >= span.hi;
  const items = movedItems(m, own, { lo: -Infinity, hi: Infinity });
  const put = seatItems(
    m,
    items.filter((it) => out(line.tOf(it.point)) || it.elevation >= top - 1),
    line,
  );
  return moveElectro(put, own, line, (t, h) => out(line.tOf(own.at(t).point)) || h >= top);
}

/** Povrchy zadané jen stěně za předstěnou platí i na předstěně. */
function likeWall(m: Model, line: FaceLine, id: Id): Model {
  const key = faceKey(line.wall.id, line.face);
  const rooms = Object.values(m.rooms).flatMap((r) => {
    const own = r.coverings?.wallOverrides?.[key];
    if (!own || !r.coverings) return [];
    const wallOverrides = { ...r.coverings.wallOverrides, [faceKey(id, FRONT_FACE)]: own };
    return [{ ...r, coverings: { ...r.coverings, wallOverrides } }];
  });
  return rooms.length ? putRooms(m, rooms) : m;
}

interface CreateParams extends Sizes {
  wallId: Id;
  face?: 'ref' | 'opp';
  at?: Vec2;
  status?: Status;
}

function spanFor(m: Model, line: FaceLine, p: CreateParams, size: FrontSize): FrontSpan {
  const t = p.at ? line.tOf(p.at) : (line.ends[0] + line.ends[1]) / 2;
  if (p.from !== undefined && p.to !== undefined) return measured(m, line, { lo: t, hi: t }, p);
  const gap = gapAt(m, line, t, size);
  if (!gap) return fail('invalid', 'Na stěně není pro předstěnu volné místo');
  return measured(m, line, gap, p);
}

export const wallFrontCreate = defineCommand<CreateParams>({
  name: 'wallFront.create',
  label: 'Předstěna',
  description:
    'Postaví k líci stěny wallId předstěnu (stěna pro rozvody a závěsné předměty). Bez from a to vyplní volnou mezeru ' +
    'mezi rohy a sousedy (vana, sprcha, skříň) v místě bodu at, jinak nejblíž středu stěny. depth = hloubka ' +
    `(výchozí ${FRONT.depth}), height = výška (výchozí ${FRONT.height}, null = ke stropu). face = líc stěny; chybí = na ` +
    'straně bodu at nebo jediný líc v místnosti. Umyvadlo, WC a radiátor, které v místě na stěně visí, přejdou na ' +
    'předstěnu a jejich osa zůstane. Předstěna jde se stěnou, předměty se k ní vkládají stejně jako ke stěně ' +
    '(item.place › along.wall = její id) a ve výkresu obkladu tvoří se stěnou jeden pohled.',
  group: GROUP,
  icon: 'wall',
  examples: [{ wallId: 'WALL_ID' }, { wallId: 'WALL_ID', from: 900, to: 2400, height: null }],
  params: S.object(
    {
      wallId: S.id,
      face: S.enumOf(['ref', 'opp'], 'líc stěny'),
      at: S.point,
      ...SIZES,
      status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový'),
    },
    ['wallId'],
  ),
  run(model, p, ctx) {
    const wall = wallOf(model, p.wallId);
    if (isWallFront(wall)) fail('invalid', 'Předstěna nejde postavit k jiné předstěně');
    const line = faceToRoom(model, wall, p.face, p.at);
    if (typeof line === 'string') return fail('invalid-params', line);
    const size = { depth: p.depth ?? FRONT.depth, height: p.height === undefined ? FRONT.height : p.height };
    const span = spanFor(model, line, p, size);
    keepOpen(model, line, span, size.height);
    const { model: m, typeId } = frontType(model, size.depth, ctx.newId);
    const front: Wall = {
      ...{ id: ctx.newId(), ifcClass: IFC_CLASS.wall, category: 'wall', discipline: wall.discipline },
      ...{ status: p.status ?? 'new', variant: wall.variant, storeyId: wall.storeyId, typeId },
      ...seat(line, span),
      height: binding(m, wall.storeyId, size.height),
      topProfile: FLAT_TOP,
    };
    const put = likeWall(putElements(m, [front]), line, front.id);
    return { model: onFront(put, line, front, span), created: [front.id] };
  },
});

export const wallFrontUpdate = defineCommand<Sizes & { wallId: Id }>({
  name: 'wallFront.update',
  label: 'Upravit předstěnu',
  description:
    'Změní předstěnu wallId: depth = hloubka (záda zůstanou na stěně, předměty jdou s lícem), height = výška nebo ' +
    'null = ke stropu, from a to = kraje od levého rohu stěny (mm). Stejný tvar parametrů jako wallFront.create.',
  group: GROUP,
  examples: [{ wallId: 'WALL_ID', depth: 160 }],
  params: S.object({ wallId: S.id, ...SIZES }, ['wallId']),
  run(model, p, ctx) {
    const w = wallOf(model, p.wallId);
    if (!isWallFront(w)) return fail('invalid', 'Stěna není předstěna');
    const line = hostLine(model, w.front, w.storeyId) ?? fail('invalid', 'Stěna za předstěnou zanikla');
    const { model: m, typeId } =
      p.depth === undefined ? { model, typeId: w.typeId } : frontType(model, p.depth, ctx.newId);
    const moved = p.from !== undefined || p.to !== undefined;
    const was = spanOn(line, w.path);
    const span = moved ? measured(withoutWalls(m, [w.id]), line, was, p) : was;
    if (moved || p.height !== undefined) {
      const now = topOf(m, w);
      const had = coveredHoles(m, line, was, now).map((o) => o.id);
      keepOpen(withoutWalls(m, [w.id]), line, span, p.height === undefined ? now : p.height, had);
    }
    // Upravená ručně už není podhledu v podkroví, ten ji dál nemaže ani nemění.
    const { attic, ...front } = w.front;
    const notes = attic ? ['Předstěna je teď vaše: podhled v podkroví ji už nesmaže ani nezmění.'] : [];
    const next: FrontWall = {
      ...{ ...w, front },
      typeId,
      ...(p.height !== undefined && { height: binding(m, w.storeyId, p.height) }),
      ...(moved && { path: seat(line, span, isFlipped(line, w.path)).path }),
    };
    if (!moved && p.height === undefined) return { model: putElements(m, [next]), notes };
    const off = offFront(m, w, line, span, topOf(putElements(m, [next]), next));
    return { model: onFront(putElements(off, [next]), line, next, span), notes };
  },
});
