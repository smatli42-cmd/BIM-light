// Patička panelu Vrstvy (docs/maketa-panel-hladin.md, varianta A): kombinace vrstev s akcemi jako odkazy (v úzkém
// panelu Uložit jako… a Další ▾, pravidlo 13) a u půdorysu odkazy do Nastavení zobrazení a kót. Volá stejné
// příkazy z LayerCombos.tsx.
import type { Session } from '../../session/session.ts';
import { openDimensionSettings } from '../dimension-settings/DimensionSettingsDialog.tsx';
import { openDisplaySettings } from '../display-settings/state.ts';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuItem } from '../kit/Menu.tsx';
import { ComboSelect, NameField, useCombo, type ComboViewOf } from '../LayerCombos.tsx';
import { slovo } from '../../session/sada-okna.ts';

export type Combo = ReturnType<typeof useCombo>;

interface Action {
  readonly id: 'rename' | 'overwrite' | 'delete';
  readonly label: string;
  readonly title: string;
  readonly disabled?: boolean;
  run(): void;
}

export const comboActions = (c: Combo): Action[] => [
  { id: 'rename', label: 'Přejmenovat', title: `Přejmenuje kombinaci ${c.name}`, run: c.askRename },
  {
    id: 'overwrite',
    label: 'Přepsat',
    title: `Zapíše úpravy tohoto pohledu do kombinace ${c.name} (platí ve všech pohledech s ní)`,
    disabled: !c.modified,
    run: c.overwrite,
  },
  {
    id: 'delete',
    label: 'Smazat',
    title: `Smaže kombinaci ${c.name}; výchozí kombinaci ${slovo('stylu', 'sady')} smazat nejde`,
    run: c.remove,
  },
];

function ComboLinks({ c }: { c: Combo }) {
  const more = c.id ? comboActions(c) : [];
  return (
    <div class="lc-links">
      <button
        type="button"
        class="lc-link"
        data-testid="layer-combo-save-as"
        title="Uloží stavy vrstev tohoto pohledu jako novou kombinaci a pohled ji začne používat"
        onClick={c.askNew}
      >
        Uložit jako…
      </button>
      {more.map((a) => (
        <button
          key={a.id}
          type="button"
          class={`lc-link lc-wide${a.id === 'delete' ? ' lc-danger' : ''}`}
          data-testid={`layer-combo-${a.id}`}
          title={a.title}
          disabled={a.disabled}
          onClick={a.run}
        >
          {a.label}
        </button>
      ))}
      {more.length > 0 && (
        <span class="lc-narrow">
          <Dropdown button="Další ▾" class="lc-link" testid="layer-combo-more" fit>
            {(close) =>
              more.map((a) => (
                <MenuItem
                  key={a.id}
                  label={a.label}
                  title={a.title}
                  testid={`layer-combo-more-${a.id}`}
                  disabled={a.disabled === true}
                  class={a.id === 'delete' ? 'danger' : ''}
                  onClick={() => (close(), a.run())}
                />
              ))
            }
          </Dropdown>
        </span>
      )}
    </div>
  );
}

export function ComboFooter({ s, view, plan }: { s: Session; view: ComboViewOf; plan: boolean }) {
  const c = useCombo(s, view);
  return (
    <div class="lc-foot" data-testid="layer-combos">
      <div class="lc-foot-head">
        <span>Kombinace vrstev</span>
        {c.modified && (
          <span class="lc-mod" data-testid="layer-combo-modified" title="Pohled má vlastní úpravy vrstev" />
        )}
      </div>
      <ComboSelect s={s} v={view} />
      {c.naming ? (
        <NameField naming={c.naming} set={c.setNaming} confirm={c.confirm} />
      ) : (
        <ComboLinks c={c} />
      )}
      {plan && (
        <div class="lc-links lc-settings">
          <button
            type="button"
            class="lc-link"
            data-testid="layers-display-settings"
            title={`Všechny položky kresby (i co je vidět u oken a dveří) a významy čar, ${slovo('styly', 'sady')} vedle sebe`}
            onClick={() => openDisplaySettings(s)}
          >
            Nastavení zobrazení…
          </button>
          <button
            type="button"
            class="lc-link"
            data-testid="layers-dim-settings"
            onClick={() => openDimensionSettings(s)}
          >
            Nastavení kót…
          </button>
        </div>
      )}
    </div>
  );
}
