// Okno Knihovna (maketa docs/maketa-znacky-2d.md, varianta 1 rámu z makety Moje atypy; Z2, ?flags=znacky-menu):
// hlavička „Knihovna“ s kartami Nábytek | Značky 2D, obsah karty, patička. Karta Nábytek = A5b-1
// (maketa docs/maketa-moje-atypy.md, ?flags=moje-atypy); bez přepínače znacky-menu je jen ona.
import { flag } from '../../flags.ts';
import { newSymbol } from '../../session/editor2d.ts';
import { closeLibrary, libraryUi, setLibraryUi, type LibraryTab } from '../../session/library-state.ts';
import { hasDxfSample, openDxfSample, pickDxf } from '../../session/dxf-import.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { Dialog } from '../kit/Dialog.tsx';
import { useSession } from '../use-session.ts';
import { FurnitureTab } from './furniture/FurnitureTab.tsx';
import { SymbolsTab } from './SymbolsTab.tsx';
import type { ImportRow } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { exportAtypLibrary, planAtypImport } from '../../session/atyp-library.ts';
import { ImportDialog } from './furniture/ImportDialog.tsx';

const TABS: readonly (readonly [LibraryTab, string, IconName])[] = [
  ['furniture', 'Nábytek', 'book'],
  ['symbols', 'Značky 2D', 'symbol'],
];

function Tabs({ s, tab }: { s: Session; tab: LibraryTab }) {
  return (
    <span class="lib-tabs" role="tablist">
      {TABS.filter(([id]) => id === 'furniture' || flag('znacky-menu')).map(([id, label, icon]) => (
        <button
          key={id}
          type="button"
          role="tab"
          class="lib-tab"
          aria-selected={tab === id}
          data-testid={`lib-tab-${id}`}
          onClick={() => setLibraryUi(s, { tab: id })}
        >
          <Icon name={icon} size={16} />
          {label}
        </button>
      ))}
      {tab === 'symbols' && (
        <span class="muted lib-head-hint">
          Klikni na značku a pak do výkresu, nebo ji do výkresu přetáhni.
        </span>
      )}
    </span>
  );
}

/** Patička karty Nábytek (maketa obrazovka Main): Importovat…, Exportovat…, nápověda. */
function FurnitureFoot({ s }: { s: Session }) {
  const [plan, setPlan] = useState<{ text: string; rows: ImportRow[] } | null>(null);
  return (
    <>
      {plan && <ImportDialog s={s} text={plan.text} rows={plan.rows} onClose={() => setPlan(null)} />}
      <button
        type="button"
        class="btn"
        data-testid="lib-furn-import"
        onClick={() => void planAtypImport(s).then(setPlan)}
      >
        <Icon name="import" size={16} /> Importovat…
      </button>
      <button
        type="button"
        class="btn"
        data-testid="lib-furn-export-all"
        onClick={() => void exportAtypLibrary(s)}
      >
        <Icon name="export" size={16} /> Exportovat…
      </button>
      <span class="muted lib-foot-hint">
        Klik na kus a pak do výkresu, nebo ho přetáhni. Nový kus: vyber ho ve výkresu › Uložit do knihovny…
      </span>
    </>
  );
}

/** Importovat DXF… (Z4, ?flags=znacky-dxf); v ukázce importu i vymyšlený zkušební soubor. */
function ImportDxf({ s }: { s: Session }) {
  const on = flag('znacky-dxf');
  return (
    <>
      <button
        type="button"
        class="btn"
        disabled={!on}
        title={on ? 'Načte značky ze souboru DXF (každý blok = značka)' : 'Import DXF čeká na schválení (Z4)'}
        data-testid="lib-dxf"
        onClick={() => void pickDxf(s)}
      >
        <Icon name="import" size={16} /> Importovat DXF…
      </button>
      {on && hasDxfSample() && (
        <button type="button" class="btn" data-testid="lib-dxf-sample" onClick={() => openDxfSample(s)}>
          Zkušební soubor DXF
        </button>
      )}
    </>
  );
}

function Foot({ s }: { s: Session }) {
  return (
    <>
      <ImportDxf s={s} />
      <button
        type="button"
        class="btn"
        data-testid="lib-new-symbol"
        onClick={() => {
          closeLibrary(s);
          newSymbol(s);
        }}
      >
        + Nová značka…
      </button>
      <span class="muted lib-foot-hint">Úpravy čar a barev: tlačítko ⋯ na značce.</span>
    </>
  );
}

export function LibraryDialog({ s }: { s: Session }) {
  useSession(s);
  const ui = libraryUi(s);
  if (!ui.open) return null;
  const symbols = ui.tab === 'symbols' && flag('znacky-menu');
  return (
    <Dialog
      title="Knihovna"
      testid="library"
      size="lg"
      class="lib-dialog"
      note={<Tabs s={s} tab={symbols ? 'symbols' : 'furniture'} />}
      onClose={() => closeLibrary(s)}
      footStart={symbols ? <Foot s={s} /> : <FurnitureFoot s={s} />}
      footEnd={
        <button type="button" class="btn" data-testid="lib-close" onClick={() => closeLibrary(s)}>
          Zavřít
        </button>
      }
    >
      {symbols ? <SymbolsTab s={s} /> : <FurnitureTab s={s} />}
    </Dialog>
  );
}
