// Příkazy stolu na míru (atyp A4, navrh-atyp-nabytek-2 kap. 5 A4 bod 6): cabinet.createTable vloží stůl
// (deska + podnož z profilu knihovny), cabinet.setTable změní desku, výšku, podnož nebo profil celé podnože.
// Stůl je atyp druhu table (Rozhodl Code 9) – dílce jsou dál volně upravitelné (cabinet.setBoard,
// cabinet.setProfilePart); ručně upravený dílec je zamčený a přestavba ho nepřepíše.
import { nextFurnitureMark } from '../../furniture/marks.ts';
import { checkedFurnitureMark } from '../furniture/marks.ts';
import { accessoryOutside } from '../../cabinet/accessories.ts';
import { rebuildTable } from '../../cabinet/table-build.ts';
import {
  isTable,
  TABLE_BASES,
  TABLE_SHAPES,
  tableProblem,
  type TableBase,
  type TableParams,
  type TableShape,
} from '../../cabinet/table.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { storeyOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { pickProfile, TEMPLATE_PARAM } from './profile-pick.ts';
import { cabinetOf, defaultRoles, GROUP, putCabinet, withRoleMaterial } from './shared.ts';

const FIELDS: Record<string, JsonSchema> = {
  width: S.number('šířka desky (mm); kulatý stůl = průměr', { minimum: 300 }),
  depth: S.number('hloubka desky (mm); u kulatého stolu se nepoužije (= průměr)', { minimum: 300 }),
  height: S.number('výška stolu po horní líc desky (mm), obvykle 750', { minimum: 250 }),
  shape: S.enumOf(TABLE_SHAPES, 'tvar desky: rect (obdélník) / round (kruh); výchozí rect'),
  base: S.enumOf(
    TABLE_BASES,
    'podnož: frame = rám z profilu (4 nohy a luby), legs = 4 nohy, pedestal = centrální noha s patkou; výchozí frame',
  ),
  profileId: { ...S.id, description: 'profil nohou a lubů z profile.list' },
  template: TEMPLATE_PARAM,
  topThickness: S.number('tloušťka desky (mm), výchozí 25', { minimum: 12, maximum: 80 }),
  inset: S.number('odsazení nohou od hrany desky (mm), výchozí 50', { minimum: 0, maximum: 400 }),
  foot: S.number('průměr patky centrální nohy (mm), výchozí podle desky', { minimum: 200 }),
};

interface TableIn {
  width?: number;
  depth?: number;
  height?: number;
  shape?: TableShape;
  base?: TableBase;
  profileId?: string;
  template?: string;
  topThickness?: number;
  inset?: number;
  foot?: number;
}

/** Výchozí profil podle podnože: jekl 40 × 40 (rám, nohy), trubka ø 80 (centrální noha). */
const defaultTemplate = (base: TableBase) => (base === 'pedestal' ? 'tube-80x3' : 'rhs-40x40');

/** Parametry stolu ze vstupu a předchozích hodnot; profil ze šablony se založí ve stejném kroku. */
function params(m: Model, p: TableIn, was: TableParams | undefined, ctx: CommandContext) {
  const shape = p.shape ?? was?.shape ?? 'rect';
  const base = p.base ?? was?.base ?? 'frame';
  const keep = !p.profileId && !p.template && was && (p.base === undefined || p.base === was.base);
  const pick = keep
    ? { model: m, id: was.profileId }
    : pickProfile(
        m,
        { ...(p.profileId && { profileId: p.profileId }), template: p.template ?? defaultTemplate(base) },
        ctx,
      );
  const width = p.width ?? was?.width ?? 1600;
  const depth = shape === 'round' ? width : (p.depth ?? was?.depth ?? 800);
  const inset = p.inset ?? was?.inset;
  const foot = p.foot ?? (base === 'pedestal' && p.width === undefined ? was?.foot : undefined);
  const t: TableParams = {
    ...{ shape, base, width, depth, height: p.height ?? was?.height ?? 750, profileId: pick.id },
    ...(inset !== undefined && { inset }),
    ...(foot !== undefined && { foot }),
  };
  return { model: pick.model, table: t };
}

/** Stůl s načtenými materiály rolí, tloušťkou desky a přestavěnými dílci (kontrola rozměrů). */
function built(m: Model, c: Cabinet, t: TableParams, topThickness: number | undefined, ctx: CommandContext) {
  let r = withRoleMaterial(m, c, 'tableTop', ctx.newId);
  r = withRoleMaterial(r.model, r.cabinet, 'base', ctx.newId);
  let cab = r.cabinet;
  if (topThickness !== undefined)
    cab = { ...cab, roles: { ...cab.roles, tableTop: { ...cab.roles.tableTop, thickness: topThickness } } };
  const why = tableProblem(r.model, cab.roles, t);
  if (why) fail('invalid', why);
  const out = rebuildTable(r.model, cab, t);
  const bad = accessoryOutside(out);
  if (bad) fail('invalid', `Doplněk ${bad.id} by vyšel mimo desku stolu – nejdřív ho posuň nebo odeber`);
  return { model: r.model, cabinet: out };
}

interface CreateIn extends TableIn {
  storeyId: Id;
  point: Vec2;
  angle?: number;
  elevation?: number;
  name?: string;
  mark?: string;
  status?: Status;
}

export const cabinetCreateTable = defineCommand<CreateIn>({
  name: 'cabinet.createTable',
  label: 'Stůl',
  description:
    'Nábytek: vloží stůl na míru (atyp druhu stůl): deska šířka × hloubka (kulatá: průměr) ve výšce height ' +
    'a podnož z profilu knihovny – rám z jeklu (4 nohy a luby), 4 nohy, nebo centrální noha s patkou. point = ' +
    'levý přední roh desky, angle natočení šířky (°). Profil celé podnože mění cabinet.setTable, doplňky ' +
    '(průchodka, blok zásuvek, zásuvka pod deskou, kabelový žlab) cabinet.addAccessory; vrací id stolu.',
  group: GROUP,
  examples: [
    {
      storeyId: 'STOREY_ID',
      point: { x: 0, y: 0 },
      width: 1600,
      depth: 800,
      height: 750,
      base: 'frame',
      template: 'rhs-40x40',
    },
    {
      storeyId: 'STOREY_ID',
      point: { x: 0, y: 0 },
      width: 1200,
      height: 750,
      shape: 'round',
      base: 'pedestal',
    },
  ],
  params: S.object(
    {
      storeyId: S.id,
      point: S.point,
      angle: S.number('natočení šířky stolu (°, proti směru hodin), výchozí 0'),
      elevation: S.number('spodek stolu nad podlahou (mm), výchozí 0'),
      name: { type: 'string', description: 'název (výchozí Stůl)' },
      mark: { type: 'string', description: 'označení atypu (A12)' },
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new; výchozí new'),
      ...FIELDS,
    },
    ['storeyId', 'point', 'width', 'height'],
  ),
  run(model0, p, ctx) {
    storeyOf(model0, p.storeyId);
    const r = defaultRoles(model0, ctx.newId);
    const t = params(r.model, p, undefined, ctx);
    const empty: Cabinet = {
      id: ctx.newId(),
      ifcClass: 'IfcFurniture',
      category: 'furniture',
      discipline: 'architecture',
      status: p.status ?? 'new',
      variant: ctx.variant,
      storeyId: p.storeyId,
      position: { x: p.point.x, y: p.point.y },
      angle: p.angle ?? 0,
      elevation: p.elevation ?? 0,
      mark: p.mark?.trim() ? checkedFurnitureMark(t.model, p.mark) : nextFurnitureMark(t.model, 'cabinet'),
      name: p.name ?? 'Stůl',
      roles: r.roles,
      boards: [],
      kind: 'table',
    };
    const b = built(t.model, empty, t.table, p.topThickness, ctx);
    return { model: putCabinet(b.model, b.cabinet), created: [b.cabinet.id] };
  },
});

export const cabinetSetTable = defineCommand<TableIn & { cabinetId: Id }>({
  name: 'cabinet.setTable',
  label: 'Upravit stůl',
  description:
    'Změní stůl (cabinet.createTable): rozměry a tvar desky, výšku, druh podnože nebo profil celé podnože ' +
    '(profileId / template – např. rám z jeklu 40 × 40 na 60 × 30). Podnož se přestaví; ručně upravené ' +
    '(zamčené) nohy a luby zůstanou, jak jsou.',
  group: GROUP,
  examples: [
    { cabinetId: 'CABINET_ID', template: 'rhs-60x30' },
    { cabinetId: 'CABINET_ID', width: 1800 },
  ],
  params: S.object({ cabinetId: S.id, ...FIELDS }, ['cabinetId']),
  run(model0, p, ctx) {
    const c = cabinetOf(model0, p.cabinetId);
    if (!isTable(c)) fail('invalid', `${c.name} není stůl (cabinet.createTable)`);
    const t = params(model0, p, c.table, ctx);
    const b = built(t.model, c, t.table, p.topThickness, ctx);
    return { model: putCabinet(b.model, b.cabinet) };
  },
});
