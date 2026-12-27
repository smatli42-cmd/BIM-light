// Které popisky výkres řezu a pohledu kreslí, bez jejich obsahu a místa – pro počty v Editoru typů. Na typech
// popisek to nezávisí, takže úprava typu (posuvník velikosti) řezy znovu nepočítá.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import { sectionLabeling } from '../section/draw.ts';
import type { SectionSpot } from './types.ts';

export interface SectionLabelRef {
  readonly elementId: Id;
  readonly spot: SectionSpot;
}

/** Vše, na čem záleží: záznamy modelu bez ostatních výkresů, z nastavení zobrazení bez typů popisek. */
function depsOf(m: Model, s: Section): unknown[] {
  const { display, sections: _s, sheets: _h, views: _v, schedules: _c, ...rest } = m;
  const { labelTypes: _t, labelDefaults: _d, ...look } = display;
  return [s, ...Object.values(rest), ...Object.values(look)];
}

interface Kept {
  readonly deps: readonly unknown[];
  readonly refs: readonly SectionLabelRef[];
  readonly tagIds: ReadonlySet<Id>;
}
/** Poslední výsledek každého řezu (nejvýš LIMIT řezů, nejstarší vypadne). */
const kept = new Map<Id, Kept>();
const LIMIT = 40;

function labeling(m: Model, s: Section): Kept {
  const deps = depsOf(m, s);
  const hit = kept.get(s.id);
  if (hit && hit.deps.length === deps.length && hit.deps.every((x, i) => x === deps[i])) return hit;
  const { labels, tagIds } = sectionLabeling(m, s.id);
  const refs = labels.map(({ elementId, spot }) => ({ elementId, spot }));
  kept.delete(s.id);
  if (kept.size >= LIMIT) kept.delete(kept.keys().next().value as Id);
  const next = { deps, refs, tagIds };
  kept.set(s.id, next);
  return next;
}

export const sectionLabelRefs = (m: Model, s: Section): readonly SectionLabelRef[] => labeling(m, s).refs;

/** Kreslí výkres vloženou popisku nábytku? (kus mimo výkres nebo zakrytý ji nemá – P5-1) */
export const sectionTagShown = (m: Model, s: Section, draftId: Id): boolean =>
  labeling(m, s).tagIds.has(draftId);
