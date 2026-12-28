// Společné části seznamu typů popisek v Editoru typů (maketa P10, P11): pro který prvek je nový typ, duplikování
// a nabídka „⋯“ (výchozí typ, výchozí podoba, smazání).
import {
  builtinLabelType,
  defaultLabelType,
  footingSpotOf,
  LABEL_SPOTS,
  labelTypesFor,
  type LabelTarget,
  type LabelType,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { MenuItem, MenuSep } from '../kit/Menu.tsx';
import { askDeleteType } from './DeleteLabelType.tsx';
import { openLabelType } from './state.ts';

/** „Nový typ popisky pro“ … (maketa 10). */
export const NEW_FOR: Readonly<Record<LabelTarget, string>> = {
  furniture: 'Nábytek',
  window: 'Okno',
  door: 'Dveře',
  wall: 'Stěnu',
  footing: 'Základ',
  fixture: 'Zařizovací předmět',
};

export function duplicateLabel(s: Session, type: LabelType) {
  const r = s.run('labelType.duplicate', { typeId: type.id });
  if (r.ok) openLabelType(s, r.created[0], true);
}

/** Výchozí typ: dveře mají místa dvě, každé se nastaví zvlášť. */
const defaultChoices = (t: LabelType) =>
  t.target === 'door'
    ? ([
        {
          spot: 'door.label',
          label: 'Nastavit jako výchozí v ose dveří',
          testid: 'label-type-default-axis',
          params: { place: 'axis' },
        },
        {
          spot: 'door.tag',
          label: 'Nastavit jako výchozí před dveřmi',
          testid: 'label-type-default-tag',
          params: { place: 'tag' },
        },
      ] as const)
    : ([
        {
          spot: t.target === 'footing' ? footingSpotOf(t) : LABEL_SPOTS[t.target][0],
          label: 'Nastavit jako výchozí',
          testid: 'label-type-default',
          params: {},
        },
      ] as const);

/** Položky „Další“ bez Duplikovat (společné pro obě podoby okna). */
export function LabelMore({ s, type, close }: { s: Session; type: LabelType; close: () => void }) {
  const { display } = s.model;
  const stock = builtinLabelType(type.id);
  const changed = !!stock && JSON.stringify(stock) !== JSON.stringify(type);
  const last = labelTypesFor(display, type.target).length < 2;
  const item = (run: () => void) => () => (close(), run());
  return (
    <>
      {defaultChoices(type).map((c) => (
        <MenuItem
          key={c.testid}
          icon="tpl-ok"
          label={c.label}
          disabled={defaultLabelType(display, c.spot).id === type.id}
          testid={c.testid}
          onClick={item(() => s.run('labelType.setDefault', { typeId: type.id, ...c.params }))}
        />
      ))}
      <MenuItem
        icon="undo"
        label="Vrátit výchozí podobu"
        disabled={!changed}
        title={stock ? undefined : 'Vlastní typ výchozí podobu nemá'}
        testid="label-type-reset"
        onClick={item(() => s.run('labelType.reset', { typeId: type.id }))}
      />
      <MenuSep />
      <MenuItem
        icon="trash"
        label="Smazat…"
        disabled={last}
        title={last ? 'Poslední typ smazat nejde' : undefined}
        testid="label-type-delete"
        onClick={item(() => askDeleteType(s, type))}
      />
    </>
  );
}
