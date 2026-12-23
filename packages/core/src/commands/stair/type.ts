// Příkazy: typy schodišť (Ardit Typ: Název, Duplikovat, Smazat typ; Konstrukce, Zobrazení v půdorysu, Ramena
// a stupně) a sady normových pravidel (uživatel je ověří v textu ČSN 73 4130 a opraví – stairRules.update).
import type { Id } from '../../ids/index.ts';
import {
  defaultStairType,
  nextStairMark,
  putStairType,
  stairTypeName,
  stairTypeFromLibrary,
  STAIR_TYPE_LIBRARY,
} from '../../stair/library.ts';
import { assemblyFromLibrary, STAIR_ASSEMBLY_LIBRARY } from '../../stair/parts/library.ts';
import { syncLegacy } from '../../stair/parts/sync.ts';
import {
  STAIR_STRUCTURES,
  STAIR_STRUCTURE_NAMES,
  type StairPlanDisplay,
  type StairRules,
  type StairType,
} from '../../stair/types.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';
import { applyParts, PART_FIELDS, type PartFields } from './type-parts.ts';

interface TypeFields extends PartFields {
  name?: string;
  mark?: string;
  description?: string;
  riserMax?: number;
  treadMin?: number;
  structure?: StairType['structure'];
  slabThickness?: number;
  materialId?: Id | null;
  rulesId?: Id;
  plan?: Partial<StairPlanDisplay>;
}

const PLAN = S.object(
  {
    show: S.enumOf(
      ['both', 'below', 'above', 'all'],
      'obě části se zlomem / jen pod / jen nad rovinou řezu / celé plně',
    ),
    cutAbove: {
      oneOf: [S.number('mm nad nástupem'), { type: 'null' }],
      description: 'rovina řezu; null = pohledu',
    },
    cutLine: S.enumOf(
      ['default', 'double', 'single', 'none'],
      'čára řezu (default = podle značky ve stylu pohledu, style.setStairSymbol)',
    ),
    cutAngle: S.number('úhel čáry řezu (°)', { minimum: 0, maximum: 90 }),
    walkline: { type: 'boolean', description: 'výstupní čára' },
  },
  [],
);

const FIELDS = {
  name: { type: 'string' as const, description: 'název typu (prázdný = „Schodiště h/b“)' },
  mark: { type: 'string' as const, description: 'značka typu (SCH1…)' },
  description: { type: 'string' as const, description: 'popis do výpisu (prázdný = název typu)' },
  riserMax: S.number('max. výška stupně (mm)', { minimum: 100, maximum: 250 }),
  treadMin: S.number('min. hloubka stupně (mm)', { minimum: 150, maximum: 400 }),
  structure: S.enumOf(
    STAIR_STRUCTURES,
    'slab = monolitické (ŽB deska), carriage = trámové / schodnicové (schodnice pod stupni), cantilever = konzolové (stupně vetknuté do stěny), stringers = s bočními schodnicemi',
  ),
  slabThickness: S.number('tloušťka desky ramene a podesty (mm)', { minimum: 60 }),
  materialId: { oneOf: [S.id, { type: 'null' as const }], description: 'materiál konstrukce' },
  rulesId: { ...S.id, description: 'sada normových pravidel (stairRules.list)' },
  plan: { ...PLAN, description: 'zobrazení v půdorysu (kreslí se od S2)' },
  ...PART_FIELDS,
};

export const stairTypeOf = (m: Model, id: Id): StairType =>
  m.stairTypes?.[id] ?? fail('not-found', `Typ schodiště ${id} neexistuje`);

/** Pole konstrukce, která u typu se skladbou odvozuje skladba (Rozhodl Code 95) – mění se jen díly. */
const ASSEMBLY_OWNED = ['structure', 'slabThickness', 'treads', 'stringers', 'landing'] as const;

function apply(m: Model, t: StairType, p: TypeFields): StairType {
  const owned = ASSEMBLY_OWNED.filter((k) => p[k] !== undefined);
  if (t.assembly?.parts.length && owned.length)
    fail(
      'invalid-params',
      `Typ má skladbu – ${owned.join(', ')} se mění u dílů (stairType.setPart / setAssembly)`,
    );
  const { plan, name, mark, description, treads: _t, stringers: _s, landing: _l, ...rest } = p;
  const defined = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
  const out: StairType = applyParts(m, { ...t, ...defined, plan: { ...t.plan, ...plan } }, p);
  if (out.materialId && !m.materials[out.materialId])
    fail('not-found', `Materiál ${out.materialId} neexistuje`);
  if (!m.stairRules[out.rulesId]) fail('not-found', `Sada pravidel ${out.rulesId} neexistuje`);
  const auto = t.name === stairTypeName(t);
  const { description: old, ...own } = out;
  const text = description === undefined ? old : description.trim();
  return {
    ...own,
    ...(text && { description: text }),
    name: name?.trim() || (auto || name === '' ? stairTypeName(out) : t.name),
    mark: mark?.trim() || out.mark,
  };
}

/** Typ se skladbou z knihovny skladeb (název zůstane automatický). */
function withLibrary(m: Model, t: StairType, key: string | undefined): StairType {
  const asm = key ? assemblyFromLibrary(m, key) : null;
  if (!asm) return t;
  const next = syncLegacy(t, asm);
  return { ...next, name: stairTypeName(next) };
}

export const stairTypeCreate = defineCommand<TypeFields & { from?: string; assembly?: string }>({
  name: 'stairType.create',
  label: 'Nový typ schodiště',
  description:
    'Vytvoří typ schodiště jako kopii typu z knihovny from (' +
    STAIR_TYPE_LIBRARY.map((x) => `${x.key} = ${STAIR_STRUCTURE_NAMES[x.structure]}`).join(', ') +
    '; výchozí monolitické) s úpravami: max. výška a min. hloubka stupně, konstrukce, tloušťka desky, ' +
    'materiál, nášlapy, schodnice, podesta, sada pravidel, zobrazení v půdorysu. assembly = rovnou se skladbou ' +
    'dílů z knihovny (stairAssembly.library). Vrací id typu.',
  group: GROUP,
  params: S.object(
    {
      from: S.enumOf(
        STAIR_TYPE_LIBRARY.map((x) => x.key),
        'vzor z knihovny',
      ),
      assembly: S.enumOf(
        STAIR_ASSEMBLY_LIBRARY.map((x) => x.key),
        'skladba dílů z knihovny (' +
          STAIR_ASSEMBLY_LIBRARY.map((x) => `${x.key} = ${x.name}`).join(', ') +
          ')',
      ),
      ...FIELDS,
    },
    [],
  ),
  run(model, { from, assembly, ...p }, ctx) {
    // Vzor platí i tehdy, když ho projekt už nemá nebo si jeho typ upravil.
    const have = Object.keys(model.stairTypes ?? {}).length > 0;
    const base = from && have ? stairTypeFromLibrary(model, ctx.newId, from) : null;
    if (base) {
      const { source: _s, ...own } = stairTypeOf(base.model, base.typeId);
      const t = apply(base.model, withLibrary(base.model, own, assembly), p);
      return { model: putStairType(base.model, t), created: [t.id] };
    }
    const def = defaultStairType(model, ctx.newId);
    const first = Object.values(def.model.stairTypes).find((x) => x.source?.itemId === from);
    const { source: _s, ...rest } = first ?? stairTypeOf(def.model, def.typeId);
    const own = { ...rest, id: ctx.newId(), mark: nextStairMark(def.model) };
    const t = apply(def.model, withLibrary(def.model, own, assembly), p);
    return { model: putStairType(def.model, t), created: [t.id] };
  },
});

export const stairTypeUpdate = defineCommand<TypeFields & { typeId: Id }>({
  name: 'stairType.update',
  label: 'Upravit typ schodiště',
  description: 'Změní typ schodiště typeId; všechna schodiště typu se přepočítají (počet a výška stupňů).',
  group: GROUP,
  params: S.object({ typeId: S.id, ...FIELDS }, ['typeId']),
  run(model, p) {
    const { typeId, ...rest } = p;
    const t = apply(model, stairTypeOf(model, typeId), rest);
    return { model: putStairType(model, t) };
  },
});

type RuleFields = Partial<Omit<StairRules, 'id' | 'key'>> & { rulesId: Id };

const RULE_NUMBERS = [
  'stepTarget',
  'stepMin',
  'stepMax',
  'riserMax',
  'treadMin',
  'slopeMax',
  'risersMin',
  'risersMax',
  'widthMin',
  'headroomMin',
  'winderMin',
  'doorClearance',
];

export const stairRulesUpdate = defineCommand<RuleFields>({
  name: 'stairRules.update',
  label: 'Upravit pravidla schodiště',
  description:
    'Opraví sadu normových pravidel rulesId (hodnoty ČSN 73 4130 po ověření v textu normy): krok 2h + b ' +
    '(stepTarget, stepMin, stepMax), riserMax, treadMin, slopeMax (°), risersMin / risersMax v rameni, widthMin, ' +
    'headroomMin, winderMin (nejužší místo zabíhavého stupně), doorClearance (prostor před dveřmi na každou ' +
    'stranu stěny bez stupňů, výchozí 1000 mm), name, source a verified = true, když hodnoty odpovídají normě.',
  group: GROUP,
  params: S.object(
    {
      rulesId: S.id,
      name: { type: 'string', description: 'název sady' },
      source: { type: 'string', description: 'zdroj (norma, článek)' },
      verified: { type: 'boolean', description: 'ověřeno v textu normy' },
      ...Object.fromEntries(RULE_NUMBERS.map((k) => [k, S.number(k, { minimum: 0 })])),
    },
    ['rulesId'],
  ),
  run(model, p) {
    const { rulesId, ...rest } = p;
    const r = model.stairRules?.[rulesId] ?? fail('not-found', `Sada pravidel ${rulesId} neexistuje`);
    const next: StairRules = {
      ...r,
      ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)),
    };
    const bad = rulesError(next);
    // Odmítne jen nový rozpor; sada, která už rozpor měla (import), jde dál upravovat.
    if (bad && bad !== rulesError(r)) fail('invalid-params', bad);
    return { model: { ...model, stairRules: { ...model.stairRules, [r.id]: next } } };
  },
});

/** Meze, které si odporují (fronta 24-3); null = v pořádku. */
function rulesError(r: StairRules): string | null {
  if (r.stepMin > r.stepMax || r.stepTarget < r.stepMin || r.stepTarget > r.stepMax)
    return `krok 2h + b: má platit nejmenší ${r.stepMin} ≤ cíl ${r.stepTarget} ≤ největší ${r.stepMax}`;
  if (r.risersMin > r.risersMax)
    return `počet stupňů v rameni: nejméně ${r.risersMin} je víc než nejvýš ${r.risersMax}`;
  if (r.slopeMax <= 0 || r.slopeMax >= 90) return `sklon nejvýš ${r.slopeMax}° – má být mezi 0 a 90°`;
  return null;
}

export const STAIR_TYPE_COMMANDS = [stairTypeCreate, stairTypeUpdate, stairRulesUpdate] as const;
