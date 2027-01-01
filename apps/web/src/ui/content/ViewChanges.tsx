// „Upraveno oproti stylu“ u vybraného pohledu (návrh šablon a pohledů 3.3, 3.4): výčet úprav z jádra (view.diff)
// po řádcích s ↺ (vrátit) a ↥ (do stylu), Vrátit vše, Uložit do stylu…, Uložit jako nový styl…, zámek
// „Přesně podle stylu“. Zamknutí pohledu s úpravami se zeptá, co s nimi.
import { viewDiff, type View, type ViewDiffEntry } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { saveViewAsStyle } from '../../session/view-actions.ts';
import { ViewRules } from './ViewRules.tsx';
import { shownDiff, slovo } from '../../session/sada-okna.ts';

const othersOf = (s: Session, v: View) =>
  Object.values(s.model.views).filter((o) => o.id !== v.id && o.styleId === v.styleId).length;

function toStyle(s: Session, v: View, ids?: string[]) {
  const n = othersOf(s, v);
  const style = s.model.display.styles[v.styleId]?.name ?? '';
  if (
    n &&
    !window.confirm(
      `Uložit do ${slovo('stylu', 'sady')} ${style}: změní se i dalších ${n} pohledů ${slovo('stylu', 'sady')}. Pokračovat?`,
    )
  )
    return;
  // Jen co je v seznamu vidět: bez přepínače v něm jiná kombinace vrstev není a zůstane v pohledu.
  const all = shownDiff(s.model.display, v).map((e) => e.id);
  s.run('style.applyViewOverrides', { viewId: v.id, ids: ids ?? all });
}

function Entry({ s, v, e }: { s: Session; v: View; e: ViewDiffEntry }) {
  return (
    <li class="view-change" data-testid="view-change" title={e.path}>
      <span class="muted">{e.group}:</span> <span>{e.label}</span>
      <button
        title={slovo('Uložit tuto úpravu do stylu', 'Uložit tuto úpravu do sady')}
        data-testid="view-change-style"
        onClick={() => toStyle(s, v, [e.id])}
      >
        ↥
      </button>
      <button
        title={slovo('Vrátit k stylu', 'Vrátit k sadě')}
        data-testid="view-change-reset"
        onClick={() => s.run('view.resetOverrides', { viewId: v.id, ids: [e.id] })}
      >
        ↺
      </button>
    </li>
  );
}

/** Zámek „Přesně podle stylu“; s úpravami nabídne vrátit, nebo uložit do stylu. */
function Lock({ s, v, n }: { s: Session; v: View; n: number }) {
  const [ask, setAsk] = useState(false);
  const lock = (onConflict?: 'reset' | 'toStyle') => {
    setAsk(false);
    s.run('view.setLock', { viewId: v.id, locked: true, ...(onConflict && { onConflict }) });
  };
  return (
    <div class="view-lock">
      <label class="check">
        <input
          type="checkbox"
          data-testid="view-lock"
          checked={v.locked === true}
          onChange={(e) => {
            const box = e.currentTarget;
            if (!box.checked) s.run('view.setLock', { viewId: v.id, locked: false });
            else if (!n) lock();
            else {
              box.checked = false;
              setAsk(true);
            }
          }}
        />
        🔒 Přesně podle {slovo('stylu', 'sady')}
      </label>
      {ask && (
        <div class="view-lock-ask" data-testid="view-lock-ask">
          <span class="muted">
            Pohled má {n} úprav oproti {slovo('stylu', 'sadě')}:
          </span>
          <button data-testid="view-lock-reset" onClick={() => lock('reset')}>
            {slovo('Vrátit k stylu a zamknout', 'Vrátit k sadě a zamknout')}
          </button>
          <button data-testid="view-lock-tostyle" onClick={() => lock('toStyle')}>
            {slovo('Uložit do stylu a zamknout', 'Uložit do sady a zamknout')}
          </button>
          <button onClick={() => setAsk(false)}>Zrušit</button>
        </div>
      )}
    </div>
  );
}

export function ViewChanges({ s, v }: { s: Session; v: View }) {
  const entries = shownDiff(s.model.display, v);
  // Zámek počítá všechny úpravy, i když je seznam bez přepínače neukazuje: jádro by ho jinak odmítlo.
  const all = viewDiff(s.model.display, v).length;
  const style = s.model.display.styles[v.styleId]?.name ?? '';
  return (
    <div class="view-changes" data-testid="view-changes">
      <p>
        Pohled: {v.name} · {slovo('styl', 'sada')} {style} ·{' '}
        {entries.length ? (
          <span class="ds-changed" data-testid="view-changes-state">
            ● {slovo('upraveno oproti stylu', 'upraveno oproti sadě')} ({entries.length})
          </span>
        ) : (
          <span class="muted" data-testid="view-changes-state">
            {v.locked
              ? slovo('🔒 zamčeno na styl', '🔒 zamčeno na sadu')
              : slovo('přesně podle stylu', 'přesně podle sady')}
          </span>
        )}
      </p>
      <Lock s={s} v={v} n={all} />
      {entries.length > 0 && (
        <>
          <ul class="view-change-list">
            {entries.map((e) => (
              <Entry key={e.id} s={s} v={v} e={e} />
            ))}
          </ul>
          <div class="view-change-actions">
            <button data-testid="view-reset-all" onClick={() => s.run('view.resetToStyle', { viewId: v.id })}>
              {slovo('Vrátit vše k stylu', 'Vrátit vše k sadě')}
            </button>
            <button data-testid="view-to-style" onClick={() => toStyle(s, v)}>
              {slovo('Uložit do stylu', 'Uložit do sady')} {style}…
            </button>
            <button data-testid="view-save-as-style" onClick={() => saveViewAsStyle(s, v)}>
              {slovo('Uložit jako nový styl…', 'Uložit jako novou sadu…')}
            </button>
          </div>
        </>
      )}
      <ViewRules s={s} v={v} />
    </div>
  );
}
