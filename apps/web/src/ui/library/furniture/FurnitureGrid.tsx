// Pravá část karty Nábytek (maketa docs/maketa-moje-atypy.md bod 1, obrazovka Main): záhlaví (kategorie,
// „Moje atypy · N položek“), přepínač 3D / Pohled, velikost dlaždic a dlaždice s náhledem, odznakem „ve výkresu
// N×“, rozměry a verzí. Klik = kus na kurzor (okno se zavře), tažení = vložit puštěním; ⋯ = správa.
import {
  atypUsage,
  cabinetTemplate,
  summarizeAtypEntry,
  type AtypEntry,
  type FurnitureItem,
} from '@bim-light/core';
import {
  chooseFurniture,
  setFurnitureUi,
  type FurnitureUi,
  type FurnitureView,
} from '../../../session/furniture-library-state.ts';
import { closeLibrary, type TileSize } from '../../../session/library-state.ts';
import { openCabinetEditor } from '../../../session/section-windows.ts';
import type { Session } from '../../../session/session.ts';
import { Thumb } from '../../cabinet-editor/TemplatePick.tsx';
import { insertFurniture } from '../../furniture/FurnitureMenu.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { Segment, Tile, TileGrid } from '../kit.tsx';
import { FurnitureTileMenu } from './FurnitureMenus.tsx';
import { FurniturePreview } from './FurniturePreview.tsx';

const VIEWS: readonly (readonly [FurnitureView, preact.ComponentChildren, string])[] = [
  ['3d', '3D', 'Náhled ve 3D (kosoúhle)'],
  ['front', 'Pohled', 'Pohled zepředu'],
];
const SIZES: readonly (readonly [TileSize, preact.ComponentChildren, string])[] = [
  ['small', <Icon name="tiles-small" size={16} />, 'Malé dlaždice'],
  ['large', <Icon name="tiles-large" size={16} />, 'Velké dlaždice'],
];
const DRAG_PX = 6;

/** „1 položka“, „3 položky“, „5 položek“. */
export const items = (n: number) => `${n} ${n === 1 ? 'položka' : n >= 2 && n <= 4 ? 'položky' : 'položek'}`;
const mm = (n: number) => Math.round(n).toLocaleString('cs-CZ');

/** Klik, nebo tažení přes práh: okno se zavře a kus se vloží puštěním ve výkresu (jako u značek). */
function startPick(s: Session, id: string, e: PointerEvent) {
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
    chooseFurniture(s, id, true);
  };
  const up = () => {
    end();
    chooseFurniture(s, id);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

function EntryTile({ s, e, ui }: { s: Session; e: AtypEntry; ui: FurnitureUi }) {
  const sz = summarizeAtypEntry(e).size;
  const used = atypUsage(s.model, e.id);
  return (
    <Tile
      name={e.name}
      size={`${mm(sz.width)} × ${mm(sz.depth)} × ${mm(sz.height)}`}
      source={<span class="lib-ver">v{e.version}</span>}
      selected={ui.item === e.id}
      testid={`lib-furn-tile-${e.id}`}
      preview={
        <>
          {used > 0 && (
            <span class="lib-badge" data-testid="lib-furn-used">
              ve výkresu {used}×
            </span>
          )}
          <FurniturePreview entry={e} view={ui.view} />
        </>
      }
      menu={<FurnitureTileMenu s={s} e={e} />}
      onPointerDown={(ev) => startPick(s, e.id, ev)}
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
