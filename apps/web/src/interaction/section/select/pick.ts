// Prvky pod bodem a v rámečku okna řezu podle filtru výběru (jádro section.pick / section.pickBox; pravidla-
// interakce: Výběr). Výběr je společný se všemi okny – vybraná stěna je vybraná i v půdorysu a ve 3D.
import {
  pickIdsOf,
  pickKeyOf,
  sectionAnnotationBox,
  sectionPickAt,
  sectionPickBox,
  sectionShapes,
  type Id,
  type PickIds,
  type Vec2,
} from '@bim-light/core';
import { uiPick } from '../../../session/selection.ts';
import type { Session } from '../../../session/session.ts';
import type { SectionSpace } from '../space.ts';

const PICK_PX = 4;

function allowed(s: Session, id: Id): boolean {
  const el = s.model.elements[id];
  if (el?.category === 'slab') return s.filter.slabs;
  if (el?.category === 'beam') return s.filter.beams !== false;
  if (el?.category === 'roof' || s.model.stairs[id] || s.model.railings[id]) return true;
  return s.filter.walls;
}

/** Prvky pod bodem výkresu od nejbližšího (řezané i za rovinou řezu). */
export function pickAt(sp: SectionSpace, p: Vec2): Id[] {
  const { s, sec } = sp;
  if (!sec) return [];
  return sectionPickAt(s.model, sec, p, sp.px(PICK_PX)).filter((id) => allowed(s, id));
}

const kinds = (s: Session, ids: readonly Id[]): PickIds =>
  uiPick(
    pickIdsOf(
      s.model,
      ids.filter((id) => allowed(s, id)),
    ),
  );

/** Prvky a k nim anotace řezu (kóty, popisy, 2D kresba – pravidla-interakce: kóty 12). */
const withOwn = (els: PickIds, notes: PickIds): PickIds => ({ ...els, ...notes });

const own = (sp: SectionSpace, box: readonly [Vec2, Vec2] | null, crossing: boolean): PickIds =>
  uiPick(pickIdsOf(sp.s.model, sectionAnnotationBox(sp.s.model, sp.sectionId, box, crossing)));

/** Rámeček: `crossing` = i protnuté (zprava doleva). */
export const boxIds = (sp: SectionSpace, a: Vec2, b: Vec2, crossing: boolean): PickIds =>
  sp.sec
    ? withOwn(kinds(sp.s, sectionPickBox(sp.s.model, sp.sec, a, b, crossing)), own(sp, [a, b], crossing))
    : {};

/** Vše, co řez ukazuje (Ctrl+A). */
export const allIds = (sp: SectionSpace): PickIds =>
  sp.sec
    ? withOwn(
        kinds(sp.s, [...new Set(sectionShapes(sp.s.model, sp.sec).map((x) => x.id))]),
        own(sp, null, false),
      )
    : {};

/** Klik na prvek: vybere ho, Shift přidá nebo ubere; vybraný zůstane vybraný s ostatními. */
export function clickPick(s: Session, id: Id, shift: boolean) {
  const key = pickKeyOf(s.model, id);
  if (shift && key) s.selection.toggle(key, id);
  else if (!s.selection.has(id)) s.selection.setKinds(uiPick(pickIdsOf(s.model, [id])));
}

/** Klik na anotaci řezu (kóta, popis skladby, 2D kresba) – stejná pravidla. */
export function clickOwn(s: Session, key: 'levelDimIds' | 'draftIds', id: Id, shift: boolean) {
  if (shift) s.selection.toggle(key, id);
  else if (!s.selection.has(id)) s.selection.only(key, [id]);
}
