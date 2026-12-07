// Editor typů – záložka Povrchy (prvky stavby 9; Ardit Správce typů, Revit Type Properties): vlevo seznam
// typů úprav v projektu po druzích (název, druh, použití), nový typ daného druhu, načtení z knihovny úprav
// (kopie s odkazem na původ, základ 21); uprostřed náhled se spárořezem; vpravo vlastnosti. Vše příkazy
// coveringType.* (i pro AI).
import {
  COVERING_KIND_LABELS,
  COVERING_KINDS,
  COVERING_TYPE_LIBRARY,
  coveringTypeUsage,
  type CoveringKind,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { CoveringTypeEditor, pickNew } from './CoveringTypeEditor.tsx';
import { CoveringTypePreview } from './CoveringTypePreview.tsx';

export { COVERINGS_TAB } from './covering-tab.ts';

const order = (k: CoveringKind) => COVERING_KINDS.indexOf(k);

function freeName(s: Session, base: string): string {
  const names = new Set(Object.values(s.model.coveringTypes).map((t) => t.name));
  let name = base;
  for (let i = 2; names.has(name); i++) name = `${base} ${i}`;
  return name;
}

function Add({ s }: { s: Session }) {
  const inProject = new Set(Object.values(s.model.coveringTypes).map((t) => t.source?.itemId));
  const missing = COVERING_TYPE_LIBRARY.filter((t) => !inProject.has(t.id));
  const create = (kind: string) => {
    const label = COVERING_KIND_LABELS[kind as CoveringKind];
    pickNew(s, s.run('coveringType.create', { name: freeName(s, `Nový typ – ${label}`), kind }));
  };
  return (
    <>
      <label>
        + Nový typ
        <select data-testid="covering-type-new" value="" onChange={(e) => create(e.currentTarget.value)}>
          <option value="">vyber druh…</option>
          {COVERING_KINDS.map((k) => (
            <option key={k} value={k}>
              {COVERING_KIND_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
      {missing.length > 0 && (
        <label>
          Z knihovny úprav
          <select
            data-testid="covering-type-library"
            value=""
            onChange={(e) => pickNew(s, s.run('coveringType.load', { key: e.currentTarget.value }))}
          >
            <option value="">vyber vzor…</option>
            {missing.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

function List({ s, current }: { s: Session; current: string | null }) {
  const types = Object.values(s.model.coveringTypes).sort(
    (a, b) => order(a.kind) - order(b.kind) || a.name.localeCompare(b.name, 'cs', { numeric: true }),
  );
  return (
    <div class="te-list" data-testid="covering-types">
      <ul class="material-list">
        {types.map((t) => (
          <li key={t.id}>
            <button
              class={`material-row${current === t.id ? ' active' : ''}`}
              data-testid="covering-type-row"
              onClick={() => ((s.typeEditor = t.id), s.changed())}
            >
              <span>{t.name}</span>
              <span class="muted">
                {COVERING_KIND_LABELS[t.kind]} · {coveringTypeUsage(s.model, t.id)}×
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Add s={s} />
    </div>
  );
}

export function CoveringTypesBody({ s }: { s: Session }) {
  const t = s.typeEditor ? s.model.coveringTypes[s.typeEditor] : undefined;
  return (
    <div class="te-body">
      <List s={s} current={t?.id ?? null} />
      {t ? (
        <CoveringTypePreview m={s.model} t={t} />
      ) : (
        <p class="hint">Projekt nemá typ úpravy povrchu – založte nový nebo načtěte vzor z knihovny.</p>
      )}
      {t && <CoveringTypeEditor key={t.id} s={s} t={t} />}
    </div>
  );
}
