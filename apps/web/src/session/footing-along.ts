// Pas po délce (Z3, maketa N5): okno Rozvinutý pas vedle půdorysu, odskok pod myší společný řádku info boxu,
// půdorysu i oknu a výchozí hodnoty nástroje Prostup základem. Stav rozhraní, model mění jen příkazy footing.*.
import {
  footingCandidate,
  solvedFooting,
  unrolledFooting,
  type FootingOpening,
  type Id,
  type UnrolledFooting,
} from '@bim-light/core';
import { zoomPlan } from '../interaction/surface.ts';
import type { Session } from './session.ts';
import { currentTab, showPlanTab } from './tabs.ts';
import { setLayout } from './windows.ts';

const hovers = new WeakMap<Session, Id | null>();

/** Odskok nebo prostup pod myší (řádek info boxu, hrana v okně). */
export const hoveredAlong = (s: Session): Id | null => hovers.get(s) ?? null;

export function hoverAlong(s: Session, id: Id | null) {
  if (hoveredAlong(s) === id) return;
  hovers.set(s, id);
  s.changed();
}

/** Pas, který okno ukazuje rozvinutý (smazaný = zase půdorys). */
export function windowFooting(s: Session, index: number): Id | null {
  const w = s.windows[index];
  const t = w && currentTab(s, w);
  return t?.kind === 'footing' ? t.id : null;
}

export const unrolledOpen = (s: Session, id: Id): boolean =>
  s.windows.some((_, i) => windowFooting(s, i) === id);

/** Půdorys se zúží na polovinu; pas, který by z něj vypadl, se přiblíží s celým domem. */
function showStrip(s: Session, id: Id) {
  const v = s.viewport;
  v.resize(v.width / 2, v.height);
  const pts = solvedFooting(s.model, id)?.bodies.flatMap((b) => b.shape.flatMap((p) => p.outer)) ?? [];
  const out = pts
    .map((p) => v.toScreen(p))
    .some((p) => p.x < 0 || p.y < 0 || p.x > v.width || p.y > v.height);
  if (out) zoomPlan(s, false);
}

/** Otevře rozvinutý pas ve druhém okně, půdorys zůstane aktivní (maketa N5). */
export function openUnrolled(s: Session, id: Id) {
  const fresh = s.windows.length === 1;
  if (fresh) {
    showStrip(s, id);
    setLayout(s, 2);
  }
  const i = s.active === 0 ? 1 : 0;
  showPlanTab(s, i, { kind: 'footing', id });
  const w = s.windows[i];
  if (fresh && w) w.tabs = [{ kind: 'footing', id }];
  s.changed();
}

/** Kde pas je: „východní“ podle stěny, jinak „samostatný“. */
export function stripPlace(s: Session, id: Id): string {
  const f = solvedFooting(s.model, id);
  const c = f?.wall && footingCandidate(s.model, f.wall);
  return c ? c.place : 'samostatný';
}

/** Kde přidat další odskok: uprostřed nejdelšího úseku, dolů o dvě tvárnice (bez modulu o 500). */
export function nextStep(u: UnrolledFooting) {
  const [long] = [...u.segments].sort((a, b) => b.to - b.from - (a.to - a.from));
  const at = long ? (long.from + long.to) / 2 : u.length / 2;
  return { at: Math.round(at / 10) * 10, drop: u.module ? u.module * 2 : 500 };
}

export function addStep(s: Session, id: Id) {
  const u = unrolledFooting(s.model, id);
  if (u && s.run('footing.addStep', { footingId: id, ...nextStep(u) }).ok && !unrolledOpen(s, id))
    openUnrolled(s, id);
}

/** Nový prostup podle info boxu nástroje; `bottom` je od podlahy podlaží. */
export type OpeningDefaults = Pick<FootingOpening, 'shape' | 'width' | 'height' | 'bottom'> & {
  name: string;
  discipline: string;
};
const openings = new WeakMap<Session, { -readonly [K in keyof OpeningDefaults]: OpeningDefaults[K] }>();

export function footingOpeningDefaults(s: Session) {
  const d = openings.get(s) ?? {
    ...{ shape: 'rect' as const, width: 250, height: 250, bottom: -1150 },
    ...{ name: '', discipline: '' },
  };
  openings.set(s, d);
  return d;
}
