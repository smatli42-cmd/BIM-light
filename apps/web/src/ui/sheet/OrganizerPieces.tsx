// Výkresy kusů v Organizátoru (připomínka uživatele 2026-12-27: Projekt → Pohledy → Výkresy): pohledy kusu pohromadě
// pod jeho názvem. Tažení názvu přenese všechny pohledy kusu, tažení řádku jeden.
import { pieceViewGroups } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { noteOf } from './organizer-actions.ts';
import { Item } from './OrganizerItem.tsx';

/** Skupiny výkresů kusů; `views` = sloupec Pohledy (jen zařazené pohledy, × je odebere). */
export function OrganizerPieces({ s, views = false }: { s: Session; views?: boolean }) {
  const prefix = views ? 'org-view' : 'org-piece';
  const remove = (kind: 'pieceDrawing' | 'section' | 'view3d', id: string) =>
    views ? () => s.run('organizer.removeView', { source: { kind, id } }) : undefined;
  const groups = pieceViewGroups(s.model, views);
  if (views) groups.sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  return (
    <>
      {groups.map((g) => [
        <Item
          key={g.drawing.id}
          s={s}
          src={{ kind: 'pieceDrawing', id: g.drawing.id, ...(views && { fromViews: true }) }}
          label={g.name}
          level="group"
          testid={`${prefix}-${g.name}`}
          onRemove={remove('pieceDrawing', g.drawing.id)}
        />,
        ...g.rows.map((r) => (
          <Item
            key={r.id}
            s={s}
            src={{ kind: r.kind, id: r.id }}
            label={r.short}
            name={r.name}
            level="child"
            note={noteOf(s.model, r)}
            testid={`${prefix}-${r.name}`}
            onRemove={remove(r.kind, r.id)}
          />
        )),
      ])}
    </>
  );
}
