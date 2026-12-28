// Dlaždice Nábytek: Moje atypy, vlastní šablony projektu a šablony programu v jednom seznamu. Klik dá kus na kurzor
// a tažení ho vloží puštěním jako v okně Knihovna › Nábytek; správa (kategorie, ⋯, import, export) je v okně.
import {
  cabinetTemplate,
  furnitureCatalog,
  partMountOf,
  summarizeAtypEntry,
  type AtypEntry,
  type CustomTemplate,
  type FurnitureItem,
} from '@bim-light/core';
import { atypLibraryState } from '../../../session/atyp-library.ts';
import { chooseFurniture } from '../../../session/furniture-library-state.ts';
import { openLibrary } from '../../../session/library-state.ts';
import { openCabinetEditor } from '../../../session/section-windows.ts';
import type { Session } from '../../../session/session.ts';
import { setSidePanel } from '../../../session/side-panel.ts';
import { openTemplateEditor } from '../../../session/template-editor.ts';
import { Thumb } from '../../cabinet-editor/TemplatePick.tsx';
import { insertFurniture } from '../../furniture/insert-furniture.ts';
import { Icon } from '../../icons/Icon.tsx';
import { Button } from '../../kit/Button.tsx';
import { FurniturePreview } from '../../library/furniture/FurniturePreview.tsx';
import { TemplateFront } from '../../library/furniture/OwnTemplates.tsx';
import { startTileDrag } from '../../library/furniture/tile-drag.ts';
import { placeTemplate } from '../../template-editor/TemplateMenu.tsx';
import { found } from '../../type-editor/shell/keys.ts';
import type { LibKind, LibRow } from './types.ts';

const mm = (n: number) => Math.round(n).toLocaleString('cs-CZ');
const sizeText = (z: { width: number; depth: number; height: number }) =>
  `${mm(z.width)} × ${mm(z.depth)} × ${mm(z.height)}`;
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'cs');

const entryRow = (s: Session, e: AtypEntry): LibRow => ({
  id: e.id,
  testid: `library-atyp-${e.id}`,
  name: e.name,
  note: 'můj kus',
  title: `${sizeText(summarizeAtypEntry(e).size)}: klikni a pak do výkresu, nebo přetáhni`,
  swatch: () => <FurniturePreview entry={e} view="3d" />,
  onClick: () => chooseFurniture(s, e.id),
  onTake: (ev) => {
    if (ev.button !== 0) return;
    startTileDrag(s, e.id, ev);
    setSidePanel(s, { taken: true });
  },
});

function ownRow(s: Session, t: CustomTemplate): LibRow {
  const edit = () => openTemplateEditor(s, t.id);
  // Díl nábytku (podnož, úchytka) ani prázdná šablona se do výkresu nevkládá – klik ji otevře k úpravě.
  const placed = t.parts.length > 0 && !partMountOf(t);
  return {
    id: t.id,
    testid: `library-own-${t.id}`,
    name: t.name,
    note: 'vlastní',
    title: placed ? `${t.name}: klikni a pak do výkresu` : `${t.name}: otevře editor šablony`,
    swatch: () => <TemplateFront s={s} t={t} />,
    onClick: () => {
      if (!placed) return edit();
      placeTemplate(s, t);
      setSidePanel(s, { taken: true });
    },
    edit: { testid: `library-own-edit-${t.id}`, label: `Upravit ${t.name}`, run: edit },
  };
}

function programRow(s: Session, i: FurnitureItem): LibRow {
  const t = i.source === 'template' ? cabinetTemplate(i.key) : null;
  return {
    id: i.key,
    testid: `library-template-${i.key}`,
    name: i.name,
    note: 'šablona',
    title: i.size ? sizeText(i.size) : 'rozměry nastavíš po vložení',
    swatch: () => (t ? <Thumb t={t} /> : <Icon name="cabinet" size={18} />),
    onClick: () => {
      const id = insertFurniture(s, i);
      if (id) openCabinetEditor(s, id);
    },
  };
}

export const FURNITURE_KIND: LibKind = {
  id: 'furniture',
  name: 'Nábytek',
  icon: 'cabinet',
  testid: 'tab-furniture',
  rows: ({ s }, query) => [
    ...[...atypLibraryState().entries.values()]
      .filter((e) => found(`${e.name} ${e.category}`, query))
      .sort(byName)
      .map((e) => entryRow(s, e)),
    ...Object.values(s.model.itemTemplates)
      .filter((t) => found(t.name, query))
      .sort(byName)
      .map((t) => ownRow(s, t)),
    ...furnitureCatalog(s.model)
      .flatMap((g) => g.categories.flatMap((c) => c.items.map((i) => ({ i, text: `${i.name} ${c.name}` }))))
      .filter((x) => found(x.text, query))
      .map((x) => programRow(s, x.i)),
  ],
  foot: ({ s }) => (
    <>
      <Button testid="library-new-cabinet" onClick={() => s.setTool('newFurniture')}>
        Nová skříň
      </Button>
      <Button testid="library-furniture-window" onClick={() => openLibrary(s, 'furniture')}>
        Knihovna nábytku…
      </Button>
    </>
  ),
};
