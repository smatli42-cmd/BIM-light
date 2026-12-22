// Klik na značku typu stěny vybere její stěnu (navrh-editor-popisek P4; jako kroužek okna): v info boxu stěny je
// typ popisky i poloha značky. Značka se netáhne, tah od ní proto nehýbe ani stěnou.
import { annotationState, isSelectable, shownTagGraphics, wallLabel, type Id } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { Mode } from '../../mode.ts';
import type { PointerInfo } from '../../types.ts';
import { onLabel } from './window-tag-mode.ts';

/** Stěna, jejíž značka je pod kurzorem (jen vidět a nezamčená). */
function wallTagUnder(s: Session, p: PointerInfo): Id | null {
  const { model: m, view: v } = s;
  for (const t of Object.values(m.wallTags)) {
    if (t.storeyId !== v.storeyId) continue;
    if (annotationState(m.display, v, { kind: 'tag' }, t.annotationLayerId).locked) continue;
    if (!shownTagGraphics(m, v, t)) continue;
    const l = wallLabel(m, t, v.scale);
    if (l && onLabel(l, p.world, s.viewport.px(3))) return t.wallId;
  }
  return null;
}

class PressedMode implements Mode {
  active = true;
  move() {}
  up() {
    this.active = false;
  }
  down() {
    return false;
  }
  escape() {
    this.active = false;
  }
  overlay() {
    return {};
  }
}

export function pressWallTag(s: Session, p: PointerInfo): Mode | null {
  const id = p.shift ? null : wallTagUnder(s, p);
  if (!id || !isSelectable(s.model, s.view, id)) return null;
  s.selection.only('wallIds', [id]);
  return new PressedMode();
}
