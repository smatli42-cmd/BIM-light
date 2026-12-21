// Karta „Úprava skupiny“ v liště příkazů (maketa menu skupiny, varianta A1): místo plovoucí lišty. Název
// skupiny, Přidat / Odebrat vybrané (zašedlé, když není co), Zrušit a Hotovo. Model mění jen group.setMembers.
import { leafMembers } from '@bim-light/core';
import { editMembers, finishEdit, groupUi, selectedIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { Glyph } from './glyphs.tsx';

/** Co jde přidat / odebrat: vybrané prvky mimo skupinu a vybraní členové (maketa kap. 8, Rozhodl Fable). */
export function editChoices(s: Session) {
  const e = groupUi(s).edit;
  if (!e) return { add: false, remove: false };
  const members = new Set(leafMembers(s.model, e.groupId));
  const ids = selectedIds(s);
  return { add: ids.some((id) => !members.has(id)), remove: ids.some((id) => members.has(id)) };
}

function CardButton(p: {
  id: 'add' | 'remove' | 'cancel' | 'done';
  name: string;
  tip: string;
  off?: boolean;
  primary?: boolean;
  run: () => void;
}) {
  return (
    <button
      type="button"
      class={p.primary ? 'cr-btn primary' : 'cr-btn'}
      data-testid={`group-edit-${p.id}`}
      title={p.tip}
      disabled={p.off}
      onClick={p.run}
    >
      <Glyph name={p.id} size={20} />
      <span class="cr-label">{p.name}</span>
    </button>
  );
}

export function GroupEditCard({ s }: { s: Session }) {
  const e = groupUi(s).edit;
  const g = e && s.model.groups[e.groupId];
  if (!e || !g) return null;
  const name = s.model.groupTypes[g.typeId]?.name ?? '';
  const can = editChoices(s);
  return (
    <div
      class="cr-group cx"
      data-fixed
      data-testid="group-edit-card"
      onMouseDown={(ev) => ev.stopPropagation()}
    >
      <span class="cxl">
        <Glyph name="group" size={20} />
        <span>
          <small>Úprava skupiny</small>
          <b title={name}>{name}</b>
        </span>
      </span>
      <CardButton
        id="add"
        name="Přidat"
        tip="Přidat vybrané prvky do skupiny"
        off={!can.add}
        run={() => editMembers(s, true)}
      />
      <CardButton
        id="remove"
        name="Odebrat"
        tip="Odebrat vybrané prvky ze skupiny"
        off={!can.remove}
        run={() => editMembers(s, false)}
      />
      <span class="vs" />
      <CardButton id="cancel" name="Zrušit" tip="Zahodit úpravy skupiny" run={() => finishEdit(s, false)} />
      <CardButton
        id="done"
        name="Hotovo"
        tip="Uložit úpravy skupiny"
        primary
        run={() => finishEdit(s, true)}
      />
    </div>
  );
}
