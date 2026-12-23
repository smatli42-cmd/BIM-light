// Společné díly sestavy (A5c, akceptační list 1–8, Rozhodl Code A5c-1): krycí deska, sokl, krycí bok a záda,
// lišta, čalouněný sedák a opěrák, vlastní dílec. Díl je atyp s vazbou `shared` – dílce, poloha a délka se
// počítají z kusů sestavy (furniture-assembly/shared-*.ts), v editoru atypu se upravuje jako každý jiný.
import type { Cabinet } from '../../cabinet/types.ts';
import { placeShared } from '../../furniture-assembly/shared-place.ts';
import { partRows, rowMembers } from '../../furniture-assembly/shared-range.ts';
import {
  PLINTH_ENDS,
  PLINTH_RETURNS,
  SHARED_DEFAULTS,
  SHARED_FACES,
  SHARED_PART_KINDS,
  SHARED_PART_NAMES,
  SHARED_ROWS,
  type FurnitureAssembly,
  type SharedBinding,
  type SharedFace,
  type SharedParams,
  type SharedPartKind,
  type SharedRow,
} from '../../furniture-assembly/types.ts';
import { MIN_SHARED_LENGTH } from '../../furniture-assembly/shared-ends.ts';
import { offsetsTooShort } from '../../furniture-assembly/plinth-layout.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { cabinetOf, defaultRoles, ensureMaterial, putCabinet } from '../cabinet/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { assemblyOf, GROUP } from './shared.ts';
import { SHARED_UPHOLSTERY, withSharedUpholstery, type SharedUpholstery } from './shared-upholstery.ts';

const mm = (d: string, min = 0) => S.number(d, { minimum: min });

const FIELDS: Record<string, JsonSchema> = {
  face: S.enumOf(
    SHARED_FACES,
    'strana kusů: top / bottom / front / back / left / right (výchozí podle druhu)',
  ),
  row: S.enumOf(
    SHARED_ROWS,
    'řada kusů: lower = na zemi, upper = horní skříňky, all = všechny (výchozí podle druhu)',
  ),
  from: {
    oneOf: [{ type: 'string' }, { type: 'null' }],
    description: 'první kus pod dílem (id člena); chybí / null = od prvního v řadě',
  },
  to: {
    oneOf: [{ type: 'string' }, { type: 'null' }],
    description: 'poslední kus pod dílem; chybí / null = do posledního (díl se s přidaným kusem prodlouží)',
  },
  startOffset: S.number('odsazení začátku (mm, + = díl delší, − = kratší); u boku vpředu'),
  endOffset: S.number('odsazení konce (mm, + = delší); u boku vzadu'),
  thickness: mm('tloušťka desky / podkladu čalounění (mm)', 1),
  overhang: S.number(
    'přesah vpředu (krycí deska 20, sedák) nebo zapuštění soklu za líc korpusu v mm (bez zadání jako vlastní sokl kusů); záporné zapuštění = sokl až k líci čel',
    { minimum: -100 },
  ),
  height: mm('výška soklu (0 = podle nožek / soklu kusů), lišty (40), opěráku (400) v mm'),
  foam: mm('pěna čalounění (sedák 60, opěrák 40) v mm'),
  radius: mm('zaoblení hran čalounění R (mm)'),
  returns: S.enumOf(
    PLINTH_RETURNS,
    'vratky soklu: auto = na volném konci (ne u stěny ani u dalšího kusu; zapuštěný sokl končí v líci boku) a ' +
      'kolem ostrůvku, none, left, right, both = na koncích linky, around = dokola všude, kde není stěna',
  ),
  depth: mm('délka vratek soklu od čela dozadu (mm); 0 = až k zádům kusů'),
  ends: S.enumOf(
    PLINTH_ENDS,
    'sokl a boky, které jdou na podlahu: full = lišta přes celou délku, všechny boky mají vpředu dole výřez ' +
      '(výchozí); between = krajní boky jdou celé k podlaze, lišta je doražená mezi ně, výřez mají jen vnitřní',
  ),
  materialId: S.id,
  name: { type: 'string', description: 'název dílu (výchozí podle druhu)' },
  upholstery: SHARED_UPHOLSTERY,
};

const PARAM_KEYS = ['thickness', 'overhang', 'height', 'foam', 'radius', 'returns', 'depth', 'ends'] as const;

interface Fields extends SharedParams {
  face?: SharedFace;
  row?: SharedRow;
  from?: Id | null;
  to?: Id | null;
  startOffset?: number;
  endOffset?: number;
  materialId?: Id | null;
  name?: string;
  upholstery?: SharedUpholstery | null;
}

function checkEnd(a: FurnitureAssembly, id: Id | null | undefined, key: string) {
  if (id && !a.memberIds.includes(id)) fail('invalid-params', `${key}: ${id} není kusem sestavy ${a.mark}`);
}

/** Vazba po změně polí; konec u krajního kusu řady se neuloží (díl pak roste s přidanými kusy). */
function bound(m: Model, a: FurnitureAssembly, s: SharedBinding, p: Fields): SharedBinding {
  checkEnd(a, p.from, 'from');
  checkEnd(a, p.to, 'to');
  const params = Object.fromEntries(PARAM_KEYS.flatMap((k) => (p[k] === undefined ? [] : [[k, p[k]]])));
  const next: SharedBinding = {
    ...s,
    ...(p.face && { face: p.face }),
    ...(p.row && { row: p.row }),
    ...(p.startOffset !== undefined && { startOffset: p.startOffset }),
    ...(p.endOffset !== undefined && { endOffset: p.endOffset }),
    params: { ...s.params, ...params },
  };
  const row = rowMembers(m, a, next.row).map((c) => c.id);
  const from = p.from === undefined ? s.from : p.from;
  const to = p.to === undefined ? s.to : p.to;
  const { from: _f, to: _t, ...rest } = next;
  return {
    ...rest,
    ...(from && from !== row[0] && { from }),
    ...(to && to !== row[row.length - 1] && { to }),
  };
}

/** Odsazení konců by díl zkrátilo pod nejmenší délku (stejná mez jako u tahu za konec dílu). */
function tooShort(m: Model, s: SharedBinding | undefined): boolean {
  const a = s && m.furnitureAssemblies[s.assemblyId];
  const rows = a && s.face !== 'left' && s.face !== 'right' ? partRows(m, a, s) : null;
  return !!s && !!rows && offsetsTooShort(s, rows);
}

/** Díl přepočtený z kusů; materiál (zadaný) dostanou všechny dílce kromě pěny. */
function placed(m: Model, c: Cabinet, foamId: Id | null, materialId?: Id | null): Cabinet {
  if (tooShort(m, c.shared))
    fail('invalid', `Díl by byl kratší než ${MIN_SHARED_LENGTH} mm – zmenši odsazení konců`);
  const out =
    placeShared(m, c, { foamId }) ?? fail('invalid', 'Společný díl nemá pod sebou žádný kus sestavy');
  if (materialId === undefined) return out;
  if (materialId && !m.materials[materialId]) fail('not-found', `Materiál ${materialId} neexistuje`);
  const boards = out.boards.map((b) => (b.gen?.endsWith('-foam') ? b : { ...b, materialId }));
  return { ...out, boards };
}

function foam(m: Model, kind: SharedPartKind, ctx: CommandContext): { model: Model; id: Id | null } {
  return kind === 'seat' || kind === 'backrest'
    ? ensureMaterial(m, 'foam-pu', ctx.newId)
    : { model: m, id: null };
}

export const assemblyAddSharedPart = defineCommand<Fields & { assemblyId: Id; kind?: SharedPartKind }>({
  name: 'assembly.addSharedPart',
  label: 'Společný díl sestavy',
  description:
    'Přidá sestavě assemblyId společný díl přes víc kusů: kind topCover = krycí deska (18, přesah 20), plinth = ' +
    'sokl (16, líc podle druhu soklu kusů: zapuštěný v líci korpusu, předsazený v líci čel, na nožkách 50 za čely; výška podle soklu; vlastní sokly kusů se skryjí, na volném ' +
    'konci se zalomí; linka do L / U má rohy na pokos, ostrůvek sokl ze 4 stran), sideCover = krycí bok, backCover = krycí záda (od podlahy), strip = lišta pod horními skříňkami ' +
    '(40 × 18), seat = čalouněný sedák (podklad 18 + pěna 60, R20), backrest = opěrák (400, pěna 40), custom = ' +
    'deska po straně face. Rozsah from – to (výchozí celá řada) a odsazení konců; díl je atyp – dílce upravíš ' +
    'příkazy cabinet.* (cabinet.get). Vrací id dílu.',
  group: GROUP,
  examples: [{ assemblyId: 'ASSEMBLY_1', kind: 'plinth' }],
  params: S.object(
    { assemblyId: S.id, kind: S.enumOf(SHARED_PART_KINDS, 'druh dílu (výchozí topCover)'), ...FIELDS },
    ['assemblyId'],
  ),
  run(model, p, ctx) {
    const a = assemblyOf(model, p.assemblyId);
    const kind = p.kind ?? 'topCover';
    const d = SHARED_DEFAULTS[kind];
    const base = {
      assemblyId: a.id,
      kind,
      face: d.face,
      row: d.row,
      startOffset: 0,
      endOffset: 0,
      params: {},
    };
    const r = defaultRoles(model, ctx.newId);
    const f = foam(r.model, kind, ctx);
    const c: Cabinet = {
      id: ctx.newId(),
      ifcClass: 'IfcFurniture',
      category: 'furniture',
      discipline: a.discipline,
      status: a.status,
      variant: a.variant,
      storeyId: a.storeyId,
      position: { x: 0, y: 0 },
      angle: 0,
      elevation: 0,
      mark: '',
      name: p.name?.trim() || SHARED_PART_NAMES[kind],
      roles: r.roles,
      boards: [],
      shared: bound(f.model, a, base, p),
    };
    const out = withSharedUpholstery(f.model, ctx, placed(f.model, c, f.id, p.materialId), p.upholstery);
    return { model: putCabinet(out.model, out.cabinet), created: [c.id] };
  },
});

const sharedOf = (m: Model, id: Id): Cabinet & { shared: SharedBinding } => {
  const c = cabinetOf(m, id);
  return c.shared
    ? (c as Cabinet & { shared: SharedBinding })
    : fail('invalid', `${c.name} není společný díl sestavy`);
};

export const assemblyUpdateSharedPart = defineCommand<Fields & { id: Id }>({
  name: 'assembly.updateSharedPart',
  label: 'Upravit společný díl',
  description:
    'Změní společný díl id (assembly.list › sharedParts): rozsah from / to (null = celá řada), odsazení konců, ' +
    'stranu, řadu a rozměry druhu; díl se přepočte z kusů. Zamčené dílce (ručně změněné v editoru) zůstanou.',
  group: GROUP,
  params: S.object({ id: S.id, ...FIELDS }, ['id']),
  run(model, p, ctx) {
    const c = sharedOf(model, p.id);
    const a = assemblyOf(model, c.shared.assemblyId);
    const next = {
      ...c,
      ...(p.name?.trim() && { name: p.name.trim() }),
      shared: bound(model, a, c.shared, p),
    };
    const out = withSharedUpholstery(model, ctx, placed(model, next, null, p.materialId), p.upholstery, c);
    return { model: putCabinet(out.model, out.cabinet) };
  },
});

export const assemblyRemoveSharedPart = defineCommand<{ ids: Id[] }>({
  name: 'assembly.removeSharedPart',
  label: 'Smazat společný díl',
  description: 'Smaže společné díly ids; kusům pod smazaným soklem se vrátí vlastní sokl.',
  group: GROUP,
  params: S.object({ ids: { type: 'array', items: S.id, minItems: 1, description: 'id dílů' } }, ['ids']),
  run(model, p) {
    for (const id of p.ids) sharedOf(model, id);
    return { model: { ...model, cabinets: omitIds(model.cabinets, p.ids) } };
  },
});
