// Pole „Popiska“ v info boxu prvku (docs/navrh-editor-popisek.md 5.5): typ popisky vybraných kusů s obrázkem, jiný
// typ jen pro ně, kopie typu a odkaz do editoru. Společné pro okna, dveře (P3) a stěny (P4).
import { labelTypeUsage, type Id, type LabelType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { MenuItem, MenuSep } from '../kit/Menu.tsx';
import { editLabelType, openLabelType, setLabelUi } from '../label-editor/state.ts';
import { sizeMm, usedCount } from '../label-editor/texts.ts';
import { TypePick } from '../label-editor/TypePick.tsx';

interface Props {
  s: Session;
  label: string;
  /** Typ popisky každého vybraného kusu. */
  types: readonly LabelType[];
  /** Výchozí typ místa. */
  usual: LabelType;
  /** Styl pohledu popisku teď nekreslí. */
  hidden?: boolean;
  /** Koho se příkazy týkají: elementIds, u dveří i místo. */
  target: { readonly elementIds: readonly Id[]; readonly place?: string };
  /** Kus, na kterém editor typ ukáže. */
  pieceId: Id;
  /** Id pro testy; '' = celé pole, pick / copy / edit = ovládání. */
  testid: (part: '' | 'pick' | 'copy' | 'edit') => string;
}

export function LabelTypeField(p: Props) {
  const { s, label, usual, target, pieceId, testid } = p;
  const type = p.types[0] as LabelType;
  const same = p.types.every((t) => t.id === type.id);
  const used = usedCount(labelTypeUsage(s.model, type.id));
  const note = type.id === usual.id ? 'výchozí · ' : '';
  return (
    <div class="le-spot" data-testid={testid('')}>
      <span>{label}</span>
      <TypePick
        s={s}
        value={type}
        {...(!same && { title: 'Různé typy' })}
        sub={`${note}${p.hidden ? 'teď skrytá' : sizeMm(type)}`}
        head={label}
        note={(t) => (t.id === usual.id ? 'výchozí' : '')}
        testid={testid('pick')}
        on={(t) => s.run('label.setType', { ...target, typeId: t.id === usual.id ? null : t.id })}
      >
        {(close) => (
          <>
            <MenuSep />
            <MenuItem
              icon="copy"
              label="Nový typ z tohoto…"
              testid={testid('copy')}
              onClick={() => {
                close();
                const r = s.run('labelType.duplicate', { typeId: type.id, ...target });
                setLabelUi(s, { pieceId, offset: null });
                if (r.ok) openLabelType(s, r.created[0], true);
              }}
            />
            <MenuSep />
            <p class="le-menu-foot">
              Jiný typ dostane jen {target.elementIds.length === 1 ? 'tenhle kus' : 'výběr'}. Úprava typu
              změní {used === 1 ? 'jen tuhle popisku' : `všechny jeho popisky (${used})`}.
            </p>
          </>
        )}
      </TypePick>
      <Button kind="link" testid={testid('edit')} onClick={() => editLabelType(s, type, pieceId)}>
        Upravit typ popisky…
      </Button>
    </div>
  );
}
