// Kování na dílcích skříně (navrh-editor-skrine 7.2 body 1–2, E4b): přidat, upravit a odebrat konzole, trny,
// háčky, věšákovou lištu a úchyt zrcadla; tabulka rozpětí polic projektu (hláška průhybu). Jeden krok Zpět.
import {
  FITTING_KINDS,
  FITTING_NAMES,
  nextFittingId,
  type CabinetFitting,
  type FittingKind,
} from '../../cabinet/fittings.ts';
import { fittingProblem } from '../../cabinet/custom-parts.ts';
import { SHELF_MATERIALS, type ShelfSpanRule } from '../../cabinet/spans.ts';
import type { Board } from '../../cabinet/types.ts';
import { sharedFoam, withoutPattern } from '../../furniture-assembly/shared-upholstery.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { partSchema, partTypeFor, type PartParam } from './part-type.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';
import {
  checkSide,
  checkUpholsteryKeys,
  mergedUpholstery,
  onFreeSide,
  UPHOLSTERY_SCHEMA,
} from './upholstery-fields.ts';
import { withPattern } from './upholstery-pattern.ts';
import type { UpholsteryInput } from './upholstery-fields.ts';

type Fields = Partial<Omit<CabinetFitting, 'id' | 'kind' | 'typeId' | keyof UpholsteryInput>> &
  UpholsteryInput & { part?: PartParam | null };

const orNull = (x: JsonSchema): JsonSchema => ({ oneOf: [x, { type: 'null' }] });
const FIELDS: Record<string, JsonSchema> = {
  host: { type: 'string', description: 'id dílce, na kterém kování je (police, obkladová deska, zrcadlo)' },
  count: orNull(
    S.number(
      'počet: konzole / trny (null = podle rozpětí, 2 + další od 800 mm), háčky v řadě, úchyty zrcadla',
      {
        minimum: 1,
        maximum: 50,
      },
    ),
  ),
  part: orNull(
    partSchema(
      'konzole: vlastní podpěra ze šablony s uložením shelfSupport { typeId } nebo { template, params }; ' +
        'null = konzole L. Převezme hloubku police, počet a rozteč má jako konzole. Čalounění: vzor s uložením ' +
        'upholstery (výchozí upholstery-plain) { template, params, materials }, jiný potah { typeId, materials }',
    ),
  ),
  x: orNull(
    S.number('háček, lišta: x levého okraje první položky v soustavě skříně (null = na střed dílce)'),
  ),
  z: orNull(S.number('háček, lišta: výška osy od spodku skříně (null = ve ¾ výšky dílce)')),
  spacing: orNull(S.number('háčky: rozteč os (mm, výchozí 150)', { minimum: 20, maximum: 2000 })),
  length: orNull(S.number('věšáková lišta: délka (mm, výchozí 600)', { minimum: 50, maximum: 5000 })),
  height: orNull(
    S.number('kolečka, nožky: výška pod dnem (mm, výchozí kolečko 75, nožka 100)', {
      minimum: 10,
      maximum: 1000,
    }),
  ),
  ...UPHOLSTERY_SCHEMA,
};
const KEYS = ['count', 'x', 'z', 'spacing', 'length', 'height'] as const;

/** Podpěra nebo čalounění, které na dílec nejde, se nezaloží – jinak by čnělo do vzduchu bez hlášky. */
function checkPart(m: Model, c: ReturnType<typeof cabinetOf>, f: CabinetFitting): void {
  const why = fittingProblem(m, c, f);
  if (why) fail('invalid', why);
}

/** Typ podpěry ze vstupu (null = konzole L, bez pole = dosavadní); model s případným novým typem. */
function withPart(model: Model, ctx: CommandContext, f: CabinetFitting, part: PartParam | null | undefined) {
  if (f.kind === 'upholstery') return withPattern(model, ctx, f, part);
  const { typeId: _old, ...plain } = f;
  if (part === undefined) return { model, fitting: f };
  if (part === null) return { model, fitting: plain };
  if (f.kind !== 'bracket')
    fail('invalid-params', 'part: vlastní tvar má jen konzole police (bracket) a čalounění (upholstery)');
  const got = partTypeFor(model, ctx, 'shelfSupport', part, 'part');
  return { model: got.model, fitting: { ...plain, typeId: got.typeId } };
}

/** Kování s novými hodnotami: null pole odebere (výchozí), čísla zaokrouhlí na mm. */
function merged(f: CabinetFitting, p: Fields & Record<string, unknown>): CabinetFitting {
  const out: Record<string, unknown> = {
    ...{ id: f.id, kind: f.kind, host: p.host ?? f.host },
    ...(f.typeId && { typeId: f.typeId }),
  };
  if (f.kind === 'upholstery') return { ...out, ...mergedUpholstery(f, p) } as unknown as CabinetFitting;
  for (const k of KEYS) {
    const v = p[k] === undefined ? f[k] : p[k];
    if (typeof v === 'number') out[k] = Math.round(v);
  }
  return out as unknown as CabinetFitting;
}

const HOSTS: Record<FittingKind, [(b: Board) => boolean, string]> = {
  bracket: [(b) => b.orientation === 'flat', 'vodorovnou polici'],
  pin: [(b) => b.orientation === 'flat', 'vodorovnou polici'],
  hook: [(b) => b.orientation === 'front', 'svislou desku po čele (obkladová deska, záda)'],
  hangerRail: [(b) => b.orientation === 'front', 'svislou desku po čele (obkladová deska, záda)'],
  mirrorClip: [(b) => b.role === 'mirror', 'zrcadlo'],
  caster: [(b) => b.orientation === 'flat', 'vodorovnou desku (dno)'],
  foot: [(b) => b.orientation === 'flat', 'vodorovnou desku (dno)'],
  upholstery: [(b) => b.role !== 'glass' && b.role !== 'mirror', 'desku (ne na sklo ani zrcadlo)'],
};

/** Hostitel musí existovat a sedět k druhu kování (konzole na polici, háček na desku, úchyt na zrcadlo). */
function checkHost(c: ReturnType<typeof cabinetOf>, kind: FittingKind, host: string | undefined): void {
  if (host === undefined) return;
  const b = c.boards.find((x) => x.id === host) ?? fail('not-found', `Dílec ${host} ve skříni není`);
  const [ok, what] = HOSTS[kind];
  if (!ok(b)) fail('invalid', `${FITTING_NAMES[kind]} patří na ${what}, dílec ${b.name} to není`);
}

function checkFace(c: ReturnType<typeof cabinetOf>, f: CabinetFitting): void {
  const b = f.kind === 'upholstery' && c.boards.find((x) => x.id === f.host);
  if (b) checkSide(b, f.side);
}

export const cabinetAddFitting = defineCommand<Fields & { cabinetId: Id; kind: FittingKind; host: string }>({
  name: 'cabinet.addFitting',
  label: 'Přidat kování',
  description:
    'Přidá kování na dílec host skříně cabinetId: kind bracket = konzole police (2 ks, další od rozpětí ' +
    '800 mm, 100 mm od konců), pin = skryté kování plovoucí police (trny), hook = háčky v řadě (count, ' +
    'spacing, x, z), hangerRail = věšáková lišta (length, x, z), mirrorClip = úchyty zrcadla (host = ' +
    'zrcadlo, count 2 / 4 / 6), caster = kolečka (pojízdný kontejner) a foot = nožky pod dno (host = dno, ' +
    'count 4 v rozích / 6, height výška). Kování se kreslí jako malá tělesa a v legendě je řádek kování; vrací id ' +
    'kování v cabinet.parts › fittings. part = konzole vlastního tvaru z 3D předmětu (cabinet.partTemplates). ' +
    'upholstery = čalounění na ploše desky host (sedák, opěrák, čelo postele, dvířka, stěnový panel): part = ' +
    'vzor, side = strana desky, inset = odsazení od hran, cols × rows polí se spárou gap, thickness = pěna, ' +
    'params = míry vzoru; plochu převezme od desky a změní se s ní.',
  group: GROUP,
  examples: [
    { cabinetId: '<id skříně>', kind: 'hook', host: 'd1', count: 4, spacing: 150, z: 1300 },
    { cabinetId: '<id skříně>', kind: 'bracket', host: 'd3' },
    {
      ...{
        cabinetId: '<id skříně>',
        kind: 'upholstery',
        host: 'd1',
        cols: 2,
        inset: { left: 20, right: 20 },
      },
      part: { template: 'upholstery-diamonds' },
    },
    { cabinetId: '<id skříně>', kind: 'caster', host: '<id dna>', count: 4, height: 75 },
  ],
  params: S.object({ cabinetId: S.id, kind: S.enumOf(FITTING_KINDS, 'druh kování'), ...FIELDS }, [
    'cabinetId',
    'kind',
    'host',
  ]),
  run(model, { cabinetId, kind, part, ...p }, ctx) {
    const c = cabinetOf(model, cabinetId);
    checkHost(c, kind, p.host);
    checkUpholsteryKeys(kind, p);
    const f = onFreeSide(c, merged({ id: nextFittingId(c.fittings), kind, host: p.host }, p));
    checkFace(c, f);
    const got = withPart(model, ctx, f, part);
    checkPart(got.model, c, got.fitting);
    return { model: putCabinet(got.model, { ...c, fittings: [...(c.fittings ?? []), got.fitting] }) };
  },
});

export const cabinetUpdateFitting = defineCommand<Fields & { cabinetId: Id; fittingId: string }>({
  name: 'cabinet.updateFitting',
  label: 'Upravit kování',
  description:
    'Změní kování fittingId skříně cabinetId: hostitelský dílec, počet, polohu x / z, rozteč háčků nebo ' +
    'délku lišty; null = výchozí hodnota (konzole podle rozpětí, háček na střed dílce). part = tvar konzole ' +
    'z vlastní šablony podpěry police (cabinet.partTemplates), null = zpět konzole L. Čalounění: vzor, potah, ' +
    'strana, odsazení, pole a míry jako u cabinet.addFitting; nový vzor si potah a pěnu nechá.',
  group: GROUP,
  params: S.object(
    { cabinetId: S.id, fittingId: { type: 'string', description: 'id kování (k1…)' }, ...FIELDS },
    ['cabinetId', 'fittingId'],
  ),
  run(model, { cabinetId, fittingId, part, ...p }, ctx) {
    const c = cabinetOf(model, cabinetId);
    const f =
      c.fittings?.find((x) => x.id === fittingId) ?? fail('not-found', `Kování ${fittingId} ve skříni není`);
    checkHost(c, f.kind, p.host);
    checkUpholsteryKeys(f.kind, p);
    const next = merged(f, p);
    if (p.side || p.host) checkFace(c, next);
    const got = withPart(model, ctx, next, part);
    if (part || p.host || f.kind === 'upholstery') checkPart(got.model, c, got.fitting);
    const fittings = (c.fittings ?? []).map((x) => (x.id === fittingId ? got.fitting : x));
    return { model: putCabinet(got.model, sharedFoam({ ...c, fittings }, got.fitting)) };
  },
});

export const cabinetRemoveFitting = defineCommand<{ cabinetId: Id; fittingIds: string[] }>({
  name: 'cabinet.removeFitting',
  label: 'Odebrat kování',
  description: 'Odebere kování fittingIds ze skříně cabinetId.',
  group: GROUP,
  params: S.object(
    { cabinetId: S.id, fittingIds: { type: 'array', items: { type: 'string' }, minItems: 1 } },
    ['cabinetId', 'fittingIds'],
  ),
  run(model, { cabinetId, fittingIds }) {
    const c = cabinetOf(model, cabinetId);
    const gone = new Set(fittingIds);
    for (const id of gone)
      if (!c.fittings?.some((f) => f.id === id)) fail('not-found', `Kování ${id} ve skříni není`);
    return { model: putCabinet(model, withoutPattern(c, gone)) };
  },
});

export const cabinetSetShelfSpans = defineCommand<{ rules: ShelfSpanRule[] | null }>({
  name: 'cabinet.setShelfSpans',
  label: 'Tabulka rozpětí polic',
  description:
    'Nastaví tabulku rozpětí polic projektu (hláška průhybu, dotaz cabinet.shelfSpans): řádky material ' +
    '(dtd, mdf, solid = masiv, glass = sklo), thickness (mm) a maxSpan = největší rozpětí mezi podporami ' +
    '(mm). Police vezme řádek svého materiálu s největší tloušťkou do své tloušťky. null = výchozí tabulka ' +
    '(DTD 18: 800, DTD 25: 1000, MDF 19: 750, masiv 20: 900, sklo 8: 600).',
  group: GROUP,
  params: S.object(
    {
      rules: {
        oneOf: [
          {
            type: 'array',
            items: S.object(
              {
                material: S.enumOf(SHELF_MATERIALS, 'materiál police'),
                thickness: S.number('tloušťka (mm)', { minimum: 1 }),
                maxSpan: S.number('největší rozpětí (mm)', { minimum: 50 }),
              },
              ['material', 'thickness', 'maxSpan'],
            ),
          },
          { type: 'null' },
        ],
      },
    },
    ['rules'],
  ),
  run(model, { rules }) {
    const { shelfSpans: _s, ...project } = model.project;
    return { model: { ...model, project: rules ? { ...project, shelfSpans: rules } : project } };
  },
});
