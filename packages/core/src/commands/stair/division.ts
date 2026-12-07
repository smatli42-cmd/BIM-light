// Příkazy dělení stupňů (navrh-schodiste-2 část 2.4 a 3, etapa K1a): stair.setDivision = pravidla (počet výšek,
// b, napojení nahoře, výstupní čára) a špendlíky (počet výšek ramene, výška podesty); stair.setStep = výjimka
// jednoho stupně (úroveň nášlapu – zaměřené stávající schodiště – a připíchnutá přední hrana; obrys až K3).
// Špendlíky platí vždy; norma jen upozorňuje (rozhodnutí C2). Špendlík, který nejde dodržet, příkaz odmítne.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { stairGeometry } from '../../stair/geometry.ts';
import type { StairStepOverride, StairZone } from '../../stair/footprint.ts';
import type { Stair } from '../../stair/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { DIVISION_FIELDS, divisionFrom, STAIR_PIN_FIELDS, type DivisionFields } from './intent.ts';
import { checkStair, GROUP, stairOf } from './shared.ts';

interface DivisionParams extends DivisionFields {
  stairId: Id;
  flightRisers?: { flight: number; risers: number | null }[];
  landingLevels?: { landing: number; level: number | null }[];
}

/** Zóny se špendlíky: rameno k (od 1) a podesta k = podesty nad ramenem k. */
function withPins(zones: readonly StairZone[], p: DivisionParams): StairZone[] {
  const out = [...zones];
  const flights = out.flatMap((z, i) => (z.kind === 'flight' ? [i] : []));
  for (const x of p.flightRisers ?? []) {
    const i = flights[x.flight - 1] ?? fail('invalid-params', `Rameno ${x.flight} neexistuje`);
    out[i] = { ...(out[i] as StairZone & { kind: 'flight' }), risers: x.risers };
  }
  for (const x of p.landingLevels ?? []) {
    const from = flights[x.landing - 1];
    const to = flights[x.landing];
    if (from === undefined || to === undefined) fail('invalid-params', `Podesta ${x.landing} neexistuje`);
    const group = out.flatMap((z, i) => (i > from && i < to && z.kind === 'landing' ? [i] : []));
    if (!group.length) fail('invalid-params', `Mezi rameny ${x.landing} a ${x.landing + 1} není podesta`);
    group.forEach((i, k) => {
      out[i] = { ...(out[i] as StairZone & { kind: 'landing' }), level: k === 0 ? x.level : null };
    });
  }
  return out;
}

/** Zapíše schodiště; špendlík, který kostra nedodržela, odmítne s vysvětlením. */
function write(model: Model, s: Stair, before: Stair) {
  const next = checkStair(model, s);
  const notes = (x: Stair) => {
    const g = stairGeometry(model, x);
    return typeof g === 'string' ? [] : g.skeleton.notes.map((n) => n.text);
  };
  const old = new Set(notes(before));
  const fresh = notes(next).filter((t) => !old.has(t));
  if (fresh.length) fail('invalid', fresh.join('; '));
  return { model: { ...model, stairs: { ...model.stairs, [s.id]: next } } };
}

export const stairSetDivision = defineCommand<DivisionParams>({
  name: 'stair.setDivision',
  label: 'Dělení stupňů',
  description:
    '„Rozděl stupně“: pravidla dělení schodiště stairId a špendlíky. risers = počet výšek celkem ("auto" = ' +
    'podle typu), going = šířka stupně b ("fit" = stupně vyplní zónu), top = napojení nahoře, walkline = ' +
    'poloha výstupní čáry; flightRisers = špendlík počtu výšek ramene (flight od 1; null zruší), ' +
    'landingLevels = špendlík výšky podesty nad nástupem v mm (landing k = podesta nad ramenem k; null ' +
    'zruší). Výšky se mezi ramena rozdělí podle délek zón, součet ramen = celkem; mezi připíchnutými ' +
    'úrovněmi je h stejné. Stopa se nemění – co nevyjde (2h + b, různé b nebo h ramen), vrátí stair.check ' +
    's opravami. Příklady: {stairId, risers: 17} · {stairId, flightRisers: [{flight: 1, risers: 10}]} · ' +
    '{stairId, landingLevels: [{landing: 1, level: 1400}]}.',
  group: GROUP,
  examples: [
    { stairId: 'STAIR_ID', risers: 17 },
    { stairId: 'STAIR_ID', flightRisers: [{ flight: 1, risers: 10 }] },
    { stairId: 'STAIR_ID', walkline: { from: 'right', offset: 300 } },
  ],
  params: S.object(
    {
      stairId: S.id,
      ...DIVISION_FIELDS,
      flightRisers: {
        type: 'array',
        description: 'špendlíky počtu výšek po ramenech',
        items: S.object(
          {
            flight: { type: 'integer', minimum: 1, description: 'rameno od 1' },
            risers: STAIR_PIN_FIELDS.risers,
          },
          ['flight', 'risers'],
        ),
      },
      landingLevels: {
        type: 'array',
        description: 'špendlíky výšek podest',
        items: S.object(
          {
            landing: { type: 'integer', minimum: 1, description: 'podesta od 1 (nad ramenem téhož čísla)' },
            level: STAIR_PIN_FIELDS.level,
          },
          ['landing', 'level'],
        ),
      },
    },
    ['stairId'],
  ),
  run(model, p) {
    const old = stairOf(model, p.stairId);
    return write(
      model,
      { ...old, division: divisionFrom(p, old.division), footprint: withPins(old.footprint, p) },
      old,
    );
  },
});

interface StepParams {
  stairId: Id;
  step: number;
  level?: number | null;
  riserLine?: Vec2[] | null;
}

export const stairSetStep = defineCommand<StepParams>({
  name: 'stair.setStep',
  label: 'Výjimka stupně',
  description:
    'Výjimka jednoho stupně schodiště stairId: step = číslo výšky od nástupu (stair.get › steps), level = ' +
    'úroveň nášlapu nad nástupem v mm (zaměřené stávající schodiště; ostatní výšky se rozdělí rovnoměrně mezi ' +
    'pevnými úrovněmi), riserLine = připíchnutá přední hrana stupně (dva body; jen v přímém rameni – stupně ' +
    'se rozdělí rovnoměrně mezi pevnými hranami). null hodnotu zruší. Norma jen upozorní (sada pravidel ' +
    '„Stávající schodiště“ nehlásí nic). Příklad: {stairId, step: 3, level: 540}.',
  group: GROUP,
  examples: [
    { stairId: 'STAIR_ID', step: 1, level: 190 },
    { stairId: 'STAIR_ID', step: 1, level: null },
  ],
  params: S.object(
    {
      stairId: S.id,
      step: { type: 'integer', minimum: 1, description: 'číslo výšky od nástupu' },
      level: { oneOf: [S.number('úroveň nášlapu nad nástupem (mm)'), { type: 'null' }] },
      riserLine: {
        oneOf: [{ type: 'array', items: S.point, minItems: 2, maxItems: 2 }, { type: 'null' }],
        description: 'přední hrana stupně: dva body napříč ramenem',
      },
    },
    ['stairId', 'step'],
  ),
  run(model, p) {
    const old = stairOf(model, p.stairId);
    const key = String(p.step);
    const prev: StepOverride = old.steps[key] ?? { level: null, riserLine: null };
    const line = p.riserLine === undefined ? prev.riserLine : p.riserLine;
    const next: StepOverride = {
      level: p.level === undefined ? prev.level : p.level,
      riserLine: line ? [{ ...(line[0] as Vec2) }, { ...(line[1] as Vec2) }] : null,
    };
    const { [key]: _gone, ...rest } = old.steps;
    const steps = next.level === null && next.riserLine === null ? rest : { ...rest, [key]: next };
    return write(model, { ...old, steps }, old);
  },
});

type StepOverride = StairStepOverride;
