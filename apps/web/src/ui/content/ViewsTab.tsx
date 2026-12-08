// Obsah → Pohledy (koncepce rozhraní, část 4; návrh šablon a pohledů 3.2): uložené pohledy po složkách, filtr
// podle sady („všechny sady“), hledání, hromadné změny zaškrtnutých, „+ Uložit pohled“ z aktivního okna,
// nastavení vybraného pohledu a výčet jeho úprav oproti stylu. Uložený pohled jde na výkresy (etapa 7).
import { sortedSavedViews, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { currentSet } from '../../session/sets.ts';
import { ViewBulk } from './ViewBulk.tsx';
import { ViewChanges } from './ViewChanges.tsx';
import { ViewList } from './ViewList.tsx';
import { ViewSettings } from './ViewSettings.tsx';

/** Filtr podle sady (přepínač nahoře) nebo všechny sady a hledání podle názvu a složky. */
function ViewFilter(p: {
  s: Session;
  set: Id;
  all: boolean;
  setAll: (all: boolean) => void;
  query: string;
  setQuery: (q: string) => void;
}) {
  const { s, set, all, setAll, query, setQuery } = p;
  return (
    <div class="view-filter">
      <select
        data-testid="views-filter"
        value={all ? 'all' : 'set'}
        onChange={(e) => setAll(e.currentTarget.value === 'all')}
      >
        <option value="set">Sada: {s.model.display.styles[set]?.name}</option>
        <option value="all">Všechny sady</option>
      </select>
      <input
        data-testid="views-search"
        placeholder="Hledat pohled…"
        value={query}
        onInput={(e) => setQuery(e.currentTarget.value)}
      />
    </div>
  );
}

export function ViewsTab({ s }: { s: Session }) {
  const [picked, setPicked] = useState<Id | null>(null);
  const [checked, setChecked] = useState<ReadonlySet<Id>>(new Set());
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState('');
  const set = currentSet(s);
  const q = query.trim().toLowerCase();
  const views = sortedSavedViews(s.model, all ? undefined : set).filter(
    (v) => !q || `${v.name} ${v.folder ?? ''}`.toLowerCase().includes(q),
  );
  const sel = picked && s.model.views[picked] ? picked : s.view.saved ? s.view.id : null;
  const live = [...checked].filter((id) => s.model.views[id]);
  const check = (id: Id, on: boolean) => {
    const next = new Set(checked);
    if (on) next.add(id);
    else next.delete(id);
    setChecked(next);
  };
  const save = () => {
    const r = s.run('view.save', { viewId: s.view.id });
    if (r.ok && r.created[0]) setPicked(r.created[0]);
  };
  const v = sel ? s.model.views[sel] : undefined;
  return (
    <>
      <ViewFilter s={s} set={set} all={all} setAll={setAll} query={query} setQuery={setQuery} />
      <ViewList s={s} views={views} selected={sel} checked={checked} onSelect={setPicked} onCheck={check} />
      {!views.length && (
        <p class="muted">
          {q
            ? 'Žádný pohled neodpovídá hledání.'
            : `V sadě ${s.model.display.styles[set]?.name} zatím nejsou uložené pohledy.`}
        </p>
      )}
      {live.length > 0 && <ViewBulk s={s} ids={live} from={sel} />}
      <button data-testid="view-save" onClick={save}>
        + Uložit pohled
      </button>
      {v && (
        <>
          <ViewChanges key={`c${v.id}`} s={s} v={v} />
          <ViewSettings key={v.id} s={s} viewId={v.id} />
        </>
      )}
    </>
  );
}
