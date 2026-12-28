// Co z kót a úchopů vezme stisk nástroje Výběr. Se Shiftem (i Ctrl) se vybírá: modré číslo dočasné kóty se
// přeskočí a vezme se prvek pod ním (pravidla-interakce: Výběr; nález na webu 2026-12-28). Není-li pod číslem
// nic, platí číslo dál.
import type { Session } from '../../../session/session.ts';
import { hitAt, type Hit } from '../../hits.ts';
import { planMarkUnder } from '../../label-mark.ts';
import type { PointerInfo } from '../../types.ts';
import { beamUnder } from './beam-modes.ts';
import { drainUnder } from './drain-ops.ts';
import { draftUnder } from './draft-modes.ts';
import { electroUnder } from './electro-ops.ts';
import { flatUnder } from './room-modes.ts';
import { sectionUnder } from './section-modes.ts';
import { roofUnder } from './slab-modes.ts';
import { openingUnder, wallsUnder } from './under.ts';

/** Je pod kurzorem prvek nebo značka, kterou by klik vybral? */
export const anyUnder = (s: Session, p: PointerInfo): boolean =>
  !!(
    sectionUnder(s, p) ??
    planMarkUnder(s, p) ??
    electroUnder(s, p) ??
    drainUnder(s, p) ??
    openingUnder(s, p) ??
    roofUnder(s, p, true) ??
    beamUnder(s, p) ??
    wallsUnder(s, p)[0] ??
    draftUnder(s, p, true) ??
    flatUnder(s, p)
  );

/** `temp` false = klik puštěný bez tahu na čáře dočasné kóty: bere, co je pod ní. */
export function pressHit(s: Session, p: PointerInfo, temp = true): Hit | null {
  const hit = hitAt(s, p.screen, [], temp);
  if (!p.shift || !hit || !('temp' in hit)) return hit;
  const below = hitAt(s, p.screen, [], false);
  return below || anyUnder(s, p) ? below : hit;
}
