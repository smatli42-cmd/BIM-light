// Karta Značky 2D okna Knihovna (maketa docs/maketa-znacky-2d.md kap. 1, varianta A; Z2): vlevo hledání,
// Naposledy použité a oddíly Výkresové / Modelové s kategoriemi, vpravo záhlaví, segment zdroje,
// velikost dlaždic a mřížka náhledů. Klik = vybrat a zavřít (značka visí na kurzoru), tažení = vložit puštěním.
import { symbolLibrary, type BlockUnits, type SymbolLibraryItem } from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import { libraryUi, setLibraryUi, type LibraryUi } from '../../session/library-state.ts';
import type { Session } from '../../session/session.ts';
import { CategoryRow, SearchBox, SideSection } from './kit.tsx';
import { CategoryMenu } from './SymbolMenus.tsx';
import { SymbolGrid } from './SymbolGrid.tsx';

export const KIND_NAME: Record<BlockUnits, string> = { paper: 'Výkresové', model: 'Modelové' };
export const KIND_NOTE: Record<BlockUnits, string> = {
  paper: 'pevná velikost na papíře',
  model: 'skutečná velikost',
};

function NewCategory({ s, kind }: { s: Session; kind: BlockUnits }) {
  const [edit, setEdit] = useState(false);
  const closed = useRef(false); // Esc i Enter zavřou pole jednou; následný blur už nic nezaloží
  if (!edit)
    return (
      <button
        type="button"
        class="lib-new-cat"
        data-testid="lib-new-cat"
        onClick={() => ((closed.current = false), setEdit(true))}
      >
        + Nová kategorie
      </button>
    );
  const done = (e: Event) => {
    if (closed.current) return;
    closed.current = true;
    const name = (e.target as HTMLInputElement).value.trim();
    setEdit(false);
    if (!name) return;
    const r = s.run('symbolCategory.create', { name, kind });
    const id = r.ok ? r.created[0] : undefined;
    if (id) setLibraryUi(s, { kind, category: id });
  };
  return (
    <input
      class="lib-new-cat-input"
      data-testid="lib-new-cat-input"
      placeholder={`Název kategorie (${KIND_NAME[kind]})`}
      ref={(el) => el?.focus()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done(e);
        if (e.key === 'Escape') {
          e.stopPropagation();
          closed.current = true;
          setEdit(false);
        }
      }}
      onBlur={done}
    />
  );
}

function Side({ s, ui }: { s: Session; ui: LibraryUi }) {
  const lib = symbolLibrary(s.model);
  return (
    <aside class="lib-side">
      <SearchBox
        value={ui.query}
        placeholder="Hledat značku…"
        testid="lib-search"
        onInput={(query) => setLibraryUi(s, { query })}
      />
      <CategoryRow
        name="Naposledy použité"
        icon="history"
        count={ui.recent.filter((id) => s.model.blocks[id]).length}
        selected={ui.kind === null}
        testid="lib-recent"
        onClick={() => setLibraryUi(s, { kind: null, category: null })}
      />
      {lib.sections.map((sec) => (
        <SideSection
          key={sec.kind}
          icon={sec.kind === 'paper' ? 'sheet' : 'measure'}
          name={KIND_NAME[sec.kind]}
          note={KIND_NOTE[sec.kind]}
          count={sec.count}
          selected={ui.kind === sec.kind && liveCategory(s, ui) === null}
          testid={`lib-sec-${sec.kind}`}
          onClick={() => setLibraryUi(s, { kind: sec.kind, category: null })}
        >
          {sec.categories.map((c) => (
            <CategoryRow
              key={c.id}
              name={c.name}
              count={c.count}
              selected={ui.category === c.id}
              testid={`lib-cat-${c.id}`}
              onClick={() => setLibraryUi(s, { kind: sec.kind, category: c.id })}
              menu={<CategoryMenu s={s} id={c.id} model={s.model} />}
            />
          ))}
        </SideSection>
      ))}
      <NewCategory s={s} kind={ui.kind ?? 'paper'} />
    </aside>
  );
}

/** Vybraná kategorie; která už není (smazaná, krok Zpět), neplatí – ukáže se celý oddíl. */
const liveCategory = (s: Session, ui: LibraryUi) =>
  ui.category && s.model.symbolCategories[ui.category] ? ui.category : null;

/** Značky podle výběru vlevo, hledání a zdroje. */
export function shownSymbols(s: Session, ui: LibraryUi): SymbolLibraryItem[] {
  const all = symbolLibrary(s.model, ui.query).symbols.filter(
    (x) => ui.source === 'all' || x.source === ui.source,
  );
  if (ui.query.trim()) return all;
  if (ui.kind === null) return ui.recent.flatMap((id) => all.filter((x) => x.id === id));
  const cat = liveCategory(s, ui);
  return all.filter((x) => x.kind === ui.kind && (!cat || x.category === cat));
}

export function SymbolsTab({ s }: { s: Session }) {
  const ui = libraryUi(s);
  return (
    <div class="lib-body">
      <Side s={s} ui={ui} />
      <SymbolGrid s={s} ui={ui} items={shownSymbols(s, ui)} />
    </div>
  );
}
