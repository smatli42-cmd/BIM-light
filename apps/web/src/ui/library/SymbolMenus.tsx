// Nabídky karty Značky 2D (maketa docs/maketa-znacky-2d.md kap. 1; Z2): ⋯ na dlaždici značky a ⋯ na řádku
// kategorie. Otevírá je levý klik (pravý klik na dlaždici jen zkratka navíc); každá volba = příkaz registru.
import type { Model, SymbolLibraryItem } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { openEditor2D } from '../../session/editor2d.ts';
import { closeLibrary } from '../../session/library-state.ts';
import type { Session } from '../../session/session.ts';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuHead, MenuItem, MenuSep } from '../kit/Menu.tsx';

function MoveTo(p: { s: Session; it: SymbolLibraryItem; close: () => void }) {
  const cats = Object.values(p.s.model.symbolCategories ?? {})
    .filter((c) => c.kind === p.it.kind)
    .sort((a, b) => a.order - b.order);
  return (
    <>
      <MenuHead>Přesunout do kategorie</MenuHead>
      {cats.map((c) => (
        <MenuItem
          key={c.id}
          label={c.name}
          testid={`lib-move-${c.id}`}
          checked={p.it.category === c.id}
          onClick={() => {
            p.close();
            p.s.run('block.update', { blockId: p.it.id, category: c.id });
          }}
        />
      ))}
    </>
  );
}

function TileMenuItems(p: { s: Session; it: SymbolLibraryItem; close: () => void }) {
  const [move, setMove] = useState(false);
  if (move) return <MoveTo {...p} />;
  const run = (f: () => void) => () => {
    p.close();
    f();
  };
  return (
    <>
      <MenuItem
        label="Upravit čáry a barvy…"
        disabled
        title="Přijde v další etapě (tabulka čar a barev)"
        onClick={() => undefined}
      />
      <MenuItem
        label="Upravit kresbu v Editoru 2D…"
        testid="lib-tile-edit"
        onClick={run(() => {
          closeLibrary(p.s);
          openEditor2D(p.s, p.it.id);
        })}
      />
      <MenuSep />
      <MenuItem
        label="Duplikovat"
        testid="lib-tile-duplicate"
        onClick={run(() => p.s.run('block.duplicate', { blockId: p.it.id }))}
      />
      <MenuItem label="Přesunout do kategorie" sub testid="lib-tile-move" onClick={() => setMove(true)} />
      <MenuSep />
      <MenuItem
        label="Smazat"
        testid="lib-tile-delete"
        class="danger"
        onClick={run(() => p.s.run('block.delete', { blockId: p.it.id }))}
      />
    </>
  );
}

export function TileMenu(p: { s: Session; it: SymbolLibraryItem }) {
  return (
    <Dropdown button="⋯" class="lib-dots" testid={`lib-tile-menu-${p.it.id}`} title="Volby značky" right>
      {(close) => <TileMenuItems s={p.s} it={p.it} close={close} />}
    </Dropdown>
  );
}

/** ⋯ kategorie: Přejmenovat (výzva s názvem) a Smazat (jen prázdnou – jinak hlášku dá příkaz). */
export function CategoryMenu(p: { s: Session; id: string; model: Model }) {
  const cat = p.model.symbolCategories?.[p.id];
  if (!cat) return null;
  return (
    <Dropdown button="⋯" class="lib-dots small" testid={`lib-cat-menu-${p.id}`} title="Volby kategorie" right>
      {(close) => (
        <>
          <MenuItem
            label="Přejmenovat…"
            testid="lib-cat-rename"
            onClick={() => {
              close();
              const name = window.prompt('Název kategorie', cat.name);
              if (name?.trim()) p.s.run('symbolCategory.update', { categoryId: p.id, name });
            }}
          />
          <MenuItem
            label="Smazat"
            testid="lib-cat-delete"
            class="danger"
            onClick={() => {
              close();
              p.s.run('symbolCategory.delete', { categoryId: p.id });
            }}
          />
        </>
      )}
    </Dropdown>
  );
}
