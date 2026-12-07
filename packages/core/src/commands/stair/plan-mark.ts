// Příkazy úpravy půdorysné značky schodiště (K5b, doplněk E11): stair.setPlanMark posune zlom na stupeň,
// natočí ho, posune a otočí popis ramene, zamkne / odemkne; stair.resetPlanMark vrátí výchozí („obnovit
// výchozí“). Zamčenou úpravu nejde měnit ani vrátit (základ 16, 28) – nejdřív locked: false.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { stairGeometry } from '../../stair/geometry.ts';
import type { StairLabelEdit, StairPlanMark } from '../../stair/plan-mark.ts';
import type { Stair } from '../../stair/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, stairOf } from './shared.ts';

interface LabelIn {
  run: number;
  along?: number;
  across?: number;
  angle?: number;
}

interface SetParams {
  stairId: Id;
  breakStep?: number | null;
  breakAngle?: number | null;
  label?: LabelIn;
  locked?: boolean;
}

/** Zapíše úpravu; prázdné popisy i úplně prázdná úprava se nezapisují (dotaz pak vrací null). */
const put = (m: Model, s: Stair, next: StairPlanMark) => {
  const { planMark: _old, ...rest } = s;
  const { labels, ...plain } = next;
  const mark = labels && Object.keys(labels).length ? { ...plain, labels } : plain;
  const empty = Object.keys(mark).length === 0;
  return { model: { ...m, stairs: { ...m.stairs, [s.id]: empty ? rest : { ...rest, planMark: mark } } } };
};

const lockedFail = () =>
  fail('lock-violation', 'Úprava značky schodiště je zamčená – nejdřív stair.setPlanMark s locked: false');

/** Úprava s jedním polem změněným (null = smazat pole). */
function setField<K extends 'breakStep' | 'breakAngle'>(
  mark: StairPlanMark,
  key: K,
  v: number | null | undefined,
): StairPlanMark {
  if (v === undefined) return mark;
  const { [key]: _old, ...rest } = mark;
  return v === null ? rest : { ...rest, [key]: v };
}

function withLabel(m: Model, s: Stair, mark: StairPlanMark, l: LabelIn): StairPlanMark {
  const g = stairGeometry(m, s);
  if (typeof g === 'string') fail('invalid', g);
  if (!g.layout.runs[l.run]) fail('invalid-params', `Rameno ${l.run} neexistuje (ramena od 0, stair.get)`);
  const old: StairLabelEdit = mark.labels?.[String(l.run)] ?? { along: 0, across: 0, angle: 0 };
  const next = { along: l.along ?? old.along, across: l.across ?? old.across, angle: l.angle ?? old.angle };
  return { ...mark, labels: { ...mark.labels, [String(l.run)]: next } };
}

function checkStep(m: Model, s: Stair, n: number | null | undefined) {
  if (n === undefined || n === null) return;
  const g = stairGeometry(m, s);
  if (typeof g === 'string') fail('invalid', g);
  if (!g.layout.treads.some((t) => t.number === n))
    fail('invalid-params', `Stupeň ${n} nemá nášlap ve schodišti – zlom jde jen na stupeň (stair.get)`);
}

export const stairSetPlanMark = defineCommand<SetParams>({
  name: 'stair.setPlanMark',
  label: 'Upravit značku schodiště',
  description:
    'Ruční úprava půdorysné značky schodiště stairId (E11): breakStep = zlom na stupni č. (od nástupu; null = ' +
    'podle roviny řezu pohledu), breakAngle = natočení zlomu k ose ramene (°, null = z typu), label = posun ' +
    'a natočení popisu ramene run (along ve směru výstupu, across vlevo, mm; angle °). locked zamkne / ' +
    'odemkne – zamčenou úpravu nejde měnit ani vrátit. Úprava jde se schodištěm. Příklad: {stairId, ' +
    'breakStep: 7, label: {run: 0, across: 300}}.',
  group: GROUP,
  params: S.object(
    {
      stairId: S.id,
      breakStep: {
        oneOf: [{ type: 'integer', minimum: 1, description: 'zlom na stupni č.' }, { type: 'null' }],
      },
      breakAngle: { oneOf: [S.number('natočení zlomu k ose ramene (°)'), { type: 'null' }] },
      label: S.object(
        {
          run: { type: 'integer', minimum: 0, description: 'rameno od 0 (popis za celé schodiště = 0)' },
          along: S.number('posun ve směru výstupní čáry (mm)'),
          across: S.number('posun kolmo, kladně vlevo (mm)'),
          angle: S.number('natočení navíc (°)'),
        },
        ['run'],
      ),
      locked: { type: 'boolean', description: 'zámek úpravy' },
    },
    ['stairId'],
  ),
  run(model, p) {
    const s = stairOf(model, p.stairId);
    const old = s.planMark ?? {};
    const edits = p.breakStep !== undefined || p.breakAngle !== undefined || p.label !== undefined;
    // Odemknout a upravit jedním voláním nejde – zámek se ruší zvlášť (základ 16, kontrola K5b).
    if (old.locked && edits) lockedFail();
    checkStep(model, s, p.breakStep);
    let mark = setField(setField(old, 'breakStep', p.breakStep), 'breakAngle', p.breakAngle);
    if (p.label) mark = withLabel(model, s, mark, p.label);
    if (p.locked !== undefined) {
      const { locked: _l, ...rest } = mark;
      mark = p.locked ? { ...rest, locked: true } : rest;
    }
    return put(model, s, mark);
  },
});

export const stairResetPlanMark = defineCommand<{ stairId: Id; part?: 'all' | 'break' | 'labels' }>({
  name: 'stair.resetPlanMark',
  label: 'Obnovit výchozí značku schodiště',
  description:
    'Vrátí výchozí zlom a popis schodiště stairId (smaže ruční úpravu z stair.setPlanMark): part = all ' +
    '(výchozí), break (jen zlom), labels (jen popisy). Zamčenou úpravu odmítne.',
  group: GROUP,
  params: S.object(
    { stairId: S.id, part: { type: 'string', enum: ['all', 'break', 'labels'], description: 'co vrátit' } },
    ['stairId'],
  ),
  run(model, p) {
    const s = stairOf(model, p.stairId);
    const old = s.planMark;
    if (!old) return { model };
    if (old.locked) lockedFail();
    const part = p.part ?? 'all';
    if (part === 'all') return put(model, s, {});
    const { breakStep: _s, breakAngle: _a, labels, ...rest } = old;
    return put(model, s, part === 'break' ? { ...rest, ...(labels && { labels }) } : { ...old, labels: {} });
  },
});
