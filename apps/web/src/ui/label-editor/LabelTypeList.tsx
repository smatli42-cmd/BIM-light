// Levý sloupec záložky Popisky (maketa P1, P10, P11): typy po druzích prvků s obrázkem a použitím, Nový typ
// a Další na levý klik. Hledání se ukáže od 12 typů.
import {
  builtinLabelType,
  defaultLabelType,
  defaultSpotsOf,
  LABEL_SPOTS,
  LABEL_TARGET_DEFS,
  LABEL_TARGETS,
  labelTypesFor,
  labelTypeUsage,
  type LabelTarget,
  type LabelType,
} from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { btnClass } from '../kit/Button.tsx';
import { Chevron } from '../kit/Chevron.tsx';
import { MenuHead, MenuItem, MenuSep } from '../kit/Menu.tsx';
import { Popover } from '../kit/Popover.tsx';
import { askDeleteType } from './DeleteLabelType.tsx';
import { LabelThumb } from './LabelThumb.tsx';
import { openLabelType } from './state.ts';
import { TARGET_ICON } from './subject.ts';
import { listedTypes, typeSub } from './texts.ts';

const SEARCH_FROM = 12;
/** „Nový typ popisky pro“ … (maketa 10). */
export const NEW_FOR: Readonly<Record<LabelTarget, string>> = {
  furniture: 'Nábytek',
  window: 'Okno',
  door: 'Dveře',
  wall: 'Stěnu',
};

function TypeRow({ s, type, active }: { s: Session; type: LabelType; active: boolean }) {
  const isDefault = defaultSpotsOf(s.model.display, type).length > 0;
  const row = useRef<HTMLButtonElement>(null);
  // Typ otevřený z info boxu nebo právě založený může ležet pod okrajem seznamu.
  useEffect(() => {
    if (active) row.current?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  return (
    <button
      ref={row}
      type="button"
      class={`le-type${active ? ' on' : ''}`}
      aria-current={active}
      data-testid={`label-type-${type.id}`}
      data-name={type.name}
      onClick={() => openLabelType(s, type.id)}
    >
      <LabelThumb s={s} type={type} />
      <span>
        <b title={type.name}>{type.name}</b>
        <small>{typeSub(isDefault, labelTypeUsage(s.model, type.id))}</small>
      </span>
    </button>
  );
}

export function duplicateLabel(s: Session, type: LabelType) {
  const r = s.run('labelType.duplicate', { typeId: type.id });
  if (r.ok) openLabelType(s, r.created[0], true);
}

function NewMenu({ s, type }: { s: Session; type: LabelType }) {
  return (
    <Popover
      class={btnClass()}
      testid="label-type-new"
      button={
        <>
          <Icon name="tpl-plus" size={16} /> Nový typ <Chevron />
        </>
      }
    >
      {(close) => (
        <>
          <MenuHead>Nový typ popisky pro</MenuHead>
          {LABEL_TARGETS.map((target) => (
            <MenuItem
              key={target}
              icon={TARGET_ICON[target]}
              label={NEW_FOR[target]}
              testid={`label-type-new-${target}`}
              onClick={() => {
                close();
                const r = s.run('labelType.create', { target });
                if (r.ok) openLabelType(s, r.created[0], true);
              }}
            />
          ))}
          <MenuSep />
          <MenuItem
            icon="copy"
            label={`Duplikovat „${type.name}“`}
            testid="label-type-new-copy"
            onClick={() => (close(), duplicateLabel(s, type))}
          />
        </>
      )}
    </Popover>
  );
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
          spot: LABEL_SPOTS[t.target][0],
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

const MoreMenu = ({ s, type }: { s: Session; type: LabelType }) => (
  <Popover
    class={btnClass()}
    testid="label-type-more"
    button={
      <>
        Další <Chevron />
      </>
    }
  >
    {(close) => (
      <>
        <MenuItem
          icon="copy"
          label="Duplikovat"
          testid="label-type-duplicate"
          onClick={() => (close(), duplicateLabel(s, type))}
        />
        <LabelMore s={s} type={type} close={close} />
      </>
    )}
  </Popover>
);

export function LabelTypeList({ s, type }: { s: Session; type: LabelType }) {
  const [q, setQ] = useState('');
  const groups = LABEL_TARGETS.map((t) => ({
    name: LABEL_TARGET_DEFS[t].group,
    types: listedTypes(s.model.display, t),
  }));
  const total = groups.reduce((n, g) => n + g.types.length, 0);
  const want = q.trim().toLocaleLowerCase('cs');
  return (
    <div class="te-list le-list" data-testid="label-types">
      {total >= SEARCH_FROM && (
        <input
          type="search"
          placeholder="Hledat typ…"
          data-testid="label-types-search"
          value={q}
          onInput={(e) => setQ(e.currentTarget.value)}
        />
      )}
      <div class="material-list le-types">
        {groups.map((g) => (
          <div key={g.name}>
            <h6>{g.name}</h6>
            {g.types
              .filter((t) => t.name.toLocaleLowerCase('cs').includes(want))
              .map((t) => (
                <TypeRow key={t.id} s={s} type={t} active={t.id === type.id} />
              ))}
          </div>
        ))}
      </div>
      <div class="le-list-foot">
        <NewMenu s={s} type={type} />
        <MoreMenu s={s} type={type} />
      </div>
    </div>
  );
}
