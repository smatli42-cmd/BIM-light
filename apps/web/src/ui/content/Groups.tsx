// Obsah → Projekt → Skupiny (skupiny-rozbor 15, Revit Prohlížeč projektu → Skupiny): typy skupin s počtem
// instancí. Klik vybere všechny instance, Vložit spustí kopii první instance (umístění klikem, jako přetažení
// z prohlížeče), přejmenovat jde v info boxu. Nepoužitý typ zmizí sám (typ bez instancí se nedrží).
import { instancesOf, leafMembers, type GroupType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { selectIds } from '../../session/groups.ts';
import { Icon } from '../icons/Icon.tsx';

function selectType(s: Session, t: GroupType) {
  selectIds(
    s,
    instancesOf(s.model, t.id).flatMap((g) => leafMembers(s.model, g.id)),
  );
  s.changed();
}

function place(s: Session, t: GroupType) {
  const first = instancesOf(s.model, t.id)[0];
  if (!first) return;
  selectIds(s, leafMembers(s.model, first.id));
  s.setTool('copy');
}

export function Groups({ s }: { s: Session }) {
  const types = Object.values(s.model.groupTypes).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  if (!types.length) return null;
  return (
    <>
      <div class="content-group">Skupiny</div>
      <ul class="content-list" data-testid="content-groups">
        {types.map((t) => (
          <li key={t.id} class="row">
            <button data-testid={`group-type-${t.name}`} onClick={() => selectType(s, t)}>
              <Icon name="copy" size={16} />
              <span>{t.name}</span>
              <span class="muted">{instancesOf(s.model, t.id).length}×</span>
            </button>
            <button data-testid={`group-place-${t.name}`} title="Vložit instanci" onClick={() => place(s, t)}>
              Vložit
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
