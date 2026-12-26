// Příkazy stolu na míru (atyp A4, navrh-atyp-nabytek-2 kap. 5 A4 bod 6): cabinet.createTable vloží stůl
// (deska + podnož z profilu knihovny), cabinet.setTable změní desku, výšku, podnož nebo profil celé podnože.
// Stůl je atyp druhu table (Rozhodl Code 9) – dílce jsou dál volně upravitelné (cabinet.setBoard,
// cabinet.setProfilePart); ručně upravený dílec je zamčený a přestavba ho nepřepíše.
import { withNewMark } from '../furniture/marks.ts';
import { isRectContour, storedOutline } from '../../cabinet/board-outline.ts';
import { rebuildTable, tableOutline } from '../../cabinet/table-build.ts';
import {
  DEFAULT_RADIUS,
  ovalContour,
  refitOutline,
  roundedContour,
  TOP_SHAPES,
  type TopShape,
} from '../../cabinet/table-outline.ts';
import type { Contour } from '../../profile/types.ts';
import { CONTOUR, contourIn, type ContourIn } from '../profile/shared.ts';
import { checkContour } from './outline.ts';
import {
  isTable,
  TABLE_BASES,
  TABLE_TOP,
  type TableBase,
  type TableParams,
  type TableShape,
} from '../../cabinet/table.ts';
import { tableProblem } from '../../cabinet/table-shapes.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { storeyOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { typeTemplate } from '../../item/template-for.ts';
import { heightNote } from './part-refit.ts';
import { partSchema, partTypeFor, type PartParam } from './part-type.ts';
import { pickProfile, TEMPLATE_PARAM } from './profile-pick.ts';
import { putNewCabinet } from './put-new.ts';
import { cabinetOf, defaultRoles, GROUP, putCabinet, withRoleMaterial } from './shared.ts';

const FIELDS: Record<string, JsonSchema> = {
  width: S.number('šířka desky (mm); kulatý stůl = průměr', { minimum: 300 }),
  depth: S.number('hloubka desky (mm); u kulatého stolu se nepoužije (= průměr)', { minimum: 300 }),
  height: S.number('výška stolu po horní líc desky (mm), obvykle 750', { minimum: 250 }),
  shape: S.enumOf(
    TOP_SHAPES,
    'tvar desky: rect (obdélník) / round (kruh) / rounded (zaoblené rohy, radius) / oval / contour (vlastní obrys); ' +
      'výchozí rect. Tvar zůstane i při změně šířky, hloubky a tloušťky',
  ),
  radius: S.number('poloměr zaoblení rohů (mm), výchozí 80; sám o sobě znamená shape rounded', {
    minimum: 1,
    maximum: 2000,
  }),
  contour: {
    ...CONTOUR,
    description:
      'vlastní obrys desky (mm od levého předního rohu); obal dá šířku a hloubku, když nejsou zadané',
  },
  base: S.enumOf(
    TABLE_BASES,
    'podnož: frame = rám z profilu (4 nohy a luby), legs = 4 nohy, pedestal = centrální noha s patkou, custom = vlastní (basePart); výchozí frame',
  ),
  basePart: partSchema(
    'vlastní podnož ze šablony s uložením tableBase: { typeId } nebo { template, params }; převezme šířku, hloubku a výšku stolu, pevná výška podnože srovná výšku stolu',
  ),
  baseCount: {
    type: 'integer',
    enum: [1, 2],
    description: 'počet vlastních podnoží: 1 uprostřed, 2 na koncích; výchozí podle šablony',
  },
  profileId: { ...S.id, description: 'profil nohou a lubů z profile.list' },
  template: TEMPLATE_PARAM,
  topThickness: S.number('tloušťka desky (mm), výchozí 25', { minimum: 12, maximum: 80 }),
  inset: S.number('odsazení nohou od konců desky (mm), výchozí 50; bez insetSide platí i od boků', {
    minimum: 0,
    maximum: 1500,
  }),
  insetSide: S.number('odsazení nohou od boků desky (mm), výchozí jako inset; kulatý stůl ho nemá', {
    minimum: 0,
    maximum: 1000,
  }),
  foot: S.number('průměr patky centrální nohy (mm), výchozí podle desky', { minimum: 200 }),
};

interface TableIn {
  width?: number;
  depth?: number;
  height?: number;
  shape?: TopShape;
  radius?: number;
  contour?: ContourIn;
  base?: TableBase;
  basePart?: PartParam;
  baseCount?: 1 | 2;
  profileId?: string;
  template?: string;
  topThickness?: number;
  inset?: number;
  insetSide?: number;
  foot?: number;
}

/** Výchozí profil podle podnože: jekl 40 × 40 (rám, nohy), trubka ø 80 (centrální noha). */
const defaultTemplate = (base: TableBase) => (base === 'pedestal' ? 'tube-80x3' : 'rhs-40x40');

/** Zadaný tvar desky; poloměr nebo obrys samotný tvar určí, undefined = beze změny. */
function shapeOf(p: TableIn): TopShape | undefined {
  const shape = p.shape ?? (p.contour ? 'contour' : p.radius !== undefined ? 'rounded' : undefined);
  if (p.contour && shape !== 'contour') fail('invalid-params', 'contour patří jen k shape contour');
  if (p.radius !== undefined && shape !== 'rounded')
    fail('invalid-params', 'radius patří jen k shape rounded');
  if (shape === 'contour' && !p.contour)
    fail('invalid-params', 'shape contour potřebuje contour (obrys desky)');
  return shape;
}

/** Vlastní obrys s kontrolou a obalem v počátku. */
const ownContour = (p: TableIn) => {
  if (!p.contour) return null;
  const raw = contourIn(p.contour);
  checkContour(raw);
  return storedOutline(raw);
};

/** Obrys desky na rozměru stolu: undefined = dosavadní, null = obdélník. */
function wantedOutline(p: TableIn, t: TableParams): Contour | null | undefined {
  const shape = shapeOf(p);
  if (!shape || shape === 'round') return undefined;
  if (shape === 'rect') return null;
  if (shape === 'oval') return ovalContour(t.width, t.depth);
  if (shape === 'rounded') return roundedContour(t.width, t.depth, p.radius ?? DEFAULT_RADIUS);
  const own = ownContour(p);
  if (!own || isRectContour(own.contour)) return null;
  const [length, width] = [own.box.x1 - own.box.x0, own.box.y1 - own.box.y0];
  return refitOutline({ outline: own.contour, length, width }, t.width, t.depth);
}

/** Druh podnože: zadaný; vlastní díl = custom, profil u vlastní podnože = zpět na rám. */
function baseOf(p: TableIn, was: TableParams | undefined): TableBase {
  if (p.basePart) {
    if (p.base && p.base !== 'custom') fail('invalid-params', 'basePart patří jen k podnoži base = custom');
    return 'custom';
  }
  if (p.base) return p.base;
  const profile = p.profileId || p.template;
  return was?.base === 'custom' && profile ? 'frame' : (was?.base ?? 'frame');
}

/** Vlastní podnož: typ ze vstupu nebo dosavadní; nová šablona určí i počet (dvě jen když se vejdou). */
function customParams(
  m: Model,
  p: TableIn,
  t: TableParams,
  was: TableParams | undefined,
  ctx: CommandContext,
) {
  const got = p.basePart
    ? partTypeFor(m, ctx, 'tableBase', p.basePart, 'basePart')
    : { model: m, typeId: was?.baseTypeId };
  if (!got.typeId) return fail('invalid-params', 'base custom potřebuje basePart (typ nebo šablonu podnože)');
  const type = got.model.itemTypes[got.typeId];
  const same = !p.basePart || was?.baseTypeId === got.typeId;
  const advised = type && typeTemplate(got.model, type).part?.takes.count;
  const count = p.baseCount ?? (same ? was?.baseCount : advised);
  const one: TableParams = { ...t, baseTypeId: got.typeId };
  const two: TableParams = { ...one, baseCount: 2 };
  // Kulatá deska má podnož jednu: přepnutí tvaru počet samo sníží.
  const soft = p.baseCount === undefined && (!same || t.shape === 'round');
  return { model: got.model, table: count === 2 ? two : one, soft };
}

const LEG_BASES: readonly (TableBase | undefined)[] = ['frame', 'legs'];

/** Úpravy nohou a lubů, které změna stolu nechá; profil celé podnože platí i pro luby, jiná podnož je zahodí. */
function keptBars(p: TableIn, was: TableParams | undefined, base: TableBase, shape: TableShape) {
  const side = shape === 'round' ? undefined : (p.insetSide ?? was?.insetSide);
  const out = side === undefined ? {} : { insetSide: side };
  if (!was || !LEG_BASES.includes(base) || !LEG_BASES.includes(was.base)) return out;
  const { legRoll, railRoll, railProfileId, legTilt, legTip } = was;
  // Nový profil celé podnože vrátí nohy z AI na profil.
  const profile = !!p.profileId || !!p.template;
  const bars = was.bars
    ?.filter((b) => base === was.base || b.key.startsWith('leg:'))
    .map(({ typeId, ...b }) => (typeId === undefined || profile ? b : { ...b, typeId }));
  return {
    ...out,
    ...(legRoll !== undefined && { legRoll }),
    ...(railRoll !== undefined && { railRoll }),
    ...(legTilt !== undefined && { legTilt }),
    ...(legTip !== undefined && { legTip }),
    ...(was.legTypeId && !profile && { legTypeId: was.legTypeId }),
    ...(railProfileId && !profile && { railProfileId }),
    ...(bars?.length && { bars }),
  };
}

/** Parametry stolu ze vstupu a předchozích hodnot; profil ze šablony se založí ve stejném kroku. */
function params(m: Model, p: TableIn, was: TableParams | undefined, ctx: CommandContext) {
  const asked = shapeOf(p);
  const shape: TableShape = asked ? (asked === 'round' ? 'round' : 'rect') : (was?.shape ?? 'rect');
  const box = ownContour(p)?.box;
  const base = baseOf(p, was);
  if (base === 'custom' && (p.profileId || p.template))
    fail('invalid-params', 'vlastní podnož nemá profil – vynech profileId a template');
  if (base !== 'custom' && p.baseCount) fail('invalid-params', 'baseCount platí jen pro vlastní podnož');
  const keep = !p.profileId && !p.template && was?.profileId && base === was.base;
  const pick =
    base === 'custom'
      ? { model: m, id: undefined }
      : keep
        ? { model: m, id: was.profileId }
        : pickProfile(
            m,
            { ...(p.profileId && { profileId: p.profileId }), template: p.template ?? defaultTemplate(base) },
            ctx,
          );
  const width = p.width ?? (box ? Math.round(box.x1 - box.x0) : (was?.width ?? 1600));
  const depth =
    shape === 'round' ? width : (p.depth ?? (box ? Math.round(box.y1 - box.y0) : (was?.depth ?? 800)));
  const inset = p.inset ?? was?.inset;
  const foot = p.foot ?? (base === 'pedestal' && p.width === undefined ? was?.foot : undefined);
  const t: TableParams = {
    ...{ shape, base, width, depth, height: p.height ?? was?.height ?? 750 },
    ...(pick.id && { profileId: pick.id }),
    ...(inset !== undefined && { inset }),
    ...(foot !== undefined && { foot }),
    ...keptBars(p, was, base, shape),
  };
  return base === 'custom'
    ? customParams(pick.model, p, t, was, ctx)
    : { model: pick.model, table: t, soft: false };
}

const unlockedTop = (c: Cabinet): Cabinet => ({
  ...c,
  boards: c.boards.map((b) => {
    if (b.gen !== TABLE_TOP || !b.locked) return b;
    const { locked: _l, hold: _h, ...free } = b;
    return free;
  }),
});

/** Stůl s načtenými materiály rolí, tloušťkou desky a přestavěnými dílci (kontrola rozměrů). */
function built(
  m: Model,
  c: Cabinet,
  want: { table: TableParams; soft: boolean },
  p: TableIn,
  ctx: CommandContext,
) {
  const { topThickness } = p;
  let r = withRoleMaterial(m, c, 'tableTop', ctx.newId);
  r = withRoleMaterial(r.model, r.cabinet, 'base', ctx.newId);
  // Nově zadaný tvar platí i pro desku zamčenou ruční úpravou.
  let cab = shapeOf(p) ? unlockedTop(r.cabinet) : r.cabinet;
  if (topThickness !== undefined)
    cab = { ...cab, roles: { ...cab.roles, tableTop: { ...cab.roles.tableTop, thickness: topThickness } } };
  let t = want.table;
  const outline = wantedOutline(p, t);
  const shaped = (x: TableParams) => ({ ...x, outline: tableOutline(cab, x, outline) });
  // Dvě podnože doporučené šablonou, které se nevejdou, nahradí jedna (zadaný počet je naopak chyba).
  if (want.soft && t.baseCount && tableProblem(r.model, cab.roles, shaped(t))) {
    const { baseCount: _n, ...one } = t;
    t = one;
  }
  const why = tableProblem(r.model, cab.roles, shaped(t));
  if (why) fail('invalid', why);
  const cabinet = rebuildTable(r.model, cab, t, outline);
  const note = heightNote(cab.name, t.height, cabinet.table?.height ?? t.height);
  return { model: r.model, cabinet, notes: note ? { notes: [note] } : {} };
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
    'Nábytek: vloží stůl na míru (atyp druhu stůl): deska šířka × hloubka (kulatá: průměr; zaoblené rohy shape rounded, ovál oval, vlastní obrys contour) ve výšce height ' +
    'a podnož z profilu knihovny – rám z jeklu (4 nohy a luby), 4 nohy, nebo centrální noha s patkou. point = ' +
    'levý přední roh desky, angle natočení šířky (°). Profil celé podnože mění cabinet.setTable, doplňky ' +
    '(průchodka grommet, blok zásuvek powerBlock, zásuvka pod deskou deskDrawer, kabelový žlab cableTray) ' +
    'jsou předměty: item.place s template a mount { kind: "face", host: { board: [id stolu, id desky] }, u, v } ' +
    '(id desky v dotazu cabinet.table); vrací id stolu.',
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
    ['storeyId', 'point', 'height'],
  ),
  run(model0, p, ctx) {
    storeyOf(model0, p.storeyId);
    if (p.width === undefined && !p.contour) fail('invalid-params', 'width: zadej šířku desky, nebo contour');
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
      mark: '',
      name: p.name ?? 'Stůl',
      roles: r.roles,
      boards: [],
      kind: 'table',
    };
    const b = built(t.model, empty, t, p, ctx);
    const cabinet = withNewMark(b.model, b.cabinet, p.mark);
    return { model: putNewCabinet(b.model, cabinet), created: [cabinet.id], ...b.notes };
  },
});

export const cabinetSetTable = defineCommand<TableIn & { cabinetId: Id }>({
  name: 'cabinet.setTable',
  label: 'Upravit stůl',
  description:
    'Změní stůl (cabinet.createTable): rozměry a tvar desky, výšku, druh podnože nebo profil celé podnože ' +
    '(profileId / template – např. rám z jeklu 40 × 40 na 60 × 30). Podnož se přestaví; ručně upravené ' +
    '(zamčené) nohy a luby zůstanou, jak jsou. basePart = vlastní podnož z 3D předmětu (cabinet.partTemplates), ' +
    'baseCount 2 = dvě stejné na koncích dlouhého stolu; zpět na profil přepne base nebo profil.',
  group: GROUP,
  examples: [
    { cabinetId: 'CABINET_ID', template: 'rhs-60x30' },
    { cabinetId: 'CABINET_ID', width: 1800 },
    { cabinetId: 'CABINET_ID', shape: 'rounded', radius: 100 },
    { cabinetId: 'CABINET_ID', basePart: { template: 'TEMPLATE_ID' }, baseCount: 2 },
  ],
  params: S.object({ cabinetId: S.id, ...FIELDS }, ['cabinetId']),
  run(model0, p, ctx) {
    const c = cabinetOf(model0, p.cabinetId);
    if (!isTable(c)) fail('invalid', `${c.name} není stůl (cabinet.createTable)`);
    const t = params(model0, p, c.table, ctx);
    const b = built(t.model, c, t, p, ctx);
    return { model: putCabinet(b.model, b.cabinet), ...b.notes };
  },
});
