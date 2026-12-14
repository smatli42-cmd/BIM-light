// Menu pravého tlačítka na dílu dělení ploch ve výkresu obkladu (návrh dělení ploch 3.3): totéž co info box
// › Plocha povrchu – rozdělit svisle / vodorovně / šikmo, sloučit vybrané, zrušit dělení. Esc nebo klik jinam zavře.
import type { Session } from '../../session/session.ts';
import { freeBlockedOn } from './ElevationTools.tsx';
import { divideFree, dividePart, mergeSelected, selectedParts, unmergeSelected } from './part-actions.ts';

export function PartMenu({ s }: { s: Session }) {
  const at = s.elevationEdit.menu;
  const x = selectedParts(s);
  if (!at || !x) return null;
  const close = () => {
    delete s.elevationEdit.menu;
    s.changed();
  };
  const act = (f: () => void) => () => {
    delete s.elevationEdit.menu;
    f();
    s.changed();
  };
  return (
    <div
      class="part-menu"
      data-testid="elevation-part-menu"
      style={{ left: `${at.x}px`, top: `${at.y}px` }}
      onMouseLeave={close}
    >
      <button data-testid="part-menu-v" onClick={act(() => dividePart(s, 'v'))}>
        Rozdělit svisle
      </button>
      <button data-testid="part-menu-h" onClick={act(() => dividePart(s, 'h'))}>
        Rozdělit vodorovně
      </button>
      <button
        data-testid="part-menu-free"
        disabled={!!freeBlockedOn(s)}
        title={freeBlockedOn(s) ?? 'Zapne Dělit šikmo: ve výkresu klikni dva body'}
        onClick={act(() => divideFree(s))}
      >
        Rozdělit šikmo
      </button>
      <button
        data-testid="part-menu-merge"
        disabled={x.ids.length < 2}
        title="Sloučí vybrané díly (Shift+klik přidá díl); jen díly se společnou hranou"
        onClick={act(() => mergeSelected(s))}
      >
        Sloučit vybrané ({x.ids.length})
      </button>
      <button data-testid="part-menu-unmerge" onClick={act(() => unmergeSelected(s))}>
        Zrušit dělení dílu
      </button>
    </div>
  );
}
