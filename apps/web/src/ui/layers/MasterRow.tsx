// Řádek Všechny vrstvy nad seznamem (docs/maketa-panel-hladin.md, pravidlo 6): stav nebo zámek všem vrstvám včetně
// skupin anotací, vpravo Rozbalit vše a Sbalit vše. Neposouvá se se seznamem.
import { modeOf, type Id } from '@bim-light/core';
import { ArrowIcon, PadlockIcon, StateIcon } from './LayerIcons.tsx';
import type { LayerOps, PanelTarget } from './layer-ops.ts';
import { tipProps } from './LayerTip.tsx';
import { MODE_LABEL, MODES } from './texts.ts';

interface MasterProps {
  t: PanelTarget;
  ops: LayerOps;
  all: readonly Id[];
}

/** Tři ikony; tmavá je ta, kterou mají všechny vrstvy. */
function MasterStates({ t, ops, all }: MasterProps) {
  const uniform = MODES.find((m) => all.every((id) => modeOf(t.state(id)) === m));
  return MODES.map((mode, i) => (
    <button
      key={mode}
      type="button"
      class={`lc-cell${mode === uniform ? ' lc-on' : ''}`}
      data-testid={`layer-state-${mode}`}
      aria-label={`Všechny vrstvy: ${MODE_LABEL[mode]}`}
      aria-pressed={mode === uniform}
      aria-disabled={ops.readOnly}
      {...tipProps({ text: MODE_LABEL[mode], small: 'klik nastaví všem vrstvám' }, i)}
      onClick={() => ops.setMode(all, mode)}
    >
      <StateIcon mode={mode} />
    </button>
  ));
}

export function MasterRow(p: MasterProps & { expandAll: (open: boolean) => void }) {
  const { t, ops, all } = p;
  const lockText = ops.allLocked ? 'Odemknout všechny vrstvy' : 'Zamknout všechny vrstvy';
  return (
    <div class="lc-row lc-master" data-testid="layers-all">
      <MasterStates t={t} ops={ops} all={all} />
      <button
        type="button"
        class={`lc-lock${ops.allLocked ? ' lc-on' : ''}`}
        data-testid="layer-lock"
        aria-label={lockText}
        aria-pressed={ops.allLocked}
        aria-disabled={ops.readOnly}
        {...tipProps({ text: lockText }, 3)}
        onClick={() => ops.lockAll()}
      >
        <PadlockIcon closed={ops.allLocked} />
      </button>
      <span class="lc-name">
        <span class="lc-text">Všechny vrstvy</span>
      </span>
      {([true, false] as const).map((open) => (
        <button
          key={String(open)}
          type="button"
          class="lc-arrow"
          data-testid={open ? 'layers-expand-all' : 'layers-collapse-all'}
          aria-label={open ? 'Rozbalit vše' : 'Sbalit vše'}
          {...tipProps({ text: open ? 'Rozbalit vše' : 'Sbalit vše' }, 30)}
          onClick={() => p.expandAll(open)}
        >
          <ArrowIcon kind={open ? 'all' : 'none'} />
        </button>
      ))}
    </div>
  );
}
