// Noha a podnož z AI se nepokládají myší: samy přijdou pod desku stolu nebo pod dno kusu (menu nábytku E7).
import { hasLegs, type Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { standsAs } from '../item-place/parts-list.ts';
import { cabinetFeet, type Feet } from './feet.ts';

/** Všechny nohy stolu dostanou tvar; stůl s jinou podnoží dostane čtyři nohy, vše jeden krok Zpět. */
function tableLegs(s: Session, c: Cabinet, template: string) {
  const mark = s.editor.mark();
  if (!hasLegs(c) && !s.run('cabinet.setTable', { cabinetId: c.id, base: 'legs' }).ok) return;
  const partId = s.model.cabinets[c.id]?.profileParts?.find((p) => p.gen?.startsWith('table:leg:'))?.id;
  if (!partId) return s.editor.rollback(mark);
  const p = { cabinetId: c.id, partId, all: true, part: { template } };
  if (!s.run('cabinet.setTableLeg', p).ok) return s.editor.rollback(mark);
  s.editor.squash(mark, 'Nohy stolu z AI');
  s.changed();
}

/**
 * true = šablona je noha nebo podnož a je vyřízená; false = díl si vezme do ruky myš. `under` = pod co (sestava:
 * všechny kusy na podlaze), jinak pod kus `c`.
 */
export function putStanding(s: Session, c: Cabinet, template: string, under?: Feet): boolean {
  const as = standsAs(s.model, template);
  if (!as) return false;
  const kind = as === 'leg' ? 'foot' : 'base';
  if (under) under.set({ kind, part: { template } });
  else if (c.table) {
    if (as === 'leg') tableLegs(s, c, template);
    else s.run('cabinet.setTable', { cabinetId: c.id, basePart: { template } });
  } else if (c.corpus) cabinetFeet(s, c).set({ kind, part: { template } });
  else s.toast('Noha a podnož patří pod skříň, lavici nebo stůl. Tenhle kus dno nemá.', 'bad');
  return true;
}
