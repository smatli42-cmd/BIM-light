// Nohy a luby stolu (etapa 4 nohy, připomínka uživatele 2026-12-26): cabinet.setTableLeg upraví jednu nohu nebo všechny
// (odsazení, poloha, profil, otočení, materiál, vrátit automatickou), cabinet.addTableLeg přidá nohu nebo lub. Úprava je
// uložená v parametrech stolu a váže se ke kraji nebo ose desky, proto ji změna rozměrů nezruší. Maže
// cabinet.deleteProfilePart.
import {
  autoBar,
  barKeyOf,
  dropBar,
  editBar,
  hasLegs,
  isAddedBar,
  type BarEdit,
} from '../../cabinet/table-bar-edit.ts';
import { planBar } from '../../cabinet/table-bar-add.ts';
import { barKind } from '../../cabinet/table-bars.ts';
import { rebuildTable, tableOutline } from '../../cabinet/table-build.ts';
import { tableProblem } from '../../cabinet/table-shapes.ts';
import { TABLE_GEN, type TableParams } from '../../cabinet/table.ts';
import type { CabinetProfilePart } from '../../cabinet/profile-part.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { legTypeOf, MAX_TILT } from '../../cabinet/table-leg-shape.ts';
import { partSchema, partTypeFor, type PartParam } from './part-type.ts';
import { pickProfile, TEMPLATE_PARAM } from './profile-pick.ts';
import { partIn } from './profile-path.ts';
import { cabinetOf, checkMaterial, GROUP, putCabinet } from './shared.ts';

/** Přestavěný stůl s novými parametry; nohy, které se nevejdou, vrátí chybu. */
function rebuilt(m: Model, c: Cabinet, t: TableParams): Cabinet {
  const why = tableProblem(m, c.roles, { ...t, outline: tableOutline(c, t) });
  if (why) fail('invalid', why);
  return rebuildTable(m, c, t);
}

type Mine = (p: CabinetProfilePart) => boolean;
const withParts = (c: Cabinet, mine: Mine, change: (p: CabinetProfilePart) => CabinetProfilePart): Cabinet =>
  c.profileParts ? { ...c, profileParts: c.profileParts.map((p) => (mine(p) ? change(p) : p)) } : c;

const unlocked = ({ locked: _l, ...p }: CabinetProfilePart): CabinetProfilePart => p;
const withMaterial = (id: Id | null | undefined) => (p: CabinetProfilePart) => {
  const { materialId: _m, ...rest } = p;
  return id ? { ...rest, materialId: id } : rest;
};

/** Materiál, který mají všechny ostatní nohy (luby); různý = podle role podnože. */
function commonMaterial(c: Cabinet, kind: string, not?: string): Id | null {
  const ids = (c.profileParts ?? [])
    .filter((p) => p.id !== not && barKeyOf(p.gen)?.startsWith(`${kind}:`))
    .map((p) => p.materialId ?? null);
  return ids.length && ids.every((x) => x === ids[0]) ? (ids[0] as Id | null) : null;
}

interface SetIn extends Omit<BarEdit, 'profileId' | 'typeId'> {
  cabinetId: Id;
  partId: string;
  all?: boolean;
  profileId?: Id;
  template?: string;
  materialId?: Id | null;
  auto?: boolean;
  /** Tvar nohy z AI; null = zpět na profil. */
  part?: PartParam | null;
}

const SHAPE = ['tilt', 'tip', 'part'] as const;

/** Sklon a zúžení má jen noha z profilu; tvar z AI je má ve své šabloně. */
function checkShape(t: TableParams, key: string, p: SetIn) {
  const shape = SHAPE.filter((k) => p[k] !== undefined);
  if (barKind(key) === 'rail' && shape.length)
    fail('invalid', `Lub nemá ${shape.join(', ')} – to patří nohám`);
  if (p.part && (p.profileId || p.template))
    fail('invalid-params', 'part a profil naráz nejdou – noha má buď tvar z AI, nebo profil');
  const profile = p.part === null || !!p.profileId || !!p.template;
  const own = p.all ? undefined : t.bars?.find((b) => b.key === key);
  const ai = !!p.part || (!profile && !!legTypeOf(t, own));
  if (ai && (p.tilt !== undefined || p.tip !== undefined))
    fail(
      'invalid',
      'Noha z AI má sklon a zúžení ve svém tvaru – změň šablonu, nebo ji vrať na profil (part null)',
    );
}

function checkEdit(c: Cabinet, key: string, p: SetIn, locked?: boolean) {
  const t = c.table as TableParams;
  const edits = [
    'profileId',
    'template',
    'roll',
    'materialId',
    'inset',
    'insetSide',
    'x',
    'y',
    ...SHAPE,
  ] as const;
  const some = edits.filter((k) => p[k] !== undefined);
  if (p.auto && some.length) fail('invalid-params', 'auto vrací pravidlo – jinou úpravu pošli zvlášť');
  if (!p.auto && !some.length) fail('invalid-params', 'Zadej, co se má na noze nebo lubu změnit');
  // Ruční úprava dílce se nepřepisuje mlčky (základ 16); materiál zámku nevadí.
  if (locked && some.some((k) => k !== 'materialId'))
    fail('invalid', 'Dílec je ručně upravený a zamčený – nejdřív ho vrať do pravidla (Vrátit automatickou)');
  if (t.shape === 'round' && p.insetSide !== undefined)
    fail('invalid', 'Kulatá deska má jen jedno odsazení od kraje (inset)');
  checkShape(t, key, p);
  const place = some.filter((k) => k === 'inset' || k === 'insetSide' || k === 'x' || k === 'y');
  if (barKind(key) === 'rail' && place.length) {
    const axis = t.bars?.find((b) => b.key === key)?.x ? 'x' : 'y';
    if (p.all || !isAddedBar(t, key) || !key.startsWith('rail:a') || place.some((k) => k !== axis))
      fail('invalid', `Lub jde s nohama; posunout jde jen přidaný, a to napříč (${axis})`);
  }
  if ((p.x !== undefined && (p.x < 0 || p.x > t.width)) || (p.y !== undefined && (p.y < 0 || p.y > t.depth)))
    fail('invalid', 'Noha i lub musí zůstat pod deskou');
}

export const cabinetSetTableLeg = defineCommand<SetIn>({
  name: 'cabinet.setTableLeg',
  label: 'Upravit nohy stolu',
  description:
    'Upraví nohu nebo lub stolu partId (z cabinet.table › base), s all: true všechny nohy (všechny luby): profil ' +
    '(profileId / template), natočení roll, materiál, mezeru k hraně desky od konce inset a od boku insetSide, nebo ' +
    'osu x, y (mm od levého předního rohu desky; s all souměrně všechny). tilt = sklon nohy od svislé (pata stojí na místě, vršek ' +
    'se nakloní ke středu stolu), tip = šířka nohy u podlahy (kuželová noha), part = noha z AI ze šablony s uložením ' +
    'leg (cabinet.partTemplates), null = zpět na profil. auto: true vrátí nohu do pravidla ' +
    '(i ručně zamčenou; bez auto zamčená drží svůj tvar). Úprava vydrží změnu rozměrů stolu; profil celé podnože mění cabinet.setTable.',
  group: GROUP,
  examples: [
    { cabinetId: 'CABINET_ID', partId: 'p1', all: true, inset: 150, insetSide: 40 },
    { cabinetId: 'CABINET_ID', partId: 'p1', roll: 90, template: 'rhs-60x30' },
    { cabinetId: 'CABINET_ID', partId: 'p1', all: true, tilt: 8, tip: 25 },
    { cabinetId: 'CABINET_ID', partId: 'p1', all: true, part: { template: 'turned-leg' } },
    { cabinetId: 'CABINET_ID', partId: 'p1', auto: true },
  ],
  params: S.object(
    {
      cabinetId: S.id,
      partId: { type: 'string', description: 'noha nebo lub z cabinet.table › base' },
      all: { type: 'boolean', description: 'platí pro všechny nohy (všechny luby); výchozí jen tenhle' },
      profileId: { ...S.id, description: 'profil z profile.list' },
      template: TEMPLATE_PARAM,
      roll: S.number('natočení profilu (°)', { minimum: -360, maximum: 360 }),
      materialId: { oneOf: [S.id, { type: 'null' }], description: 'materiál, null = podle podnože' },
      inset: S.number('mezera nohy od konce desky (mm)', { minimum: 0 }),
      insetSide: S.number('mezera nohy od boku desky (mm)', { minimum: 0 }),
      x: S.number('osa podél šířky desky (mm od levého kraje)'),
      y: S.number('osa podél hloubky desky (mm od předního kraje)'),
      tilt: S.number('sklon nohy od svislé (°), 0 = svislá', { minimum: 0, maximum: MAX_TILT }),
      tip: S.number('šířka nohy u podlahy (mm, delší strana průřezu), 0 = nezužuje se', {
        minimum: 0,
        maximum: 300,
      }),
      part: {
        oneOf: [
          partSchema('noha z AI: { typeId } nebo { template, params } s uložením leg; null = zpět na profil'),
          { type: 'null' },
        ],
      },
      auto: { type: 'boolean', description: 'vrátit do pravidla podnože' },
    },
    ['cabinetId', 'partId'],
  ),
  run(model0, p, ctx) {
    const c = cabinetOf(model0, p.cabinetId);
    const part = partIn(c, p.partId);
    const key = barKeyOf(part.gen);
    if (!c.table || !key || !hasLegs(c)) return fail('invalid', `${part.name} není noha ani lub stolu`);
    checkEdit(c, key, p, part.locked);
    const given = p.profileId || p.template ? pickProfile(model0, p, ctx) : null;
    const ai = p.part ? partTypeFor(model0, ctx, 'leg', p.part, 'part') : null;
    const model = given?.model ?? ai?.model ?? model0;
    if (given && !model.profiles[given.id]) fail('not-found', `Profil ${given.id} v projektu není`);
    checkMaterial(model, p.materialId);
    const kind = barKind(key);
    const mine: Mine = (x) => (p.all ? barKeyOf(x.gen)?.startsWith(`${kind}:`) : x.id === part.id) ?? false;
    const { profileId: _p, part: _s, ...numbers } = p;
    const typeId = p.part === undefined ? {} : { typeId: ai?.typeId ?? null };
    const table = p.auto
      ? autoBar(c.table, key, !!p.all)
      : editBar(model, c, key, !!p.all, { ...numbers, ...typeId, ...(given && { profileId: given.id }) });
    const free = p.auto ? withParts(c, mine, unlocked) : c;
    const mat = p.auto ? (p.all ? null : commonMaterial(c, kind, part.id)) : p.materialId;
    const dressed = mat === undefined ? free : withParts(free, mine, withMaterial(mat));
    return { model: putCabinet(model, rebuilt(model, dressed, table)) };
  },
});

export const cabinetAddTableLeg = defineCommand<{
  cabinetId: Id;
  kind?: 'leg' | 'rail';
  x: number;
  y: number;
  across?: boolean;
}>({
  name: 'cabinet.addTableLeg',
  label: 'Přidat nohu stolu',
  description:
    'Přidá stolu s podnoží frame nebo legs nohu (kind leg) nebo lub (rail) v bodě x, y desky (mm od levého předního ' +
    'rohu): střední pár u dlouhého stolu, pátá noha uprostřed, příčný lub. Lub vede přes hloubku (across, výchozí), ' +
    's across: false podél šířky; u obvodu doplní chybějící obvodový lub. Poloha se váže k ose nebo kraji desky a vydrží ' +
    'změnu rozměrů; bod na místě smazané nohy ji vrátí. Smaže cabinet.deleteProfilePart. Vrátí partId.',
  group: GROUP,
  examples: [
    { cabinetId: 'CABINET_ID', x: 1200, y: 70 },
    { cabinetId: 'CABINET_ID', kind: 'rail', x: 1200, y: 400 },
  ],
  params: S.object(
    {
      cabinetId: S.id,
      kind: S.enumOf(['leg', 'rail'], 'leg = noha (výchozí), rail = lub'),
      x: S.number('osa podél šířky desky (mm od levého kraje)'),
      y: S.number('osa podél hloubky desky (mm od předního kraje)'),
      across: { type: 'boolean', description: 'lub přes hloubku (výchozí true), false = podél šířky' },
    },
    ['cabinetId', 'x', 'y'],
  ),
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    const kind = p.kind ?? 'leg';
    const plan = planBar(model, c, kind, { x: p.x, y: p.y }, p.across);
    if (typeof plan === 'string') return fail('invalid', plan);
    const base = plan.restore ? { ...c, removed: (c.removed ?? []).filter((g) => g !== plan.restore) } : c;
    const next = rebuilt(model, base, plan.table);
    const mat = commonMaterial(c, kind);
    const mine: Mine = (x) => x.gen === TABLE_GEN + plan.key;
    const made = next.profileParts?.find(mine) ?? fail('invalid', 'Lub se sem nevejde');
    return {
      model: putCabinet(model, mat ? withParts(next, mine, withMaterial(mat)) : next),
      created: [made.id],
      output: { partId: made.id },
    };
  },
});

/** Stůl bez nohy, lubu nebo sloupu: přidaný zmizí z parametrů, dílec z pravidla si stůl pamatuje jako smazaný. */
export function withoutTablePart(m: Model, c: Cabinet, part: CabinetProfilePart): Cabinet {
  const t = c.table as TableParams;
  const key = barKeyOf(part.gen);
  const parts = (c.profileParts ?? []).filter((x) => x.id !== part.id);
  const added = !!key && isAddedBar(t, key);
  const next = {
    ...c,
    profileParts: parts,
    ...(!added && { removed: [...(c.removed ?? []), part.gen as string] }),
  };
  return rebuildTable(m, next, key ? dropBar(t, key) : t);
}
