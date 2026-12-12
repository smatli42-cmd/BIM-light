// Příkazy sloupce Pohledy Organizátoru (připomínka k V2): zařadit podlaží (uloží se jako pohled), řez / pohled
// nebo výkres místnosti (spárořez) mezi Pohledy a odebrat je odtud. Model ani kresba se nemění.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { saveStorey } from './place.ts';

type Kind = 'storey' | 'section' | 'roomElevation';
const KINDS: readonly Kind[] = ['storey', 'section', 'roomElevation'];

function mark(m: Model, kind: 'section' | 'roomElevation', id: Id, on: boolean): Model {
  if (kind === 'section') {
    const s = m.sections[id] ?? fail('not-found', `Řez ${id} neexistuje`);
    return { ...m, sections: { ...m.sections, [id]: { ...s, inViews: on } } };
  }
  const e = m.roomElevations[id] ?? fail('not-found', `Výkres místnosti ${id} neexistuje`);
  return { ...m, roomElevations: { ...m.roomElevations, [id]: { ...e, inViews: on } } };
}

export const organizerAddView = defineCommand<{ source: { kind: Kind; id: Id } }>({
  name: 'organizer.addView',
  label: 'Zařadit mezi Pohledy',
  description:
    'Zařadí místo mezi Pohledy Organizátoru (odtud jde na výkres): storey = podlaží se uloží jako pohled ' +
    'z pracovního okna, section = řez / pohled, roomElevation = výkres místnosti (spárořez). Seznam: sheet.list › views.',
  group: 'Výkresy',
  params: S.object(
    {
      source: S.object({ kind: S.enumOf(KINDS, 'storey, section nebo roomElevation'), id: S.id }, [
        'kind',
        'id',
      ]),
    },
    ['source'],
  ),
  examples: [{ source: { kind: 'roomElevation', id: 'ROOM_ELEVATION_ID' } }],
  run(model, p, ctx) {
    if (p.source.kind === 'storey') {
      const saved = saveStorey(model, p.source.id, ctx);
      return { model: saved.model, created: [saved.source.id] };
    }
    return { model: mark(model, p.source.kind, p.source.id, true) };
  },
});

export const organizerRemoveView = defineCommand<{ source: { kind: 'section' | 'roomElevation'; id: Id } }>({
  name: 'organizer.removeView',
  label: 'Odebrat z Pohledů',
  description:
    'Odebere řez / pohled nebo výkres místnosti ze sloupce Pohledy Organizátoru (v projektu i na výkresech ' +
    'zůstane). Uložený pohled podlaží se maže příkazem view.delete.',
  group: 'Výkresy',
  params: S.object(
    {
      source: S.object(
        { kind: S.enumOf(['section', 'roomElevation'], 'section nebo roomElevation'), id: S.id },
        ['kind', 'id'],
      ),
    },
    ['source'],
  ),
  run: (model, p) => ({ model: mark(model, p.source.kind, p.source.id, false) }),
});

export const ORGANIZER_VIEW_COMMANDS = [organizerAddView, organizerRemoveView] as const;
