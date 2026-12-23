// Uložené posuny popisek oken, dveří a stěn ve výkresu řezu a pohledu (navrh-editor-popisek P5): posun se měří od
// středu prvku na výkrese, takže popiska jde s ním. Se smazaným prvkem zmizí i jeho posun.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import type { LabelOffsets, SectionSpot } from './types.ts';

const stored = (s: Section, all: LabelOffsets): Section => {
  const { labelOffsets: _old, ...rest } = s;
  return Object.keys(all).length ? { ...rest, labelOffsets: all } : rest;
};

/** Posun popisky prvku na místě `spot`; null = zpátky na výchozí místo. */
export function withLabelOffset(s: Section, id: Id, spot: SectionSpot, offset: Vec2 | null): Section {
  const { [id]: old = {}, ...others } = s.labelOffsets ?? {};
  const { [spot]: _old, ...rest } = old;
  const own = offset ? { ...rest, [spot]: { x: offset.x, y: offset.y } } : rest;
  return stored(s, Object.keys(own).length ? { ...others, [id]: own } : others);
}

/** Model bez posunů u prvků, které v něm už nejsou; stejný objekt, když není co uklidit. */
export function pruneLabelOffsets(m: Model): Model {
  const sections = { ...m.sections };
  let changed = false;
  for (const s of Object.values(m.sections)) {
    const all = Object.entries(s.labelOffsets ?? {});
    const kept = all.filter(([id]) => m.openings[id]?.fill || m.elements[id]);
    if (kept.length === all.length) continue;
    sections[s.id] = stored(s, Object.fromEntries(kept));
    changed = true;
  }
  return changed ? { ...m, sections } : m;
}
