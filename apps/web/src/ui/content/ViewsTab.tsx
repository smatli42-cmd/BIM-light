// Obsah → Pohledy (koncepce rozhraní, část 4; návrh šablon a pohledů 3.2): uložené pohledy po složkách, filtr
// podle sady („všechny sady“), hledání, hromadné změny zaškrtnutých, nastavení otevřeného pohledu a výčet jeho
// úprav oproti stylu. Uložený pohled jde na výkresy (etapa 7). Návrh ovládání pohledů, body 1–2: nahoře „+ Nový
// pohled z okna“ (kopie toho, co okno ukazuje, hned otevřená) a „Nový prázdný půdorys…“, klik pohled otevře.
import { sortedSavedViews, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { newSite } from '../site/open.ts';
import type { Session } from '../../session/session.ts';
import { currentSet } from '../../session/sets.ts';
import { newViewFromWindow, openSavedView } from '../../session/view-actions.ts';
import { openInActive } from '../../session/windows.ts';
import { NewView } from '../ViewControls.tsx';
import { ViewBulk } from './ViewBulk.tsx';
import { ViewChanges } from './ViewChanges.tsx';
import { ViewList } from './ViewList.tsx';
import { ViewSettings } from './ViewSettings.tsx';
import { ViewSources } from './ViewSources.tsx';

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

/** + Nový pohled z okna a Nový prázdný půdorys… (podlaží, styl, měřítko). */
function NewButtons({ s }: { s: Session }) {
  const [blank, setBlank] = useState(false);
  return (
    <div class="view-new">
      <button
        data-testid="view-new-from-window"
        title="Nový uložený pohled jako kopie toho, co ukazuje okno (podlaží, styl, měřítko, úpravy; ze 3D okna i kameru); hned se otevře"
        onClick={() => newViewFromWindow(s)}
      >
        + Nový pohled z okna
      </button>
      {blank ? (
        <NewView s={s} onDone={() => setBlank(false)} />
      ) : (
        <button
          data-testid="view-new-blank"
          title="Nový uložený půdorys: vybereš podlaží, styl a měřítko"
          onClick={() => setBlank(true)}
        >
          Nový prázdný půdorys…
        </button>
      )}
      {flag('situace') && (
        <button
          data-testid="view-new-site"
          title="Pohled shora, sever nahoře, dům otočený podle natočení projektu; parcely a letecký snímek přidáš v info boxu"
          onClick={() => newSite(s)}
        >
          + Nová situace
        </button>
      )}
    </div>
  );
}

function Empty({ s, set, q }: { s: Session; set: Id; q: string }) {
  return (
    <p class="muted">
      {q
        ? 'Žádný pohled neodpovídá hledání.'
        : `V sadě ${s.model.display.styles[set]?.name} zatím nejsou uložené pohledy.`}
    </p>
  );
}

export function ViewsTab({ s }: { s: Session }) {
  const [picked, setPicked] = useState<Id | null>(null);
  const [checked, setChecked] = useState<ReadonlySet<Id>>(new Set());
  const [all, setAll] = useState(true);
  const [query, setQuery] = useState('');
  const set = currentSet(s);
  const q = query.trim().toLowerCase();
  const views = sortedSavedViews(s.model, all ? undefined : set).filter(
    (v) => !q || `${v.name} ${v.folder ?? ''}`.toLowerCase().includes(q),
  );
  const opened = openSavedView(s);
  const sel = opened ?? (picked && s.model.views[picked] ? picked : null);
  const pick = (id: Id) => {
    setPicked(id);
    openInActive(s, id);
  };
  const live = [...checked].filter((id) => s.model.views[id]);
  const check = (id: Id, on: boolean) => {
    const next = new Set(checked);
    if (on) next.add(id);
    else next.delete(id);
    setChecked(next);
  };
  const v = sel ? s.model.views[sel] : undefined;
  return (
    <>
      <ViewFilter s={s} set={set} all={all} setAll={setAll} query={query} setQuery={setQuery} />
      <NewButtons s={s} />
      <ViewList s={s} views={views} selected={sel} checked={checked} onSelect={pick} onCheck={check} />
      <ViewSources s={s} q={q} />
      {!views.length && <Empty s={s} set={set} q={q} />}
      {live.length > 0 && <ViewBulk s={s} ids={live} from={sel} />}
      {v && (
        <>
          <ViewChanges key={`c${v.id}`} s={s} v={v} />
          <ViewSettings key={v.id} s={s} viewId={v.id} />
        </>
      )}
    </>
  );
}
