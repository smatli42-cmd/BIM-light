// Panel Položka vpravo v kartě Nábytek (maketa docs/maketa-moje-atypy.md bod 5, obrazovka Sprava): náhled,
// Název a Kategorie (zápis po Enter / opuštění pole), druh a rozměry, verze a datum uložení, ve výkresu N×,
// Vložit do výkresu, Duplikovat, Exportovat…, Smazat. Otevře ho ⋯ › Přejmenovat a údaje…
import {
  ATYP_KIND_NAMES,
  atypUsage,
  libraryCategories,
  summarizeAtypEntry,
  type AtypEntry,
} from '@bim-light/core';
import { atypLibraryState, exportAtypLibrary, manageAtyp } from '../../../session/atyp-library.ts';
import {
  chooseFurniture,
  setFurnitureUi,
  type FurnitureUi,
} from '../../../session/furniture-library-state.ts';
import type { Session } from '../../../session/session.ts';
import { Icon, IconButton } from '../../icons/Icon.tsx';
import { deleteFurniture, duplicateFurniture } from './FurnitureMenus.tsx';
import { FurniturePreview } from './FurniturePreview.tsx';

const KIND_ONE = { cabinet: 'Skříňka', table: 'Stůl', assembly: 'Nábytková sestava' } as const;
const mm = (n: number) => Math.round(n).toLocaleString('cs-CZ');

function NameField({ s, e }: { s: Session; e: AtypEntry }) {
  const commit = (el: HTMLInputElement) => {
    const name = el.value.trim();
    if (!name) el.value = e.name;
    else if (name !== e.name) void manageAtyp(s, { op: 'rename', id: e.id, name });
  };
  return (
    <input
      key={`${e.id}:${e.name}`}
      data-testid="lib-item-name"
      defaultValue={e.name}
      onKeyDown={(ev) => ev.key === 'Enter' && commit(ev.currentTarget)}
      onBlur={(ev) => commit(ev.currentTarget)}
    />
  );
}

function Actions({ s, e }: { s: Session; e: AtypEntry }) {
  return (
    <>
      <button
        type="button"
        class="btn primary"
        data-testid="lib-item-place"
        onClick={() => chooseFurniture(s, e.id)}
      >
        <Icon name="select" size={16} /> Vložit do výkresu
      </button>
      <span class="lib-sec-foot">
        <button
          type="button"
          class="btn"
          data-testid="lib-item-duplicate"
          onClick={() => void duplicateFurniture(s, e)}
        >
          Duplikovat
        </button>
        <button
          type="button"
          class="btn"
          data-testid="lib-item-export"
          onClick={() => void exportAtypLibrary(s, e.id)}
        >
          <Icon name="export" size={16} /> Exportovat…
        </button>
        <button
          type="button"
          class="btn danger"
          data-testid="lib-item-delete"
          title="Smazat z knihovny…"
          onClick={() => deleteFurniture(s, e)}
        >
          Smazat…
        </button>
      </span>
    </>
  );
}

function Fields({ s, e, cats }: { s: Session; e: AtypEntry; cats: readonly string[] }) {
  return (
    <dl class="fp-fields">
      <dt>Název</dt>
      <dd>
        <NameField s={s} e={e} />
      </dd>
      <dt>Kategorie</dt>
      <dd>
        <select
          data-testid="lib-item-category"
          value={e.category}
          onChange={(ev) => void manageAtyp(s, { op: 'move', id: e.id, category: ev.currentTarget.value })}
        >
          {cats.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </dd>
    </dl>
  );
}

export function ItemPanel({ s, ui }: { s: Session; ui: FurnitureUi }) {
  const st = atypLibraryState();
  const e = ui.item ? st.entries.get(ui.item) : undefined;
  if (!e) return null;
  const sz = summarizeAtypEntry(e).size;
  const used = atypUsage(s.model, e.id);
  const cats = libraryCategories(st.categories, [...st.entries.values()]);
  return (
    <aside class="lib-item" data-testid="lib-item">
      <header class="lib-main-head">
        <strong class="lib-main-title">Položka</strong>
        <span class="lib-main-tools">
          <IconButton
            icon="close"
            label="Zavřít panel Položka"
            onClick={() => setFurnitureUi(s, { item: null })}
          />
        </span>
      </header>
      <div class="lib-prev">
        <FurniturePreview entry={e} view={ui.view} />
      </div>
      <Fields s={s} e={e} cats={cats} />
      <p title={ATYP_KIND_NAMES[e.kind]}>
        {KIND_ONE[e.kind]} · {mm(sz.width)} × {mm(sz.depth)} × {mm(sz.height)} mm
      </p>
      <p data-testid="lib-item-version">
        Verze {e.version} · uloženo {new Date(e.savedAt).toLocaleDateString('cs-CZ')}
      </p>
      <p data-testid="lib-item-used">Ve výkresu {used}×</p>
      <Actions s={s} e={e} />
    </aside>
  );
}
