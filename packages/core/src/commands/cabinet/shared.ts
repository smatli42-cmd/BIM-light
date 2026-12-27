// Společné části příkazů skříně (návrh nábytku N1): popis polí pro AI, materiály rolí z knihovny, kontrola.
import { MAX_INSET, MAX_SETBACK } from '../../cabinet/leg-drag.ts';
import {
  BOARD_ROLES,
  DOOR_HINGES,
  HINGE_DOC,
  type DoorHinge,
  PLINTH_STYLES,
  type PlinthStyle,
  type BoardRole,
  type Cabinet,
  type CabinetBay,
  type CabinetFillers,
  type CorpusLegs,
  type CorpusParams,
  type RoleSpec,
} from '../../cabinet/types.ts';
import { followAttached } from '../../cabinet/board-attach.ts';
import { corpusProblem } from '../../cabinet/corpus.ts';
import { LEG_HEIGHT, LEG_SERIES } from '../../cabinet/legs.ts';
import { ROLE_DEFAULTS, ROLE_MATERIAL_KEYS } from '../../cabinet/roles.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import { catalogInProject, catalogMaterial, catalogRef } from '../../material/catalog.ts';
import type { Model } from '../../model/types.ts';
import { putMaterial } from '../material/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const GROUP = 'Nábytek';

/** Nožky a soklová lišta (jen plinthStyle legs, navrh-nozky 3.1). */
export const LEG_FIELDS = {
  series: {
    oneOf: [
      { type: 'number', enum: LEG_SERIES.map((x) => x.nominal) },
      { type: 'string', enum: ['auto'] },
    ],
    description: 'řada nožek podle jmenovité výšky (60 / 80 / 100 / 125 / 150); auto = podle výšky soklu',
  },
  diameter: S.number('průměr nožky (mm), výchozí 40', { minimum: 20, maximum: 100 }),
  count: {
    oneOf: [
      { type: 'integer', minimum: 2, maximum: 12 },
      { type: 'string', enum: ['auto'] },
    ],
    description: 'počet nožek; auto = podle šířky (do 600 → 4, do 1000 → 5, nad → 6; vysoká skříň 4 / 6)',
  },
  back: {
    type: 'boolean',
    description: 'zadní řada nožek (výchozí ano); false = jen přední, skříň visí na stěně',
  },
  front: S.number('osa nožky od líce korpusu (mm), výchozí 70', { minimum: 10, maximum: MAX_INSET }),
  rear: S.number('osa nožky od zad (mm), výchozí 50', { minimum: 10, maximum: MAX_INSET }),
  side: S.number('osa nožky od boku (mm), výchozí 50', { minimum: 10, maximum: MAX_INSET }),
  setback: S.number('líc soklové lišty za lícem čel (mm), výchozí 50', { minimum: 0, maximum: MAX_SETBACK }),
  thickness: S.number('tloušťka soklové lišty (mm), výchozí 16', { minimum: 3, maximum: 40 }),
  clips: {
    oneOf: [
      { type: 'integer', minimum: 1, maximum: 10 },
      { type: 'string', enum: ['auto'] },
    ],
    description: 'klipy na lištu; auto = 2, nad 1000 mm 3',
  },
} satisfies Record<string, JsonSchema>;
export const LEGS_SCHEMA = S.object(LEG_FIELDS, []);

export const CORPUS_FIELDS: Record<string, JsonSchema> = {
  width: S.number('šířka skříně (mm)', { minimum: 100 }),
  height: S.number('výška skříně (mm)', { minimum: 100 }),
  depth: S.number('hloubka skříně včetně dvířek (mm)', { minimum: 50 }),
  plinth: S.number('výška soklu (mm), 0 = bez soklu; výchozí 0', { minimum: 0 }),
  shelves: S.number('počet polic (stejně rozložené), výchozí 0', { minimum: 0, maximum: 30 }),
  doors: S.number('počet dvířek: 0, 1, nebo 2 (dvoukřídlá od krajů ke středu); výchozí 0', {
    minimum: 0,
    maximum: 2,
  }),
  hinge: S.enumOf(DOOR_HINGES, `jednokřídlá dvířka, závěs při pohledu zepředu: ${HINGE_DOC}`),
  fillers: S.object(
    {
      left: S.number('dolištování vlevo (mm), 0 = bez', { minimum: 0, maximum: 600 }),
      right: S.number('dolištování vpravo (mm), 0 = bez', { minimum: 0, maximum: 600 }),
      top: S.number('dolištování nahoře ke stropu (mm), 0 = bez', { minimum: 0, maximum: 600 }),
    },
    [],
  ),
  top: S.enumOf(['board', 'rails'], 'nahoře: board = strop (výchozí), rails = dvě nosné lišty (pod dřez)'),
  plinthStyle: S.enumOf(
    PLINTH_STYLES,
    'sokl: recessed = zapuštěný mezi boky v líci korpusu (výchozí), flush = předsazený – líc s lícem čel, ' +
      'přes celou šířku, legs = na nožkách (kuchyňský: korpus na nožkách, lišta na klipech 50 mm za čely)',
  ),
  legs: LEGS_SCHEMA,
  backGap: S.number('dno a police o tolik kratší vzadu (mm) – vzduch za troubou; 0 = bez mezery', {
    minimum: 0,
    maximum: 200,
  }),
  bayClearance: S.number('jen místo pro myčku v lince: vůle mezi myčkou a pracovní deskou (mm), výchozí 5', {
    minimum: 0,
    maximum: 50,
  }),
};

export interface CorpusInput {
  width: number;
  height: number;
  depth: number;
  plinth?: number;
  shelves?: number;
  doors?: number;
  hinge?: DoorHinge;
  plinthStyle?: PlinthStyle;
  legs?: LegsInput;
  fillers?: CabinetFillers;
  top?: 'board' | 'rails';
  backGap?: number;
  bay?: CabinetBay;
  bayClearance?: number;
}

/** Nožky v příkazu: `auto` = zpět na pravidlo (pole se neuloží). */
export type LegsInput = Omit<CorpusLegs, 'series' | 'count' | 'clips'> & {
  series?: number | 'auto';
  count?: number | 'auto';
  clips?: number | 'auto';
};

/** Uložené nožky bez polí podle pravidla; nic ručního = undefined. */
function legsFrom(l: LegsInput | undefined): CorpusLegs | undefined {
  const own = Object.entries(l ?? {}).filter(([, v]) => v !== undefined && v !== 'auto');
  return own.length ? (Object.fromEntries(own) as CorpusLegs) : undefined;
}

/** Ustoupený sokl drží z nožek jen své odsazení za líc čel; chybí = v líci korpusu. */
const recessedBy = (p: CorpusInput): CorpusLegs | undefined =>
  p.plinthStyle !== 'flush' && p.legs?.setback !== undefined ? { setback: p.legs.setback } : undefined;

/** Jen kladné šířky dolištování; žádná = bez dolištování. */
export function fillersOf(f: CabinetFillers | undefined): CabinetFillers | undefined {
  if (!f) return undefined;
  const out = Object.fromEntries(Object.entries(f).filter(([, v]) => typeof v === 'number' && v > 0));
  return Object.keys(out).length ? out : undefined;
}

const withFillers = (f: CabinetFillers | undefined) => (f ? { fillers: f } : {});

/** Parametry korpusu z parametrů příkazu (výchozí hodnoty doplněné). */
export function corpusFrom(p: CorpusInput): CorpusParams {
  const doors = p.doors ?? 0;
  const legs = p.plinthStyle === 'legs' ? legsFrom(p.legs) : recessedBy(p);
  if (doors !== 0 && doors !== 1 && doors !== 2) fail('invalid-params', 'doors: 0, 1 nebo 2');
  return {
    width: p.width,
    height: p.height,
    depth: p.depth,
    plinth: p.plinth ?? (p.plinthStyle === 'legs' ? LEG_HEIGHT : 0),
    shelves: Math.round(p.shelves ?? 0),
    doors,
    ...(p.hinge ? { hinge: p.hinge } : {}),
    ...(p.plinthStyle === 'flush' || p.plinthStyle === 'legs' ? { plinthStyle: p.plinthStyle } : {}),
    ...(legs && { legs }),
    ...withFillers(fillersOf(p.fillers)),
    ...(p.top === 'rails' ? { top: 'rails' as const } : {}),
    ...(p.backGap ? { backGap: p.backGap } : {}),
    ...(p.bay && { bay: { clearance: p.bayClearance ?? p.bay.clearance } }),
  };
}

export const ROLE_ENUM = S.enumOf(BOARD_ROLES, 'role dílce');

export const cabinetOf = (m: Model, id: Id): Cabinet =>
  m.cabinets?.[id] ?? fail('not-found', `Skříň ${id} neexistuje`);

/** Skříň s korpusem; stůl (atyp A4) příkazy korpusu a přihrádek odmítne. */
export function corpusOf(m: Model, id: Id): Cabinet {
  const c = cabinetOf(m, id);
  if (c.kind === 'table')
    fail('invalid', `${c.name} je stůl – nemá korpus; rozměry a podnož mění cabinet.setTable`);
  return c;
}

export const putCabinet = (m: Model, c: Cabinet): Model => ({ ...m, cabinets: { ...m.cabinets, [c.id]: c } });

/** Materiál z knihovny v projektu (načte ho, když chybí); vrací model a id. */
export function ensureMaterial(
  model: Model,
  key: string,
  newId: IdGenerator,
): { model: Model; id: Id | null } {
  const e = catalogMaterial(key);
  if (!e) return { model, id: null };
  const have = catalogInProject(model, e);
  if (have) return { model, id: have.id };
  const id = newId();
  return { model: putMaterial(model, { ...e.material, id, source: catalogRef(e) }), id };
}

/** Výchozí nastavení rolí s materiály z knihovny (LTD bílá, LTD dub dekor). */
export function defaultRoles(
  model: Model,
  newId: IdGenerator,
): { model: Model; roles: Record<BoardRole, RoleSpec> } {
  let m = model;
  const roles = {} as Record<BoardRole, RoleSpec>;
  for (const r of BOARD_ROLES) {
    // Sklo a zrcadlo se načtou až s prvním skleněným dílcem (roleMaterial), ať běžná skříň projekt nezaplní.
    const got = LAZY_ROLES.has(r) ? { model: m, id: null } : ensureMaterial(m, ROLE_MATERIAL_KEYS[r], newId);
    m = got.model;
    roles[r] = { ...ROLE_DEFAULTS[r], materialId: got.id };
  }
  return { model: m, roles };
}

const LAZY_ROLES: ReadonlySet<BoardRole> = new Set(['mirror', 'glass', 'tableTop', 'base']);

/** Skříň s nastavením role a jejím materiálem z knihovny (role chybí nebo nemá materiál – E4b, E4c). */
export function withRoleMaterial(
  model: Model,
  c: Cabinet,
  role: BoardRole,
  newId: IdGenerator,
): { model: Model; cabinet: Cabinet } {
  const spec = c.roles[role] as RoleSpec | undefined;
  if (spec?.materialId) return { model, cabinet: c };
  const got = ensureMaterial(model, ROLE_MATERIAL_KEYS[role], newId);
  const roles = { ...c.roles, [role]: { ...ROLE_DEFAULTS[role], ...spec, materialId: got.id } };
  return { model: got.model, cabinet: { ...c, roles } };
}

export function checkCorpus(p: CorpusParams, roles: Readonly<Record<BoardRole, RoleSpec>>): void {
  const why = corpusProblem(p, roles);
  if (why) fail('invalid', why);
}

export function checkMaterial(m: Model, id: Id | null | undefined): void {
  if (id && !m.materials[id]) fail('not-found', `Materiál ${id} neexistuje`);
}

/** Nová skříň od nuly (připomínka uživatele 2026-12-11 – 1): tloušťka desek korpusu a polic. */
export function withThickness<T extends { roles: Record<BoardRole, RoleSpec> }>(
  r: T,
  t: number | undefined,
): T {
  if (t === undefined) return r;
  const roles = { ...r.roles };
  for (const k of ['carcass', 'shelfFixed', 'shelfAdjustable'] as const)
    roles[k] = { ...roles[k], thickness: t };
  return { ...r, roles };
}

/**
 * Přitažené dílce (Rozhodl Code A1 14): po změně skříně `before` v modelu `m` natáhne dílce, jejichž hrana
 * ležela na posunutém líci; dílec pod 50 mm = chyba a nic se nezmění.
 */
export function withAttached(m: Model, before: Cabinet): Model {
  const out = followAttached(before, cabinetOf(m, before.id));
  if (typeof out === 'string') fail('invalid', out);
  return putCabinet(m, out);
}
