// Knihovna skříní (připomínka uživatele 2026-12-11 – 2; základ 21): uložit skříň jako typ skříně
// (pojmenovat), vložit typ do projektu (nová skříň s kopií těla – volně v bodě, nebo zády ke stěně) a typ
// smazat. Typy skříní se přenášejí šablonou a „Převzít nastavení“ (část cabinetTypes).
import {
  CABINET_CATEGORIES,
  CABINET_CATEGORY_KEYS,
  DEFAULT_CABINET_CATEGORY,
} from '../../cabinet/catalog.ts';
import { withOwnPlinth } from '../../furniture-assembly/shared-follow.ts';
import { nextFurnitureMark } from '../../furniture/marks.ts';
import { itemsOnCabinet } from '../../cabinet/item-fittings.ts';
import { itemLabel } from '../../item/between-follow.ts';
import { slotOf } from '../../item/mount-types.ts';
import { cabinetBox } from '../../cabinet/frame.ts';
import { againstWall } from '../../cabinet/place.ts';
import type { Cabinet, CabinetBody, CabinetType } from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { storeyOf, wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { resized } from './kit.ts';
import { putNewCabinet } from './put-new.ts';
import { cabinetOf, GROUP } from './shared.ts';
import { cabinetSetTable } from './table.ts';

const typeOf = (m: Model, id: Id): CabinetType =>
  m.cabinetTypes[id] ?? fail('not-found', `Typ skříně ${id} v knihovně skříní není`);

/** Bez vazeb na tento projekt: sestava a její společný sokl, pohledy výkresu, ruční číslo. */
function freeBody<T extends CabinetBody>(c: T): T {
  const { shared: _s, manualMark: _m, ...body } = c;
  return body as T;
}

/** Tělo skříně bez umístění, stavu a vazeb; skříň ze sestavy má zase vlastní sokl. */
function bodyOf(c: Cabinet): CabinetBody {
  const own = freeBody(withOwnPlinth(c));
  const { id: _i, ifcClass: _c, category: _k, discipline: _d, status: _s, variant: _v, ...rest } = own;
  const { storeyId: _st, position: _p, angle: _a, ...body } = rest;
  return body;
}

/** Typ nese jen skříň: co na ní nebo v ní leží, se neuloží, a uživatel to má vědět. */
function leftOut(m: Model, c: Cabinet): string[] {
  const names = Object.values(m.items)
    .filter((it) => slotOf(it)?.cabinetId === c.id || itemsOnCabinet(m, c.id).includes(it))
    .map((it) => m.itemTypes[it.typeId]?.name ?? itemLabel(m, it));
  if (!names.length) return [];
  return [
    `Do knihovny skříní se neuložilo, co je na skříni nebo v ní: ${names.join(', ')}. I s tím ji uloží Moje atypy.`,
  ];
}

export const cabinetTypeSave = defineCommand<{ cabinetId: Id; name: string; category?: string }>({
  name: 'cabinetType.save',
  label: 'Uložit do knihovny skříní',
  description:
    'Uloží skříň cabinetId do knihovny skříní projektu jako typ skříně s názvem name (rozměry, přihrádky, ' +
    'dílce, role a materiály; bez umístění) v kategorii category (nabídka Nábytek). Stejný název přepíše ' +
    'uložený typ. Vložení: cabinetType.place.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      name: { type: 'string', description: 'název typu skříně' },
      category: S.enumOf(
        CABINET_CATEGORY_KEYS,
        `kategorie: ${CABINET_CATEGORIES.map((c) => `${c.key} = ${c.name}`).join(', ')}; výchozí custom`,
      ),
    },
    ['cabinetId', 'name'],
  ),
  run(model, { cabinetId, name, category }, ctx) {
    const c = cabinetOf(model, cabinetId);
    const label = name.trim();
    if (!label) fail('invalid-params', 'name: typ skříně potřebuje název');
    const same = Object.values(model.cabinetTypes).find((t) => t.name === label);
    const t: CabinetType = {
      id: same?.id ?? ctx.newId(),
      name: label,
      category: category ?? same?.category ?? DEFAULT_CABINET_CATEGORY,
      body: bodyOf(c),
    };
    return {
      model: { ...model, cabinetTypes: { ...model.cabinetTypes, [t.id]: t } },
      created: same ? [] : [t.id],
      notes: leftOut(model, c),
    };
  },
});

interface PlaceParams {
  typeId: Id;
  storeyId?: Id;
  point: Vec2;
  angle?: number;
  wallId?: Id;
  status?: Status;
  width?: number;
  depth?: number;
  height?: number;
}

/** Kus z typu s jinými mírami, než má uložené tělo (menu nábytku E4): stůl jako stůl, ostatní jako cabinet.setKit. */
function sized(model: Model, c: Cabinet, p: PlaceParams, ctx: CommandContext): { model: Model; c: Cabinet } {
  const own = { width: p.width, depth: p.depth, height: p.height };
  const size = Object.fromEntries(Object.entries(own).filter(([, v]) => v !== undefined));
  if (!Object.keys(size).length) return { model, c };
  const m = { ...model, cabinets: { ...model.cabinets, [c.id]: c } };
  const out =
    c.kind === 'table'
      ? cabinetSetTable.run(m, { cabinetId: c.id, ...size }, ctx).model
      : resized(m, c.id, size, ctx);
  return { model: out, c: cabinetOf(out, c.id) };
}

export const cabinetTypePlace = defineCommand<PlaceParams>({
  name: 'cabinetType.place',
  label: 'Vložit skříň z knihovny',
  description:
    'Vloží do projektu novou skříň z typu skříně typeId (knihovna skříní, cabinetType.list): volně levým ' +
    'předním rohem v bodě point s natočením angle (storeyId), nebo zády ke stěně wallId (point = střed šířky). ' +
    'width, depth a height přepíšou míry typu jen u nového kusu.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      storeyId: { ...S.id, description: 'podlaží (bez wallId povinné)' },
      point: S.point,
      angle: S.number('natočení šířky skříně (°), výchozí 0'),
      wallId: { ...S.id, description: 'stěna, ke které skříň přiléhá zády' },
      width: S.number('šířka nového kusu (mm), výchozí podle typu', { minimum: 100 }),
      depth: S.number('hloubka nového kusu (mm), výchozí podle typu', { minimum: 50 }),
      height: S.number('výška nového kusu (mm), výchozí podle typu', { minimum: 10 }),
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new; výchozí new'),
    },
    ['typeId', 'point'],
  ),
  run(model, p, ctx) {
    const t = typeOf(model, p.typeId);
    const wall = p.wallId ? wallOf(model, p.wallId) : undefined;
    const storeyId = wall ? wall.storeyId : p.storeyId;
    if (!storeyId) fail('invalid-params', 'storeyId: skříň mimo stěnu potřebuje podlaží');
    storeyOf(model, storeyId);
    const head = {
      id: ctx.newId(),
      ifcClass: 'IfcFurniture',
      category: 'furniture',
      discipline: 'architecture',
    } as const;
    const own: Cabinet = {
      ...head,
      ...freeBody(t.body),
      // Označení atypu je jedinečné pro skříň – vložená skříň dostane nejmenší volné (I1c).
      mark: nextFurnitureMark(model, 'cabinet'),
      status: p.status ?? 'new',
      variant: ctx.variant,
      storeyId,
      position: { x: p.point.x, y: p.point.y },
      angle: p.angle ?? 0,
    };
    const { model: m, c: free } = sized(model, own, p, ctx);
    const box = cabinetBox(free);
    const c = wall ? { ...free, ...againstWall(m, wall, p.point, box.dx, box.dy) } : free;
    return { model: putNewCabinet(m, c), created: [c.id] };
  },
});

export const cabinetTypeDelete = defineCommand<{ typeId: Id }>({
  name: 'cabinetType.delete',
  label: 'Smazat typ skříně',
  description: 'Smaže typ skříně typeId z knihovny skříní; vložené skříně zůstanou (jsou to kopie).',
  group: GROUP,
  params: S.object({ typeId: S.id }, ['typeId']),
  run(model, { typeId }) {
    typeOf(model, typeId);
    const { [typeId]: _, ...rest } = model.cabinetTypes;
    return { model: { ...model, cabinetTypes: rest } };
  },
});
