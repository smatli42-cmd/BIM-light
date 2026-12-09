// Úpravy vazby jedné hrany desky (návrh deska-sleduje-stěny 3.3 bod 3): klik na znak u hrany odpojí / obnoví,
// pravé tlačítko na hraně otevře nabídku (odpojit, navázat na stěnu, čára stěny, odsazení). Jen příkazy
// slab.setEdgeLink a slab.restoreLink.
import {
  findSlab,
  parseNumber,
  SLAB_EDGE_REFERENCES,
  slabEdgeIndexAt,
  type Id,
  type Slab,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { MenuItem } from '../../../session/ui-state.ts';
import { SLAB_REFERENCE_LABELS } from '../../../ui/slab-reference.ts';
import type { Mode } from '../../mode.ts';
import { slabEdgeMarkAt } from '../../slab-edge-marks.ts';
import type { PointerInfo } from '../../types.ts';
import { SlabEdgePickMode } from './slab-edge-pick.ts';

type SetMode = (m: Mode) => void;

const linkedCount = (s: Session, id: Id) => (findSlab(s.model, id)?.edges ?? []).filter((e) => e.link).length;

const detach = (s: Session, slabId: Id, edge: number) => {
  if (s.run('slab.setEdgeLink', { slabId, edge, wallId: null }).ok) s.toast('Hrana odpojena od stěny.');
};

function restore(s: Session, slabId: Id, edge: number) {
  const before = linkedCount(s, slabId);
  if (!s.run('slab.restoreLink', { slabId, edge }).ok) return;
  s.toast(
    linkedCount(s, slabId) > before
      ? 'Hrana navázána na stěnu.'
      : 'Hrana se stěny nedotýká – zůstala volná (pravé tlačítko › Navázat na stěnu).',
  );
}

/** Pole pro odsazení hrany od čáry stěny. */
function editOffset(s: Session, slabId: Id, edge: number, wallId: Id, offset: number, at: Vec2) {
  s.valueEdit = {
    at,
    value: String(Math.round(offset * 10) / 10).replace('.', ','),
    commit: (text) => {
      const v = parseNumber(text);
      if (Number.isFinite(v)) s.run('slab.setEdgeLink', { slabId, edge, wallId, offset: v });
    },
  };
}

function items(s: Session, slab: Slab, edge: number, at: Vec2, setMode: SetMode): MenuItem[] {
  const e = slab.edges?.[edge];
  const pick = (label: string): MenuItem => ({
    label,
    action: () => setMode(new SlabEdgePickMode(s, slab.id, edge)),
  });
  const wallId = e?.link?.wallIds[0];
  if (!e?.link || !wallId) {
    const back = { label: 'Obnovit vazbu hrany', action: () => restore(s, slab.id, edge) };
    return [...(e?.detached ? [back] : []), pick('Navázat na stěnu…')];
  }
  const { reference, offset } = e.link;
  return [
    { label: 'Odpojit od stěny', action: () => detach(s, slab.id, edge) },
    pick('Navázat na jinou stěnu…'),
    ...SLAB_EDGE_REFERENCES.map((r) => ({
      label: `Po: ${SLAB_REFERENCE_LABELS[r]}${r === reference ? ' ✓' : ''}`,
      action: () => void s.run('slab.setEdgeLink', { slabId: slab.id, edge, wallId, reference: r }),
    })),
    {
      label: `Odsazení… (${Math.round(offset)} mm)`,
      action: () => editOffset(s, slab.id, edge, wallId, offset, at),
    },
  ];
}

/**
 * Stisk u hrany jediné vybrané desky: levé tlačítko na znaku vazbu přepne, pravé tlačítko na hraně nebo
 * znaku otevře nabídku. Vrací true, když stisk zpracoval.
 */
export function slabEdgePress(s: Session, p: PointerInfo, setMode: SetMode): boolean {
  const slab = findSlab(s.model, s.selection.singleSlab);
  if (!slab || slab.link || p.shift) return false;
  const mark = slabEdgeMarkAt(s, p.screen);
  if (p.button === 0) {
    if (!mark) return false;
    if (mark.detached) restore(s, slab.id, mark.edge);
    else detach(s, slab.id, mark.edge);
    return true;
  }
  const edge = mark?.edge ?? slabEdgeIndexAt(slab, p.world, s.viewport.px(7));
  if (p.button !== 2 || edge === null) return false;
  s.menu = { title: 'Hrana desky', at: p.screen, items: items(s, slab, edge, p.screen, setMode) };
  return true;
}
