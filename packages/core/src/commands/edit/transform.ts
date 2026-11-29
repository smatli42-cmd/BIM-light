// Příkaz: otočit / zrcadlit výběr všech druhů prvků (pravidla-interakce: Příkazy nad výběrem; Skupiny
// prvků 4): na místě (id zůstanou, napojené stěny se natáhnou) nebo kopií. Celé vybrané skupiny: na místě se
// změní umístění instance (propojené stojí), kopie = nová instance Propojená / Samostatná (groups).
import type { Id } from '../../ids/index.ts';
import { placeGroups } from '../../group/in-place.ts';
import { regroupCopies, wholeGroups, type GroupCopyMode } from '../../group/regroup.ts';
import { copySelectionBy, transformSelection } from '../../transform/shape-registry.ts';
import type { SelectionIds } from '../../transform/types.ts';
import { similarity } from '../group/transform.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { GROUPS_SCHEMA, pickSelection, SELECTION_HELP, SELECTION_PROPS } from './move-copy.ts';

type Params = SelectionIds & {
  rotate?: { center: { x: number; y: number }; angleDeg: number };
  mirror?: { a: { x: number; y: number }; b: { x: number; y: number } };
  copy?: boolean;
  groups?: GroupCopyMode;
};

export const selectionTransform = defineCommand<Params>({
  name: 'selection.transform',
  label: 'Otočit / zrcadlit výběr',
  description:
    'Otočí (rotate: center {x, y} mm, angleDeg ° proti směru hodin) nebo zrcadlí (mirror: osa a–b) vybrané ' +
    'prvky všech druhů. copy = kopie (jinak na místě, id zůstanou). Stěna: zrcadlení obrátí stranu ' +
    'tloušťky, otvory jdou se stěnou; trám: zrcadlení obrátí boční zarovnání; kóta jde s kótovanými prvky; ' +
    'řez se jen otáčí na místě. Celé vybrané skupiny: na místě se změní jejich umístění, kopie = nová ' +
    'instance (groups linked / independent). Vrací id kopií. ' +
    SELECTION_HELP,
  group: 'Úpravy',
  icon: 'rotate',
  params: S.object(
    {
      ...SELECTION_PROPS,
      rotate: S.object({ center: S.point, angleDeg: S.number('stupně') }, ['center', 'angleDeg']),
      mirror: S.object({ a: S.point, b: S.point }, ['a', 'b']),
      copy: { type: 'boolean' },
      groups: GROUPS_SCHEMA,
    },
    [],
  ),
  run(model, p, ctx) {
    const t = similarity(p);
    const sel = pickSelection(p);
    const ids = Object.values(sel).flatMap((x) => [...(x ?? [])]);
    if (!p.copy) {
      const whole = wholeGroups(model, new Set(ids)).map((g) => g.id);
      return { model: placeGroups(transformSelection(model, sel, t, ctx), whole, t) };
    }
    const r = copySelectionBy(model, sel, [t], ctx);
    const m = regroupCopies(model, r.model, ids, [t], r.maps, p.groups ?? 'linked', ctx);
    return { model: m, created: r.created as Id[] };
  },
});
