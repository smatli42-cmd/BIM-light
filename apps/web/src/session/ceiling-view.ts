// Pohled na strop a rozvržení Dvě okna (docs/navrh-podhledy, maketa): nahoře pohled na strop, pod ním horní část řezu
// podhledem. Stav obrazovky; do modelu jde jen řez, když žádný podhledem nevede (section.create, jde vrátit Zpět).
import {
  boxOf,
  ceilingSectionBox,
  ceilingSectionLine,
  sectionThrough,
  solvedCeiling,
  workingViewOf,
  type CeilingSolved,
  type Id,
} from '@bim-light/core';
import { is3DFocused } from '../view3d/state.ts';
import { ceilingTab, setCeilingTab } from './ceiling-tab.ts';
import { phaseForSection } from './new-status.ts';
import type { Session } from './session.ts';
import { activeTabOf } from './section-windows.ts';
import { currentTab, showPlanTab } from './tabs.ts';
import { activate, isStacked, openInActive, stackStorey, stackWindows, unstackWindows } from './windows.ts';

const viewOf = (s: Session, storeyId: Id) =>
  Object.values(s.model.views).find((v) => v.kind === 'ceiling' && v.storeyId === storeyId);

/** Podhled, kterého se dvě okna týkají: vybraný, jinak první na podlaží. */
function shownCeiling(s: Session): CeilingSolved | null {
  const own = s.selection.sole('ceilingIds');
  const id = own ?? Object.values(s.model.ceilings).find((c) => c.storeyId === s.storeyId)?.id;
  return (id && solvedCeiling(s.model, id)) || null;
}

/** Tlačítko Dvě okna má smysl, jen když je na podlaží podhled, nebo je co zavřít. */
export const canStack = (s: Session): boolean => isStacked(s) || !!shownCeiling(s);

/** Ukazuje okno, ve kterém se pracuje, půdorys nebo pohled na strop? */
const inPlan = (s: Session): boolean => !is3DFocused(s) && !!activeTabOf(s, 'plan');

/** Otevře pohled na strop podlaží (když smazaný je, zůstane půdorys); výběr podhledu se neztratí. */
export function openCeilingView(s: Session, storeyId: Id = s.storeyId) {
  const v = viewOf(s, storeyId);
  if (!v || (inPlan(s) && s.view.id === v.id)) return;
  // Ve Dvou oknech je pohled na strop hned vedle řezu: stačí přejít do jeho okna.
  const shown = s.windows.findIndex((w) => {
    const t = currentTab(s, w);
    return t.kind === 'plan' && t.id === v.id;
  });
  if (shown >= 0 && shown !== s.active && !is3DFocused(s)) return activate(s, shown);
  const ceilingIds = s.selection.of('ceilingIds');
  const { level, edge } = s.selection;
  const tab = ceilingTab(s);
  openInActive(s, v.id);
  if (!ceilingIds.length) return;
  s.selection.only('ceilingIds', ceilingIds);
  s.selection.level = level;
  if (edge) s.selection.edge = edge;
  setCeilingTab(s, tab);
}

/** Poslední podhled podlaží je smazaný: prázdný pohled na strop vystřídá půdorys podlaží (maketa). */
export function leaveEmptyView(s: Session) {
  if (s.view.kind !== 'ceiling' || !inPlan(s)) return;
  if (Object.values(s.model.ceilings).some((c) => c.storeyId === s.storeyId)) return;
  const plan = workingViewOf(s.model, s.storeyId);
  if (plan) openInActive(s, plan.id);
}

/** Světlá výška do spodní lišty: nejnižší místo vybraného podhledu, jinak toho, který je v pohledu na strop. */
export function clearHeightStatus(s: Session): string | null {
  if (s.view.kind !== 'ceiling' && !s.selection.of('ceilingIds').length) return null;
  const c = shownCeiling(s);
  // Pod krokvemi vodorovná část není, platí výška hřebene.
  const levels = c?.regions.length ? c.regions.map((r) => r.bottom) : c?.slopes.length ? [c.bottom] : [];
  if (!c || !levels.length) return null;
  const clear = Math.min(...levels) - c.floor;
  return `Světlá výška ${Math.round(clear).toLocaleString('cs-CZ')} mm`;
}

/** Kreslí se do výkresu: před řezem nebo výkazem se otevře pohled na strop. */
export function drawingInFront(s: Session) {
  if (!inPlan(s)) openCeilingView(s);
}

/** Řez podhledem: hotový, nebo nový; null = příkaz neprošel. */
function sectionFor(s: Session, c: CeilingSolved): Id | null {
  // Otevřená úroveň (právě položený ostrůvek) má být v řezu vidět.
  const { level } = s.selection;
  const levelId = level?.ceilingId === c.ceiling.id ? level.levelId : undefined;
  const old = sectionThrough(s.model, c, levelId);
  if (old) return old.id;
  const [start, end] = ceilingSectionLine(c, levelId);
  const r = s.run('section.create', { start, end, ...phaseForSection(s) });
  return (r.ok && r.created[0]) || null;
}

/** Nižší okno podhled nesmí uříznout: když se do něj nevejde, přiblíží se na něj. */
function keepInSight(s: Session, c: CeilingSolved) {
  const v = s.viewport;
  const b = boxOf(c.plan.flatMap((p) => p.outer));
  const [a, z] = [v.toScreen({ x: b.x0, y: b.y1 }), v.toScreen({ x: b.x1, y: b.y0 })];
  if (Math.min(a.x, a.y) < 0 || z.x > v.width || z.y > v.height) v.zoomToBox(b.x0, b.y0, b.x1, b.y1, 60);
}

/** Nahoře výkres, dole horní část řezu podhledem. */
export function showTwoWindows(s: Session) {
  const c = shownCeiling(s);
  if (!c) return;
  drawingInFront(s);
  if (!inPlan(s)) return;
  const id = sectionFor(s, c);
  if (!id) return;
  const alone = s.windows.length === 1;
  stackWindows(s);
  keepInSight(s, c);
  showPlanTab(s, 1, { kind: 'section', id });
  const w = s.windows[1];
  // Nové okno začíná půdorysem, ten v něm nikdo neotevřel; záložky okna, které už tu bylo, zůstanou.
  if (w && alone) w.tabs = [{ kind: 'section', id }];
  s.changed();
}

export function toggleTwoWindows(s: Session) {
  if (isStacked(s)) unstackWindows(s);
  else showTwoWindows(s);
}

/** Výřez řezu ve spodním okně: jen podhled a strop nad ním; null = celá kresba řezu. */
export function stackedFocus(s: Session, index: number, sectionId: Id) {
  const storeyId = index === 1 ? stackStorey(s) : null;
  const section = s.model.sections[sectionId];
  if (!storeyId || !section) return null;
  // Horní okno smí mezitím ukazovat jiné podlaží: řez patří podhledu, u kterého se okna otevřela.
  const own = s.selection.sole('ceilingIds');
  const all = Object.values(s.model.ceilings).filter((c) => c.storeyId === storeyId);
  const id = (all.find((c) => c.id === own) ?? all[0])?.id;
  const c = id && solvedCeiling(s.model, id);
  return c && sectionThrough({ ...s.model, sections: { [sectionId]: section } }, c)
    ? ceilingSectionBox(c, section)
    : null;
}
