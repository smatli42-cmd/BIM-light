// Knihovna nábytku (připomínky uživatele 2026-12-11 / 1–3, po vzoru Revitu; od R3 v paletě C › Předmět ›
// Knihovna nábytku…): nahoře hledání a Vytvořit novou skříň, pod tím druhy nábytku po kategoriích (šablony
// a typy z knihovny skříní, furniture.catalog). Položka se vloží do počátku aktivního podlaží a otevře se editor.
import {
  cabinetTemplate,
  furnitureCatalog,
  tableTemplate,
  type FurnitureItem,
  type Id,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { openLibrary } from '../../session/library-state.ts';
import { CABINET_START, createCabinet, startNewCabinet } from '../../session/cabinet-intro.ts';
import { openCabinetEditor } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { MyAtyps } from '../atyp-library/MyAtyps.tsx';
import { Thumb } from '../cabinet-editor/TemplatePick.tsx';
import { IconButton } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { MenuHead, MenuItem, MenuSep } from '../kit/Menu.tsx';

/** Vloží položku: šablona = nová skříň ze šablony (jeden krok Zpět), typ = cabinetType.place. */
export function insertFurniture(s: Session, i: FurnitureItem): Id | null {
  const t = i.source === 'table' ? tableTemplate(i.key) : undefined;
  if (t) {
    const { key: _k, category: _c, ...p } = t;
    const r = s.run('cabinet.createTable', {
      ...p,
      storeyId: s.storeyId,
      point: { x: 0, y: 0 },
      status: s.options.newStatus,
    });
    return r.ok ? (r.created[0] ?? null) : null;
  }
  if (i.source === 'type') {
    const r = s.run('cabinetType.place', {
      typeId: i.key,
      storeyId: s.storeyId,
      point: { x: 0, y: 0 },
      status: s.options.newStatus,
    });
    return r.ok ? (r.created[0] ?? null) : null;
  }
  const mark = s.editor.mark();
  const id = createCabinet(s, CABINET_START);
  if (!id) return null;
  if (!s.run('cabinet.fromTemplate', { cabinetId: id, template: i.key }).ok) return id;
  s.editor.squash(mark, `Nábytek: ${i.name}`);
  return id;
}

function Item({ s, i, done }: { s: Session; i: FurnitureItem; done: (id: Id | null) => void }) {
  const t = i.source === 'template' ? cabinetTemplate(i.key) : null;
  return (
    <li class="furniture-item">
      <MenuItem
        testid="furniture-item"
        dataKey={i.key}
        icon={t ? <Thumb t={t} /> : undefined}
        label={i.name}
        shortcut={i.source === 'type' ? 'knihovna' : 'šablona'}
        title={i.size ? `${i.size.width} × ${i.size.height} × ${i.size.depth} mm` : undefined}
        onClick={() => done(insertFurniture(s, i))}
      />
      {i.source === 'type' && (
        <IconButton
          icon="close"
          label="Smazat z knihovny skříní"
          onClick={() => s.run('cabinetType.delete', { typeId: i.key })}
        />
      )}
    </li>
  );
}

function Catalog({ s, q, done }: { s: Session; q: string; done: (id: Id | null) => void }) {
  return (
    <>
      {furnitureCatalog(s.model, q).map((g) => (
        <section key={g.kind} class="furniture-kind" data-testid={`furniture-kind-${g.kind}`}>
          <MenuHead>{g.name}</MenuHead>
          {!g.categories.length && <p class="muted">Zatím nic – přijde později.</p>}
          {g.categories
            .filter((c) => c.items.length || !q)
            .map((c) => (
              <div key={c.key} class="furniture-cat" data-testid={`furniture-cat-${c.key}`}>
                <span class="furniture-cat-name">{c.name}</span>
                {!c.items.length && (
                  <p class="muted">Prázdná – skříň sem uložíš v editoru (Uložit do knihovny).</p>
                )}
                <ul>
                  {c.items.map((i) => (
                    <Item key={i.key} s={s} i={i} done={done} />
                  ))}
                </ul>
              </div>
            ))}
        </section>
      ))}
    </>
  );
}

/** Seznam nábytku: hledání, nová skříň a katalog po kategoriích (nabídka v liště i knihovna v paletě). */
export function FurnitureList({ s, close }: { s: Session; close: () => void }) {
  const [q, setQ] = useState('');
  const done = (id: Id | null) => {
    close();
    if (id) openCabinetEditor(s, id);
  };
  return (
    <div class="furniture-menu menu" role="menu" data-testid="furniture-menu-list">
      <input
        data-testid="furniture-search"
        placeholder="Hledat nábytek…"
        value={q}
        autoFocus
        onInput={(e) => setQ(e.currentTarget.value)}
        onKeyDown={(e) => e.key === 'Escape' && close()}
      />
      <Button kind="primary" testid="furniture-new-cabinet" onClick={() => (close(), startNewCabinet(s))}>
        Vytvořit novou skříň
      </Button>
      <MenuSep />
      <Catalog s={s} q={q} done={done} />
      <MenuSep />
      {flag('moje-atypy') ? (
        <MenuItem
          testid="furniture-open-library"
          label="Moje atypy – okno Knihovna…"
          onClick={() => (close(), openLibrary(s, 'furniture'))}
        />
      ) : (
        <MyAtyps s={s} q={q} close={close} />
      )}
    </div>
  );
}
