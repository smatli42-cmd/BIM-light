// Vrstvy v pravém panelu R6 (maketa): nahoře výběr kombinace vrstev a vedle jedna nabídka (uložit, přejmenovat,
// přepsat, smazat, nastavení). Příkazy i názvy akcí jsou společné s patičkou dnešního panelu (ComboFooter.tsx).
import { slovo } from '../../session/sada-okna.ts';
import type { Session } from '../../session/session.ts';
import { openDimensionSettings } from '../dimension-settings/DimensionSettingsDialog.tsx';
import { openDisplaySettings } from '../display-settings/state.ts';
import { Icon } from '../icons/Icon.tsx';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuItem, MenuSep } from '../kit/Menu.tsx';
import { ComboSelect, NameField, useCombo, type ComboViewOf } from '../LayerCombos.tsx';
import { comboActions, type Combo } from '../layers/ComboFooter.tsx';

function Actions({ c, close }: { c: Combo; close: () => void }) {
  return (
    <>
      <MenuItem
        testid="layer-combo-save-as"
        label="Uložit jako…"
        title="Uloží stavy vrstev tohoto pohledu jako novou kombinaci a pohled ji začne používat"
        onClick={() => (close(), c.askNew())}
      />
      {c.id &&
        comboActions(c).map((a) => (
          <MenuItem
            key={a.id}
            testid={`layer-combo-${a.id}`}
            label={a.label}
            title={a.title}
            disabled={a.disabled === true}
            class={a.id === 'delete' ? 'danger' : ''}
            onClick={() => (close(), a.run())}
          />
        ))}
    </>
  );
}

export function ComboTop(p: { s: Session; view: ComboViewOf; plan: boolean; style: string }) {
  const { s } = p;
  const c = useCombo(s, p.view);
  return (
    <div data-testid="layer-combos">
      <div class="sd-combo">
        <ComboSelect s={s} v={p.view} first={`Podle sady ${p.style}`} />
        <Dropdown
          right
          class="icon-btn"
          testid="layer-combo-menu"
          title="Uložit, přejmenovat nebo smazat kombinaci"
          button={<Icon name="contents" size={18} />}
        >
          {(close) => (
            <>
              <Actions c={c} close={close} />
              {p.plan && (
                <>
                  <MenuSep />
                  <MenuItem
                    testid="layers-display-settings"
                    label="Nastavení zobrazení…"
                    title={`Všechny položky kresby a významy čar, ${slovo('styly', 'sady')} vedle sebe`}
                    onClick={() => (close(), openDisplaySettings(s))}
                  />
                  <MenuItem
                    testid="layers-dim-settings"
                    label="Nastavení kót…"
                    onClick={() => (close(), openDimensionSettings(s))}
                  />
                </>
              )}
            </>
          )}
        </Dropdown>
      </div>
      {c.naming && <NameField naming={c.naming} set={c.setNaming} confirm={c.confirm} />}
    </div>
  );
}

/** Co panel řídí, když to není půdorys (3D, řez, výkres obkladu). */
export const TargetName = ({ name }: { name: string }) => (
  <div class="lc-head">
    <span class="sd-target" data-testid="layers-target">
      {name}
    </span>
  </div>
);

/** Upraveno proti sadě a × Zrušit úpravy: pod seznamem, aby po první úpravě řádky pod myší neposkočily. */
export const ResetLine = ({ reset }: { reset: () => void }) => (
  <div class="lc-head sd-reset">
    <span class="sd-target">Upraveno proti sadě</span>
    <button
      type="button"
      class="lc-link"
      data-testid="layers-reset"
      title="Zrušit místní úpravy"
      onClick={reset}
    >
      × Zrušit úpravy
    </button>
  </div>
);
