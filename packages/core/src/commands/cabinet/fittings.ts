// Kování na dílcích skříně (navrh-editor-skrine 7.2 body 1–2, E4b): přidat, upravit a odebrat konzole, trny,
// háčky, věšákovou lištu a úchyt zrcadla; tabulka rozpětí polic projektu (hláška průhybu). Jeden krok Zpět.
import {
  FITTING_KINDS,
  nextFittingId,
  type CabinetFitting,
  type FittingKind,
} from '../../cabinet/fittings.ts';
import { SHELF_MATERIALS, type ShelfSpanRule } from '../../cabinet/spans.ts';
import { sharedFoam, withoutPattern } from '../../furniture-assembly/shared-upholstery.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkPart, withPart } from './fitting-part.ts';
import { checkLedKeys, LED_SCHEMA, mergedLed, type LedInput } from './led-fields.ts';
import { partSchema, type PartParam } from './part-type.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';
import {
  checkSide,
  checkUpholsteryKeys,
  mergedUpholstery,
  onFreeSide,
  onNewHost,
  UPHOLSTERY_SCHEMA,
} from './upholstery-fields.ts';
import type { UpholsteryInput } from './upholstery-fields.ts';
import { checkHost, checkRow } from './fitting-hosts.ts';

type Fields = Partial<
  Omit<CabinetFitting, 'id' | 'kind' | 'typeId' | keyof UpholsteryInput | keyof LedInput>
> &
  UpholsteryInput &
  LedInput & { part?: PartParam | null };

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
        'null = konzole L. Převezme hloubku police, počet a rozteč má jako konzole. Noha (foot): šablona s uložením leg, ' +
        'null = nožka; podnož (base): šablona s uložením tableBase, vždy. Čalounění: vzor s uložením ' +
        'upholstery (výchozí upholstery-plain) { template, params, materials }, jiný potah { typeId, materials }',
    ),
  ),
  x: orNull(
    S.number(
      'háček, lišta: x levého okraje první položky v soustavě skříně, na boku a příčce vzdálenost y od čela ' +
        '(null = na střed dílce); LED pásek: x bodu v přihrádce, ve které má vést (police, dno, strop, záda), null = po celé desce',
    ),
  ),
  z: orNull(
    S.number(
      'háček, lišta: výška osy od spodku skříně (null = ve ¾ výšky dílce); LED pásek na boku a zádech: výška bodu ' +
        'v přihrádce, ve které má vést, null = po celé desce',
    ),
  ),
  spacing: orNull(S.number('rozteč háčků (mm, osa – osa, výchozí 150)', { minimum: 20, maximum: 2000 })),
  length: orNull(S.number('délka věšákové lišty (mm, výchozí 600)', { minimum: 50, maximum: 5000 })),
  height: orNull(
    S.number('kolečka, nožky: výška pod dnem (mm, výchozí kolečko 75, nožka 100)', {
      minimum: 10,
      maximum: 1000,
    }),
  ),
  ...LED_SCHEMA,
  ...UPHOLSTERY_SCHEMA,
};
const KEYS = ['count', 'x', 'z', 'spacing', 'length', 'height'] as const;

/** Kování s novými hodnotami: null pole odebere (výchozí), čísla zaokrouhlí na mm. */
function merged(c: Cabinet, f: CabinetFitting, p: Fields & Record<string, unknown>): CabinetFitting {
  const out: Record<string, unknown> = {
    ...{ id: f.id, kind: f.kind, host: p.host ?? f.host },
    ...(f.typeId && { typeId: f.typeId }),
  };
  if (f.kind === 'upholstery') return { ...out, ...mergedUpholstery(f, p) } as unknown as CabinetFitting;
  for (const k of KEYS) {
    const v = p[k] === undefined ? f[k] : p[k];
    if (typeof v === 'number') out[k] = Math.round(v);
  }
  if (f.inset) out.inset = f.inset;
  const side = p.side === undefined ? f.side : p.side;
  if (side) out.side = side;
  const host = c.boards.find((b) => b.id === out.host);
  Object.assign(out, mergedLed(f, p, host));
  return out as unknown as CabinetFitting;
}

function checkFace(c: ReturnType<typeof cabinetOf>, f: CabinetFitting): void {
  const b = c.boards.find((x) => x.id === f.host);
  if (b) checkSide(b, f);
}

export const cabinetAddFitting = defineCommand<Fields & { cabinetId: Id; kind: FittingKind; host: string }>({
  name: 'cabinet.addFitting',
  label: 'Přidat kování',
  description:
    'Přidá kování na dílec host skříně cabinetId: kind bracket = konzole police (2 ks, další od rozpětí ' +
    '800 mm, 100 mm od konců), pin = skryté kování plovoucí police (trny), hook = háčky v řadě (count, ' +
    'spacing, x, z), hangerRail = věšáková lišta (length, x, z), mirrorClip = úchyty zrcadla (host = ' +
    'zrcadlo, count 2 / 4 / 6), caster = kolečka (pojízdný kontejner) a foot = nožky pod dno (host = dno, ' +
    'count 4 v rozích / 6, height výška). side = strana desky: háčky na bok skříně, příčku nebo záda z obou stran ' +
    '(pravý bok zvenku side right, levý zvenku left). Kování se kreslí jako malá tělesa a v legendě je řádek kování; vrací id ' +
    'kování v cabinet.parts › fittings. part = konzole vlastního tvaru z 3D předmětu (cabinet.partTemplates). ' +
    'upholstery = čalounění na ploše desky host (sedák, opěrák, čelo postele, dvířka, stěnový panel): part = ' +
    'vzor, side = strana desky, inset = odsazení od hran, cols × rows polí se spárou gap, thickness = pěna, ' +
    'params = míry vzoru; plochu převezme od desky a změní se s ní. led = LED pásek v Al profilu na desce (police, ' +
    'dno, strop, bok): délku má podle desky bez ends na koncích, vede podél hrany edge ve vzdálenosti offset, side = ' +
    'strana (výchozí pod policí, z boku dovnitř), recessed = zapuštěný; na desce přes víc přihrádek x (na boku z) = bod ' +
    'v přihrádce, jen v ní pak vede; do legendy elektro nepatří. foot s part = ' +
    'nohy vlastního tvaru, base s part = podnož pod dnem (count 1 nebo 2); celou skříň na ně postaví cabinet.setUnderside.',
  group: GROUP,
  examples: [
    { cabinetId: '<id skříně>', kind: 'hook', host: 'd1', count: 4, spacing: 150, z: 1300 },
    { cabinetId: '<id skříně>', kind: 'hook', host: '<id pravého boku>', side: 'right', count: 3, z: 1500 },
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
    { cabinetId: '<id skříně>', kind: 'led', host: '<id police>', offset: 25 },
    { cabinetId: '<id skříně>', kind: 'caster', host: '<id dna>', count: 4, height: 75 },
  ],
  params: S.object(
    {
      cabinetId: S.id,
      kind: S.enumOf(
        FITTING_KINDS.filter((k) => k !== 'graphic'),
        'druh kování (grafiku přidá cabinet.addGraphic)',
      ),
      ...FIELDS,
    },
    ['cabinetId', 'kind', 'host'],
  ),
  run(model, { cabinetId, kind, part, ...p }, ctx) {
    const c = cabinetOf(model, cabinetId);
    checkHost(c, kind, p.host);
    checkUpholsteryKeys(kind, p);
    checkLedKeys(kind, p);
    const f = onFreeSide(c, merged(c, { id: nextFittingId(c.fittings), kind, host: p.host }, p));
    checkFace(c, f);
    checkRow(c, f, p);
    const got = withPart(model, ctx, f, part);
    checkPart(got.model, c, got.fitting, p.params);
    return { model: putCabinet(got.model, { ...c, fittings: [...(c.fittings ?? []), got.fitting] }) };
  },
});

export const cabinetUpdateFitting = defineCommand<Fields & { cabinetId: Id; fittingId: string }>({
  name: 'cabinet.updateFitting',
  label: 'Upravit kování',
  description:
    'Změní kování fittingId skříně cabinetId: hostitelský dílec, stranu desky side, počet, polohu x / z, rozteč háčků nebo ' +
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
    if (f.kind === 'graphic') fail('invalid', 'Grafiku na dílci mění příkaz cabinet.updateGraphic');
    checkHost(c, f.kind, p.host);
    checkUpholsteryKeys(f.kind, p);
    checkLedKeys(f.kind, p);
    const next = onNewHost(
      c,
      merged(c, f, p),
      p,
      c.boards.find((b) => b.id === f.host),
    );
    if (p.side || p.host) checkFace(c, next);
    checkRow(c, next, p);
    const got = withPart(model, ctx, next, part);
    if (part || p.host || f.kind !== 'bracket') checkPart(got.model, c, got.fitting, p.params);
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
