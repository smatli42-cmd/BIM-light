// Stav (fáze) vybraného nábytku a předmětů: stávající, bourání, nový; i pro víc kusů a celou sestavu najednou.
import type { Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { StatusSelect } from '../infobox/StatusSelect.tsx';

export function FurnitureStatus({ s, ids }: { s: Session; ids: readonly Id[] }) {
  const m = s.model;
  const pieces = ids.flatMap((id) => m.cabinets[id] ?? m.items[id] ?? m.worktops[id] ?? []);
  const [first] = pieces;
  if (!first) return null;
  const elementIds = pieces.map((x) => x.id);
  return (
    <StatusSelect
      testid="furniture-status"
      value={pieces.every((x) => x.status === first.status) ? first.status : undefined}
      onPick={(status) => s.run('furniture.setStatus', { elementIds, status })}
    />
  );
}

/** Nad výběrem (skříně, předměty, pracovní desky). */
export const SelectedFurnitureStatus = ({ s }: { s: Session }) => (
  <FurnitureStatus s={s} ids={s.selection.ids()} />
);

/** V panelu předmětu, kde mají pole vzhled menu nábytku. */
export const ItemStatus = ({ s, id }: { s: Session; id: Id }) => (
  <div class="cm-dnes">
    <FurnitureStatus s={s} ids={[id]} />
  </div>
);
