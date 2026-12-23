// Příkaz stair.setStep (navrh-schodiste-2 část 3; K1a úroveň a hrana, K3 obrys): výjimka jednoho stupně –
// úroveň nášlapu (zaměřené stávající schodiště), připíchnutá přední hrana a vlastní obrys stupnice (atyp):
// zadané body, tvar z 2D kresby (shapeId – AI tvar nepřekresluje, ukázka U4), nebo rozšíření a zaoblení
// obrysu z kostry (nástupní stupeň). Zámek: obrys zůstane, kde je nakreslený; bez zámku jde se stupněm.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { StairStepOverride } from '../../stair/footprint.ts';
import { stairGeometry } from '../../stair/geometry.ts';
import type { SkeletonStep } from '../../stair/skeleton-types.ts';
import { ccwOutline, extendOutline, outlineError, type StepExtend } from '../../stair/step-outline.ts';
import { draftOutline } from '../../stair/step-shape.ts';
import type { Stair } from '../../stair/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { write } from './division.ts';
import { GROUP, stairOf } from './shared.ts';

interface StepParams {
  stairId: Id;
  step: number;
  level?: number | null;
  riserLine?: Vec2[] | null;
  outline?: Vec2[] | null;
  shapeId?: Id;
  extend?: StepExtend;
  round?: number;
  lock?: boolean;
}

const EMPTY: StairStepOverride = { level: null, riserLine: null };

/** Pole rozšíření obrysu stupně (info box Atyp stupně – formulář z popisu parametrů, základ 15). */
export const STAIR_STEP_FIELDS = {
  left: S.number('rozšíření vlevo ve směru výstupu (mm)'),
  right: S.number('rozšíření vpravo ve směru výstupu (mm)'),
  front: S.number('rozšíření dopředu proti směru výstupu (mm)'),
  round: S.number('poloměr zaoblení předních rohů (mm)', { minimum: 0 }),
};

/** Chyba, když schodiště výšku `n` nemá (přední hranu má každá výška, i ta bez stupnice). */
function knownStep(m: Model, s: Stair, n: number): void {
  const g = stairGeometry(m, s);
  if (typeof g !== 'string' && !g.skeleton.steps.some((q) => q.number === n))
    unknownStep(n, g.skeleton.risers);
}

const unknownStep = (n: number, risers: number): never =>
  fail('invalid-params', `Stupeň ${n} neexistuje – schodiště má ${risers} výšek (stair.get)`);

/** Stupeň v kostře schodiště `s` (bez vlastního obrysu = `plain`), nebo chyba. */
function stepOf(m: Model, s: Stair, n: number, plain: boolean): SkeletonStep {
  const key = String(n);
  const o = s.steps[key];
  const x = plain && o ? { ...s, steps: { ...s.steps, [key]: { ...o, outline: null } } } : s;
  const g = stairGeometry(m, x);
  if (typeof g === 'string') fail('invalid', g);
  const st = g.skeleton.steps.find((q) => q.number === n);
  if (!st) return unknownStep(n, g.skeleton.risers);
  if (!st.outline)
    fail('invalid', `Stupeň ${n} nemá stupnici (nášlap je podesta nebo podlaha) – obrys nejde zadat`);
  return st;
}

/** Nový obrys z parametrů (body, tvar z kresby, nebo rozšíření obrysu z kostry); undefined = beze změny. */
function newOutline(m: Model, s: Stair, p: StepParams): Vec2[] | null | undefined {
  const given = [
    p.outline !== undefined,
    p.shapeId !== undefined,
    p.extend !== undefined || p.round !== undefined,
  ];
  if (given.filter(Boolean).length > 1)
    fail('invalid-params', 'Zadejte jen jedno z: outline, shapeId, nebo extend / round');
  if (p.outline === null) return null;
  let out: Vec2[] | undefined;
  if (p.outline) out = ccwOutline(p.outline);
  else if (p.shapeId !== undefined) {
    const r = draftOutline(m, p.shapeId);
    if (typeof r === 'string') fail(m.drafts[p.shapeId] ? 'invalid' : 'not-found', r);
    out = r;
  } else if (given[2]) {
    const base = stepOf(m, s, p.step, true);
    out = extendOutline(base.outline ?? [], base.front, p.extend ?? {}, p.round ?? 0);
  }
  if (!out) return undefined;
  const bad = outlineError(out);
  if (bad) fail('invalid-params', `Stupeň ${p.step}: ${bad}`);
  return out;
}

/** Výjimka stupně po úpravě obrysu (zámek, kotva u obrysu, který jde se stupněm). */
function withOutline(m: Model, s: Stair, p: StepParams, prev: StairStepOverride): StairStepOverride {
  const next = newOutline(m, s, p);
  if (next === null) return { level: prev.level, riserLine: prev.riserLine };
  if (next === undefined && (p.lock === undefined || !prev.outline)) return prev;
  // Obrys se uloží tam, kde je teď vidět; kotva = přední hrana stupně z kostry.
  const outline = next ?? stepOf(m, s, p.step, false).outline ?? [];
  const locked = p.lock ?? prev.locked ?? true;
  const anchor = locked ? null : stepOf(m, s, p.step, true).front;
  return {
    ...prev,
    outline,
    locked,
    anchor: anchor && [{ ...anchor[0] }, { ...anchor[1] }],
    shapeId: p.shapeId ?? (next ? null : (prev.shapeId ?? null)),
  };
}

export const stairSetStep = defineCommand<StepParams>({
  name: 'stair.setStep',
  label: 'Výjimka stupně',
  description:
    'Výjimka jednoho stupně schodiště stairId: step = číslo výšky od nástupu (stair.get › steps), level = ' +
    'úroveň nášlapu nad nástupem v mm (zaměřené stávající schodiště; ostatní výšky se rozdělí rovnoměrně mezi ' +
    'pevnými úrovněmi), riserLine = připíchnutá přední hrana stupně (dva body; v přímém i zabíhavém rameni). Vlastní ' +
    'obrys stupnice (atyp) – jedno z: outline (body v mm), shapeId (uzavřený tvar z 2D kresby – id z ' +
    'input.shapes; tvar nepřekresluj), extend {left, right, front} (rozšíření obrysu z kostry v mm vlevo / vpravo ' +
    've směru výstupu a dopředu) s round (poloměr zaoblení předních rohů). lock = zámek: true (výchozí) obrys ' +
    'zůstane, kde je nakreslený; false jde se stupněm při změně dělení. null hodnotu zruší (outline: null = obrys ' +
    'z kostry). Půdorys, 3D, řez a otvor ve stropě berou obrys stupně; norma jen upozorní. Příklady: {stairId, ' +
    'step: 1, extend: {left: 300, right: 300}, round: 280} · {stairId, step: 1, shapeId: "SHAPE_ID"}.',
  group: GROUP,
  examples: [
    { stairId: 'STAIR_ID', step: 1, extend: { left: 300, right: 300 }, round: 280 },
    { stairId: 'STAIR_ID', step: 1, shapeId: 'SHAPE_ID', lock: true },
    { stairId: 'STAIR_ID', step: 3, level: 540 },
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
      outline: {
        oneOf: [{ type: 'array', items: S.point, minItems: 3 }, { type: 'null' }],
        description: 'vlastní obrys stupnice v půdorysu (mm); null = obrys z kostry',
      },
      shapeId: { ...S.id, description: 'uzavřený tvar z 2D kresby (input.shapes) jako obrys stupnice' },
      extend: {
        ...S.object(
          { left: STAIR_STEP_FIELDS.left, right: STAIR_STEP_FIELDS.right, front: STAIR_STEP_FIELDS.front },
          [],
        ),
        description: 'rozšíření obrysu z kostry (záporně = zúžení)',
      },
      round: STAIR_STEP_FIELDS.round,
      lock: { type: 'boolean', description: 'zámek obrysu: true = zůstane na místě, false = jde se stupněm' },
    },
    ['stairId', 'step'],
  ),
  run(model, p) {
    const old = stairOf(model, p.stairId);
    if (p.riserLine) knownStep(model, old, p.step);
    const key = String(p.step);
    const prev: StairStepOverride = old.steps[key] ?? EMPTY;
    const line = p.riserLine === undefined ? prev.riserLine : p.riserLine;
    const next = withOutline(model, old, p, {
      ...prev,
      level: p.level === undefined ? prev.level : p.level,
      riserLine: line ? [{ ...(line[0] as Vec2) }, { ...(line[1] as Vec2) }] : null,
    });
    const { [key]: _gone, ...rest } = old.steps;
    const empty = next.level === null && next.riserLine === null && !next.outline;
    return write(model, { ...old, steps: empty ? rest : { ...rest, [key]: next } }, old);
  },
});
