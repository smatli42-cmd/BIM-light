// Položky nabídky Nastavení ▾ pro pravý panel R6 (maketa): O projektu… (sekce Údaje) a Panel vpravo.
import type { Session } from '../../session/session.ts';
import { openSide, setPanelMode, sidePanel, type PanelMode } from '../../session/side-panel.ts';
import { MenuItem } from '../kit/Menu.tsx';

interface P {
  s: Session;
  close: () => void;
}

export const AboutProjectItem = ({ s, close }: P) => (
  <MenuItem
    testid="settings-about"
    label="O projektu…"
    title="Údaje o projektu v panelu vpravo"
    onClick={() => (close(), openSide(s, 'info'))}
  />
);

const MODES: readonly (readonly [PanelMode, string])[] = [
  ['slide', 'vyjíždí'],
  ['beside', 'vedle výkresu'],
];

/** Panel vpravo: vyjíždí | vedle výkresu; přepne se hned a nabídka se zavře. */
export const PanelModeItems = ({ s, close }: P) => (
  <>
    <div class="sd-menu-row" role="group" aria-label="Panel vpravo">
      <span>Panel vpravo</span>
      <span class="seg">
        {MODES.map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            data-testid={`settings-panel-${mode}`}
            aria-pressed={sidePanel(s).mode === mode}
            onClick={() => (close(), setPanelMode(s, mode))}
          >
            {label}
          </button>
        ))}
      </span>
    </div>
    <p class="sd-menu-note">Na velkém okně je vedle výkresu vždy.</p>
  </>
);
