// Nabídka ⋯ dlaždice nábytku (maketa docs/maketa-moje-atypy.md bod 5, obrazovka Nabidka): levý klik, pravé
// tlačítko na dlaždici otevře totéž. Vložit do výkresu, Přejmenovat a údaje…, Přesunout do kategorie ›,
// Duplikovat, Exportovat do souboru…, Smazat z knihovny… Správa = jádro manageAtypLibrary (atypLibrary.manage).
import { libraryCategories, type AtypEntry } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { atypLibraryOf, exportAtypLibrary, libraryRow, manageAtyp } from '../../../session/atyp-library.ts';
import { chooseFurniture, setFurnitureUi } from '../../../session/furniture-library-state.ts';
import type { Session } from '../../../session/session.ts';
import { Dropdown } from '../../kit/Dropdown.tsx';
import { MenuHead, MenuItem, MenuSep } from '../../kit/Menu.tsx';

export function deleteFurniture(s: Session, e: AtypEntry) {
  const row = libraryRow(s, e.id);
  const where = !row?.projectId ? 'z prohlížeče' : row.browserId ? 'z prohlížeče i z projektu' : 'z projektu';
  const ask = `Smazat „${e.name}“ z knihovny (${where})? Kusy vložené do výkresů zůstanou (jsou to kopie).`;
  if (!window.confirm(ask)) return;
  setFurnitureUi(s, { item: null });
  void manageAtyp(s, { op: 'delete', id: e.id }).then(
    (r) => r.ok && s.toast(`„${e.name}“ smazáno z knihovny.`),
  );
}

export async function duplicateFurniture(s: Session, e: AtypEntry) {
  const { entry } = await manageAtyp(s, { op: 'duplicate', id: e.id });
  if (entry) setFurnitureUi(s, { item: entry.id });
}

function MoveTo({ s, ...p }: { s: Session; e: AtypEntry; close: () => void }) {
  const st = atypLibraryOf(s);
  return (
    <>
      <MenuHead>Přesunout do kategorie</MenuHead>
      {libraryCategories(st.categories, [...st.entries.values()]).map((c) => (
        <MenuItem
          key={c}
          label={c}
          testid={`lib-furn-move-${c}`}
          checked={p.e.category === c}
          onClick={() => {
            p.close();
            if (c !== p.e.category) void manageAtyp(s, { op: 'move', id: p.e.id, category: c });
          }}
        />
      ))}
    </>
  );
}

function Items(p: { s: Session; e: AtypEntry; close: () => void }) {
  const [move, setMove] = useState(false);
  if (move) return <MoveTo {...p} />;
  const run = (f: () => void) => () => {
    p.close();
    f();
  };
  return (
    <>
      <MenuItem
        label="Vložit do výkresu"
        testid="lib-furn-place"
        onClick={run(() => chooseFurniture(p.s, p.e.id))}
      />
      <MenuItem
        label="Přejmenovat a údaje…"
        testid="lib-furn-rename"
        onClick={run(() => setFurnitureUi(p.s, { item: p.e.id }))}
      />
      <MenuItem label="Přesunout do kategorie" sub testid="lib-furn-move" onClick={() => setMove(true)} />
      <MenuItem
        label="Duplikovat"
        testid="lib-furn-duplicate"
        onClick={run(() => void duplicateFurniture(p.s, p.e))}
      />
      <MenuItem
        label="Exportovat do souboru…"
        testid="lib-furn-export"
        onClick={run(() => void exportAtypLibrary(p.s, p.e.id))}
      />
      <MenuSep />
      <MenuItem
        label="Smazat z knihovny…"
        testid="lib-furn-delete"
        class="danger"
        onClick={run(() => deleteFurniture(p.s, p.e))}
      />
    </>
  );
}

export function FurnitureTileMenu(p: { s: Session; e: AtypEntry }) {
  return (
    <Dropdown button="⋯" class="lib-dots" testid={`lib-furn-menu-${p.e.id}`} title="Volby položky" right>
      {(close) => <Items s={p.s} e={p.e} close={close} />}
    </Dropdown>
  );
}

/** ⋯ vlastní kategorie: Přejmenovat… a Smazat (jen prázdnou – jinak hlášku dá jádro). */
export function FurnitureCategoryMenu(p: { s: Session; name: string }) {
  return (
    <Dropdown
      button="⋯"
      class="lib-dots small"
      testid={`lib-furn-cat-menu-${p.name}`}
      title="Volby kategorie"
      right
    >
      {(close) => (
        <>
          <MenuItem
            label="Přejmenovat…"
            testid="lib-furn-cat-rename"
            onClick={() => {
              close();
              const name = window.prompt('Název kategorie', p.name)?.trim();
              if (name && name !== p.name)
                void manageAtyp(p.s, { op: 'renameCategory', from: p.name, name }).then(
                  (r) => r.ok && setFurnitureUi(p.s, { cat: name }),
                );
            }}
          />
          <MenuItem
            label="Smazat"
            testid="lib-furn-cat-delete"
            class="danger"
            onClick={() => {
              close();
              void manageAtyp(p.s, { op: 'deleteCategory', name: p.name }).then(
                (r) => r.ok && setFurnitureUi(p.s, { cat: null }),
              );
            }}
          />
        </>
      )}
    </Dropdown>
  );
}
