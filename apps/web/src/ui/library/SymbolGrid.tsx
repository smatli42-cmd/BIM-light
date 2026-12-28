// Pravá část karty Značky 2D (Z2): záhlaví (název výběru, oddíl · počet), segment zdroje, velikost dlaždic
// a mřížka dlaždic s náhledy. Klik = značka na kurzor (okno se zavře), tažení o pár px = vložit puštěním.
import type { SymbolLibraryItem, SymbolSource } from '@bim-light/core';
import {
  chooseSymbol,
  setLibraryUi,
  type LibraryUi,
  type SourceFilter,
  type TileSize,
} from '../../session/library-state.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Segment, Tile, TileGrid } from './kit.tsx';
import { SymbolPreview } from './SymbolPreview.tsx';
import { TileMenu } from './SymbolMenus.tsx';
import { KIND_NAME, KIND_NOTE } from './SymbolsTab.tsx';

const SOURCE: Record<SymbolSource, string> = { builtin: 'Vestavěná', project: 'Projekt', office: 'Kancelář' };
const SOURCES: readonly (readonly [SourceFilter, string, string])[] = [
  ['all', 'Vše', 'Všechny zdroje'],
  ['builtin', 'Vestavěné', 'Vestavěná sada programu'],
  ['project', 'Projekt', 'Značky tohoto projektu'],
  ['office', 'Kancelář', 'Sada kanceláře'],
];
const SIZES: readonly (readonly [TileSize, preact.ComponentChildren, string])[] = [
  ['small', <Icon name="tiles-small" size={16} />, 'Malé dlaždice'],
  ['large', <Icon name="tiles-large" size={16} />, 'Velké dlaždice'],
];

/** „1 značka“, „3 značky“, „5 značek“. */
const count = (n: number) => `${n} ${n === 1 ? 'značka' : n >= 2 && n <= 4 ? 'značky' : 'značek'}`;
const mm = (n: number) => n.toLocaleString('cs-CZ');
/** Tah o víc než tolik px = přetažení do výkresu (ne klik). */
const DRAG_PX = 6;

/** Klik, nebo tažení: po pohybu za práh se okno zavře a značka se vloží puštěním ve výkresu. */
export function startSymbolPick(s: Session, id: string, e: PointerEvent) {
  // Bez preventDefault: potlačil by navazující mouseup, kterým plátno značku při tažení vloží.
  if (e.button !== 0) return;
  const x0 = e.clientX;
  const y0 = e.clientY;
  const end = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
  };
  const move = (m: PointerEvent) => {
    if (Math.hypot(m.clientX - x0, m.clientY - y0) < DRAG_PX) return;
    end();
    chooseSymbol(s, id, true);
  };
  const up = () => {
    end();
    chooseSymbol(s, id);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

function title(s: Session, ui: LibraryUi): [string, string] {
  if (ui.query.trim()) return ['Hledání', `„${ui.query.trim()}“`];
  if (ui.kind === null) return ['Naposledy použité', ''];
  const cat = ui.category ? s.model.symbolCategories?.[ui.category] : undefined;
  return cat
    ? [cat.name, `${KIND_NAME[ui.kind]} značky`]
    : [`${KIND_NAME[ui.kind]} značky`, KIND_NOTE[ui.kind]];
}

function SymbolTile({ s, it, ui }: { s: Session; it: SymbolLibraryItem; ui: LibraryUi }) {
  return (
    <Tile
      name={it.name}
      size={`${mm(it.width)} × ${mm(it.height)} mm`}
      source={<span class={`lib-src ${it.source}`}>{SOURCE[it.source]}</span>}
      selected={ui.chosen === it.id}
      testid={`lib-tile-${it.id}`}
      preview={<SymbolPreview model={s.model} blockId={it.id} />}
      menu={<TileMenu s={s} it={it} />}
      onPointerDown={(e) => startSymbolPick(s, it.id, e)}
      onContextMenu={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).querySelector<HTMLButtonElement>('.lib-dots')?.click();
      }}
    />
  );
}

/** Celý oddíl bez vybrané kategorie: značky po kategoriích pod nadpisy. */
function groups(s: Session, ui: LibraryUi, items: SymbolLibraryItem[]): [string, SymbolLibraryItem[]][] {
  if (ui.kind === null || ui.category || ui.query.trim()) return [['', items]];
  const cats = Object.values(s.model.symbolCategories ?? {})
    .filter((c) => c.kind === ui.kind)
    .sort((a, b) => a.order - b.order);
  const out: [string, SymbolLibraryItem[]][] = cats.map((c) => [
    c.name,
    items.filter((x) => x.category === c.id),
  ]);
  out.push(['Bez kategorie', items.filter((x) => !cats.some((c) => c.id === x.category))]);
  return out.filter(([, xs]) => xs.length);
}

export function SymbolGrid({ s, ui, items }: { s: Session; ui: LibraryUi; items: SymbolLibraryItem[] }) {
  const [name, note] = title(s, ui);
  return (
    <main class="lib-main">
      <header class="lib-main-head">
        <strong class="lib-main-title">{name}</strong>
        <span class="muted">{[count(items.length), note].filter(Boolean).join(' · ')}</span>
        <span class="lib-main-tools">
          <Segment
            value={ui.source}
            items={SOURCES}
            testid="lib-source"
            onChange={(source) => setLibraryUi(s, { source })}
          />
          <Segment
            value={ui.size}
            items={SIZES}
            testid="lib-size"
            onChange={(size) => setLibraryUi(s, { size })}
          />
        </span>
      </header>
      <div class="lib-scroll">
        {!items.length && (
          <p class="muted lib-empty">Žádná značka. Novou nakresli tlačítkem Nová značka… dole.</p>
        )}
        {groups(s, ui, items).map(([head, xs]) => (
          <section key={head}>
            {head && (
              <h4 class="lib-group">
                {head}
                <span class="muted">{count(xs.length)}</span>
              </h4>
            )}
            <TileGrid large={ui.size === 'large'} testid="lib-grid">
              {xs.map((it) => (
                <SymbolTile key={it.id} s={s} it={it} ui={ui} />
              ))}
            </TileGrid>
          </section>
        ))}
      </div>
    </main>
  );
}
