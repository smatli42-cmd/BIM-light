// Pravá část karty Nábytek (maketa docs/maketa-moje-atypy.md bod 1, obrazovka Main): záhlaví (kategorie,
// „Moje atypy · N položek“), přepínač 3D / Pohled, velikost dlaždic a dlaždice s náhledem, odznakem „ve výkresu
// N×“, rozměry a verzí. Klik = kus na kurzor (okno se zavře), tažení = vložit puštěním; ⋯ = správa.
import {
  cabinetTemplate,
  summarizeAtypEntry,
  type AtypEntry,
  type FurnitureItem,
  type LibraryRow,
} from '@bim-light/core';
import {
  setFurnitureUi,
  type FurnitureUi,
  type FurnitureView,
} from '../../../session/furniture-library-state.ts';
import { closeLibrary, type TileSize } from '../../../session/library-state.ts';
import { openCabinetEditor } from '../../../session/section-windows.ts';
import type { Session } from '../../../session/session.ts';
import { Thumb } from '../../cabinet-editor/TemplatePick.tsx';
import { insertFurniture } from '../../furniture/insert-furniture.ts';
import { Icon } from '../../icons/Icon.tsx';
import { Segment, Tile, TileGrid } from '../kit.tsx';
import { FurnitureTileMenu } from './FurnitureMenus.tsx';
import { FurniturePreview } from './FurniturePreview.tsx';
import { startTileDrag } from './tile-drag.ts';
import { usageBadge } from './ItemCopies.tsx';
import { addBrowserAtyps, browserOnlyAtyps, libraryRow } from '../../../session/atyp-library.ts';
import { linkCopies } from '../../../session/atyp-link.ts';

const VIEWS: readonly (readonly [FurnitureView, preact.ComponentChildren, string])[] = [
  ['3d', '3D', 'Náhled ve 3D (kosoúhle)'],
  ['front', 'Pohled', 'Pohled zepředu'],
];
const SIZES: readonly (readonly [TileSize, preact.ComponentChildren, string])[] = [
  ['small', <Icon name="tiles-small" size={16} />, 'Malé dlaždice'],
  ['large', <Icon name="tiles-large" size={16} />, 'Velké dlaždice'],
];

/** „1 položka“, „3 položky“, „5 položek“. */
export const items = (n: number) => `${n} ${n === 1 ? 'položka' : n >= 2 && n <= 4 ? 'položky' : 'položek'}`;
const mm = (n: number) => Math.round(n).toLocaleString('cs-CZ');

/** Kde položka leží, když není na obou místech. */
const placeNote = (r: LibraryRow | undefined) =>
  !r?.projectId ? 'jen v prohlížeči' : r.browserId ? '' : 'z projektu';

/** Položky, které soubor ani šablona zatím nenesou, a tlačítko, které je do projektu přidá. */
function OnlyHere({ s }: { s: Session }) {
  const n = browserOnlyAtyps(s).length;
  if (!n) return null;
  return (
    <p class="lib-only-here" data-testid="lib-furn-only-here">
      <span>{items(n)} jen v tomto prohlížeči. Soubor a šablona je ponesou, až je přidáš do projektu.</span>
      <button
        type="button"
        class="btn"
        data-testid="lib-furn-to-project"
        onClick={() => {
          const added = addBrowserAtyps(s);
          if (added) s.toast(`Přidáno do projektu: ${items(added)}.`, 'ok');
        }}
      >
        Přidat do projektu
      </button>
    </p>
  );
}

function EntryTile({ s, e, ui }: { s: Session; e: AtypEntry; ui: FurnitureUi }) {
  const sz = summarizeAtypEntry(e).size;
  const badge = usageBadge(linkCopies(s, e.id), e);
  const place = placeNote(libraryRow(s, e.id));
  return (
    <Tile
      name={e.name}
      size={`${mm(sz.width)} × ${mm(sz.depth)} × ${mm(sz.height)}`}
      source={
        <span class="lib-ver" data-testid="lib-furn-place">
          v{e.version}
          {place && ` · ${place}`}
        </span>
      }
      selected={ui.item === e.id}
      testid={`lib-furn-tile-${e.id}`}
      preview={
        <>
          {badge && (
            <span class="lib-badge" data-testid="lib-furn-used">
              {badge}
            </span>
          )}
          <FurniturePreview entry={e} view={ui.view} />
        </>
      }
      menu={<FurnitureTileMenu s={s} e={e} />}
      onPointerDown={(ev) => startTileDrag(s, e.id, ev)}
      onContextMenu={(ev) => {
        ev.preventDefault();
        (ev.currentTarget as HTMLElement).querySelector<HTMLButtonElement>('.lib-dots')?.click();
      }}
    />
  );
}

/** Šablona programu: klik vloží parametrickou skříň / stůl a otevře editor (rozměry se nastaví po vložení). */
function TemplateTile({ s, i }: { s: Session; i: FurnitureItem }) {
  const t = i.source === 'template' ? cabinetTemplate(i.key) : null;
  return (
    <Tile
      name={i.name}
      size={i.size ? `${mm(i.size.width)} × ${mm(i.size.depth)} × ${mm(i.size.height)}` : 'rozměry nastavíš'}
      source={<span class="lib-src">šablona</span>}
      selected={false}
      testid={`lib-furn-template-${i.key}`}
      preview={t ? <Thumb t={t} /> : null}
      menu={null}
      onPointerDown={(ev) => {
        if (ev.button !== 0) return;
        closeLibrary(s);
        const id = insertFurniture(s, i);
        if (id) openCabinetEditor(s, id);
      }}
      onContextMenu={(ev) => ev.preventDefault()}
    />
  );
}

export function FurnitureGrid(p: {
  s: Session;
  ui: FurnitureUi;
  title: string;
  note: string;
  entries: readonly AtypEntry[] | null;
  templates: readonly FurnitureItem[];
}) {
  const { s, ui } = p;
  const n = p.entries ? p.entries.length : p.templates.length;
  return (
    <main class="lib-main">
      <header class="lib-main-head">
        <strong class="lib-main-title" data-testid="lib-furn-title">
          {p.title}
        </strong>
        <span class="muted">{[p.note, items(n)].filter(Boolean).join(' · ')}</span>
        <span class="lib-main-tools">
          <Segment
            value={ui.view}
            items={VIEWS}
            testid="lib-furn-view"
            onChange={(view) => setFurnitureUi(s, { view })}
          />
          <Segment
            value={ui.size}
            items={SIZES}
            testid="lib-furn-size"
            onChange={(size) => setFurnitureUi(s, { size })}
          />
        </span>
      </header>
      <div class="lib-scroll">
        {p.entries && <OnlyHere s={s} />}
        {!n && (
          <p class="muted lib-empty" data-testid="lib-furn-empty">
            Tady zatím nic není. Nový kus: vyber ho ve výkresu › Uložit do knihovny…
          </p>
        )}
        <TileGrid large={ui.size === 'large'} testid="lib-furn-grid">
          {p.entries
            ? p.entries.map((e) => <EntryTile key={e.id} s={s} e={e} ui={ui} />)
            : p.templates.map((i) => <TemplateTile key={i.key} s={s} i={i} />)}
        </TileGrid>
      </div>
    </main>
  );
}
