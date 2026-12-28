// Varování kontroly pro rozhraní: co se ukazuje, na co jde kliknout a červené značky v půdorysu základů (maketa K1).
// V půdorysu základů je kontrola po spuštění živá – oprava i Zpět hned změní seznam i kresbu.
import {
  FIXTURE_CHECKS,
  FOOTING_CHECKS,
  pickKeyOf,
  type CheckIssue,
  type FootingCheckKind,
  type Id,
  type Model,
} from '@bim-light/core';
import { flag } from '../flags.ts';
import { fixtureLimits } from './fixture-limits.ts';
import { selectIds } from './groups.ts';
import type { Session } from './session.ts';

export const isFootingIssue = (i: CheckIssue): boolean => FOOTING_CHECKS.includes(i.kind as FootingCheckKind);

/** Varování podlaží; základy první (jejich pořadí = čísla v půdorysu). */
export function storeyIssues(s: Session): CheckIssue[] {
  const r = s.editor.query('model.check', { storeyId: s.storeyId, fixtureLimits: fixtureLimits() });
  const hidden: readonly string[] = flag('zarizovaci-predmety') ? [] : FIXTURE_CHECKS;
  const all = (r.ok ? (r.data as CheckIssue[]) : []).filter((i) => !hidden.includes(i.kind));
  return [...all.filter(isFootingIssue), ...all.filter((i) => !isFootingIssue(i))];
}

/** Vybere dotčené prvky varování. */
export function pickIssue(s: Session, ids: readonly Id[]) {
  const found = ids.filter((id) => pickKeyOf(s.model, id));
  // Varování bez prvku k vybrání (typ, vrstva) dosavadní výběr nezruší.
  if (found.length) selectIds(s, found);
  s.changed();
}

interface Live {
  storeyId: Id;
  /** Varování pod myší v seznamu. */
  hover: number | null;
  /** Model, ze kterého je seznam spočítaný. */
  of?: Model;
  issues: CheckIssue[];
}
const live = new WeakMap<Session, Live>();

const inFoundationPlan = (s: Session) => s.view.kind === 'foundation';

/** Zapne živou kontrolu v půdorysu základů; jinde nic (seznam tam platí k okamžiku spuštění). */
export function startLiveCheck(s: Session) {
  if (inFoundationPlan(s)) live.set(s, { storeyId: s.storeyId, hover: null, issues: [] });
  s.changed();
}

function current(s: Session): Live | null {
  const c = live.get(s);
  return c && inFoundationPlan(s) && c.storeyId === s.storeyId ? c : null;
}

/** Varování živé kontroly; null = v tomhle okně nebyla spuštěná. */
export function liveIssues(s: Session): CheckIssue[] | null {
  const c = current(s);
  if (!c) return null;
  if (c.of !== s.model) {
    c.issues = storeyIssues(s);
    c.of = s.model;
  }
  return c.issues;
}

export function hoverIssue(s: Session, index: number | null) {
  const c = current(s);
  if (!c || c.hover === index) return;
  c.hover = index;
  s.changed();
}

/** Značka varování v půdorysu základů. */
export interface IssueMark {
  readonly issue: CheckIssue;
  readonly no: number;
  readonly hot: boolean;
}

export function issueMarks(s: Session): IssueMark[] {
  const c = current(s);
  if (!c) return [];
  // Základy jsou v seznamu první, číslo je tedy pořadí v něm; kreslí se při každém pohybu myši, proto z mezipaměti.
  const own = (liveIssues(s) ?? []).filter(isFootingIssue);
  return own.map((issue, i) => ({ issue, no: i + 1, hot: c.hover === i }));
}
