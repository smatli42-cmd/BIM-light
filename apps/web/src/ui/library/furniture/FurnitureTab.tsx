// Karta Nábytek okna Knihovna (maketa docs/maketa-moje-atypy.md body 1–2, 5; A5b-1, ?flags=moje-atypy): vlevo
// hledání, Naposledy použité, oddíl Moje atypy s kategoriemi (výchozí + vlastní, „+ Nová kategorie“) a sbalitelná
// skupina Šablony programu; uprostřed dlaždice; vpravo panel Položka. Moje atypy = prohlížeč a projekt dohromady (session/atyp-library.ts).
import {
  furnitureCatalog,
  isDefaultCategory,
  libraryCategories,
  type AtypEntry,
  type FurnitureItem,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { manageAtyp } from '../../../session/atyp-library.ts';
import {
  furnitureUi,
  OWN_TEMPLATES_CAT,
  RECENT_CAT,
  setFurnitureUi,
  TEMPLATES_CAT,
  type FurnitureUi,
} from '../../../session/furniture-library-state.ts';
import type { Session } from '../../../session/session.ts';
import { useAtypLibrary } from '../../atyp-library/use-library.ts';
import { CategoryRow, SearchBox, SideSection } from '../kit.tsx';
import { FurnitureGrid } from './FurnitureGrid.tsx';
import { FurnitureCategoryMenu } from './FurnitureMenus.tsx';
import { ItemPanel } from './ItemPanel.tsx';
import { OwnTemplates, OwnTemplatesGrid } from './OwnTemplates.tsx';

const plain = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function NewCategory({ s }: { s: Session }) {
  const [edit, setEdit] = useState(false);
  if (!edit)
    return (
      <button type="button" class="lib-new-cat" data-testid="lib-furn-new-cat" onClick={() => setEdit(true)}>
        + Nová kategorie
      </button>
    );
  let closed = false; // Esc i Enter zavřou pole jednou; následný blur už nic nezaloží
  const done = (e: Event) => {
    if (closed) return;
    closed = true;
    const name = (e.target as HTMLInputElement).value.trim();
    setEdit(false);
    if (name)
      void manageAtyp(s, { op: 'createCategory', name }).then(
        (r) => r.ok && setFurnitureUi(s, { cat: name }),
      );
  };
  return (
    <input
      class="lib-new-cat-input"
      data-testid="lib-furn-new-cat-input"
      placeholder="Název kategorie"
      ref={(el) => el?.focus()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done(e);
        if (e.key === 'Escape') {
          e.stopPropagation();
          closed = true;
          setEdit(false);
        }
      }}
      onBlur={done}
    />
  );
}

function templatesOf(s: Session, q: string): FurnitureItem[] {
  return furnitureCatalog(s.model, q).flatMap((g) => g.categories.flatMap((c) => c.items));
}

function Templates({ s, ui }: { s: Session; ui: FurnitureUi }) {
  return (
    <SideSection
      icon="cabinet"
      name="Šablony programu"
      note="rozměry nastavíš"
      count={templatesOf(s, '').length}
      selected={ui.cat === TEMPLATES_CAT}
      testid="lib-furn-templates"
      onClick={() => setFurnitureUi(s, { cat: TEMPLATES_CAT, templatesOpen: !ui.templatesOpen })}
    >
      {ui.templatesOpen &&
        furnitureCatalog(s.model).flatMap((g) =>
          g.categories.map((c) => (
            <CategoryRow
              key={c.key}
              name={c.name}
              count={c.items.length}
              selected={false}
              testid={`lib-furn-tcat-${c.key}`}
              onClick={() => setFurnitureUi(s, { cat: TEMPLATES_CAT, query: c.name })}
            />
          )),
        )}
    </SideSection>
  );
}

function Side({ s, ui, all }: { s: Session; ui: FurnitureUi; all: readonly AtypEntry[] }) {
  const st = useAtypLibrary(s);
  const cats = libraryCategories(st.categories, all);
  const recent = ui.recent.filter((id) => st.entries.has(id)).length;
  return (
    <aside class="lib-side">
      <SearchBox
        value={ui.query}
        placeholder="Hledat kus nebo sestavu…"
        testid="lib-furn-search"
        onInput={(query) => setFurnitureUi(s, { query })}
      />
      <CategoryRow
        name="Naposledy použité"
        icon="history"
        count={recent}
        selected={ui.cat === RECENT_CAT}
        testid="lib-furn-recent"
        onClick={() => setFurnitureUi(s, { cat: RECENT_CAT, query: '' })}
      />
      <SideSection
        icon="star"
        name="Moje atypy"
        note="tvoje kusy a sestavy"
        count={all.length}
        selected={ui.cat === null}
        testid="lib-furn-mine"
        onClick={() => setFurnitureUi(s, { cat: null, query: '' })}
      >
        {cats.map((c) => (
          <CategoryRow
            key={c}
            name={c}
            icon="folder"
            count={all.filter((e) => e.category === c).length}
            selected={ui.cat === c}
            testid={`lib-furn-cat-${c}`}
            drop={c}
            onClick={() => setFurnitureUi(s, { cat: c, query: '' })}
            menu={isDefaultCategory(c) ? undefined : <FurnitureCategoryMenu s={s} name={c} />}
          />
        ))}
        <NewCategory s={s} />
      </SideSection>
      <OwnTemplates s={s} ui={ui} />
      <Templates s={s} ui={ui} />
    </aside>
  );
}

/** Položky podle výběru vlevo a hledání (hledání bez diakritiky v názvu i kategorii). */
export function shownFurniture(ui: FurnitureUi, all: readonly AtypEntry[]): AtypEntry[] {
  const q = plain(ui.query.trim());
  if (q) return all.filter((e) => plain(`${e.name} ${e.category}`).includes(q));
  if (ui.cat === RECENT_CAT) return ui.recent.flatMap((id) => all.filter((e) => e.id === id));
  return all.filter((e) => ui.cat === null || e.category === ui.cat);
}

function heading(ui: FurnitureUi): [string, string] {
  if (ui.cat === TEMPLATES_CAT) return ['Šablony programu', 'rozměry nastavíš po vložení'];
  if (ui.query.trim()) return ['Hledání', `„${ui.query.trim()}“`];
  if (ui.cat === RECENT_CAT) return ['Naposledy použité', ''];
  return [ui.cat ?? 'Moje atypy', ui.cat ? 'Moje atypy' : 'tvoje kusy a sestavy'];
}

export function FurnitureTab({ s }: { s: Session }) {
  const st = useAtypLibrary(s);
  const ui = furnitureUi(s);
  const all = [...st.entries.values()].sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const templates = ui.cat === TEMPLATES_CAT;
  const [title, note] = heading(ui);
  return (
    <div class="lib-body">
      <Side s={s} ui={ui} all={all} />
      {ui.cat === OWN_TEMPLATES_CAT ? (
        <OwnTemplatesGrid s={s} ui={ui} />
      ) : (
        <FurnitureGrid
          s={s}
          ui={ui}
          title={title}
          note={note}
          entries={templates ? null : shownFurniture(ui, all)}
          templates={templates ? templatesOf(s, ui.query) : []}
        />
      )}
      <ItemPanel s={s} ui={ui} />
    </div>
  );
}
