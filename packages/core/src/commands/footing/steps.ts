// Odskoky základové spáry pasu (návrh základů 3.6): přidat, upravit, odebrat. Výška jde po modulu bednění typu.
import { stepChoices, stepModule, stepRange, withAlong } from '../../footing/along.ts';
import { solvedFooting, type FootingSolved } from '../../footing/foundation.ts';
import type { FootingStep } from '../../footing/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkDepth, footingOf, GROUP, notesOf, putFootings } from './shared.ts';

/** Pas k úpravě po délce; patka odskoky ani prostupy nemá. */
export function stripOf(m: Model, id: Id): FootingSolved {
  const f = footingOf(m, id);
  const s = solvedFooting(m, id) ?? fail('not-found', `Pas ${id} nemá stěnu, pod kterou stojí`);
  if (s.pad) fail('invalid', 'Odskoky a prostupy má jen pas, ne patka');
  return { ...s, footing: f };
}

const mm = (v: number) => String(Math.round(v)).replace('-', '−');

/** `keep` = výška se nemění: po sloučení pasů nebo změně typu na modul vyjít nemusí. */
function checkStep(m: Model, s: FootingSolved, step: FootingStep, keep = false): void {
  if (!step.drop) fail('invalid', 'Výška odskoku nesmí být 0; odskok odebere footing.removeStep');
  const choices = keep ? [] : stepChoices(s.type, step.drop);
  if (choices.length)
    fail(
      'invalid',
      `Odskok ${mm(step.drop)} mm nevyjde na celé tvárnice (modul ${stepModule(s.type)}). Použij ${choices.map(mm).join(' nebo ')}.`,
    );
  const range = stepRange(m, s);
  if (range && (step.at < range[0] || step.at > range[1]))
    fail('invalid', `Odskok musí ležet ${range[0]} až ${range[1]} mm od začátku pasu`);
  if (s.footing.steps?.some((x) => x.id !== step.id && Math.abs(x.at - step.at) < 1))
    fail('invalid', `Ve vzdálenosti ${mm(step.at)} mm už odskok je`);
}

/** Model s odskoky pasu; spára musí všude zůstat pod horním lícem. */
function withSteps(m: Model, s: FootingSolved, steps: readonly FootingStep[]) {
  const out = putFootings(m, [withAlong(s.footing, steps, s.footing.openings ?? [])]);
  return { model: checkDepth(out, [s.footing.id]), notes: notesOf(out, [s.footing.id]) };
}

const stepOf = (s: FootingSolved, id: Id): FootingStep =>
  s.footing.steps?.find((x) => x.id === id) ?? fail('not-found', `Odskok ${id} pas nemá`);

const FOOTING_ID = { type: 'string' as const, description: 'pas (foundation.list)' };
const STEP_ID = { type: 'string' as const, description: 'odskok (foundation.list, steps)' };
const AT = S.number('vzdálenost od začátku pasu (mm)', { minimum: 0 });
const DROP = S.number('o kolik je spára za odskokem níž (mm, záporně výš), násobek modulu bednění', {
  minimum: -10000,
  maximum: 10000,
});

export const footingAddStep = defineCommand<{ footingId: Id; at: number; drop: number }>({
  name: 'footing.addStep',
  label: 'Přidat odskok',
  description:
    'Přidá pasu odskok základové spáry (svah, sklep vedle): at = vzdálenost od začátku pasu (vnější konec, začátek stěny), ' +
    'drop = o kolik je spára dál níž. Horní líc zůstává, dorovná ho bednění, proto drop jde po jeho modulu (250). Beton se ' +
    'v odskoku překryje podle typu nebo footing.update stepOverlap. Odskoky, úseky a spáry čti ve foundation.list.',
  group: GROUP,
  examples: [{ footingId: 'FOOTING_ID', at: 1600, drop: 500 }],
  params: S.object({ footingId: FOOTING_ID, at: AT, drop: DROP }, ['footingId', 'at', 'drop']),
  run(model, p, ctx) {
    const s = stripOf(model, p.footingId);
    const step = { id: ctx.newId(), at: p.at, drop: p.drop };
    checkStep(model, s, step);
    return { ...withSteps(model, s, [...(s.footing.steps ?? []), step]), created: [step.id] };
  },
});

export const footingUpdateStep = defineCommand<{ footingId: Id; stepId: Id; at?: number; drop?: number }>({
  name: 'footing.updateStep',
  label: 'Upravit odskok',
  description: 'Změní vzdálenost odskoku od začátku pasu nebo jeho výšku (násobek modulu bednění).',
  group: GROUP,
  examples: [{ footingId: 'FOOTING_ID', stepId: 'STEP_ID', at: 1800 }],
  params: S.object({ footingId: FOOTING_ID, stepId: STEP_ID, at: AT, drop: DROP }, ['footingId', 'stepId']),
  run(model, p) {
    const s = stripOf(model, p.footingId);
    const old = stepOf(s, p.stepId);
    const step = { ...old, at: p.at ?? old.at, drop: p.drop ?? old.drop };
    checkStep(model, s, step, step.drop === old.drop);
    return withSteps(
      model,
      s,
      (s.footing.steps ?? []).map((x) => (x.id === step.id ? step : x)),
    );
  },
});

export const footingRemoveStep = defineCommand<{ footingId: Id; stepId: Id }>({
  name: 'footing.removeStep',
  label: 'Odebrat odskok',
  description: 'Odebere odskok pasu; spára za ním se vrátí na úroveň před ním a další odskoky zůstanou.',
  group: GROUP,
  params: S.object({ footingId: FOOTING_ID, stepId: STEP_ID }, ['footingId', 'stepId']),
  run(model, p) {
    const s = stripOf(model, p.footingId);
    const gone = stepOf(s, p.stepId);
    return withSteps(
      model,
      s,
      (s.footing.steps ?? []).filter((x) => x !== gone),
    );
  },
});
