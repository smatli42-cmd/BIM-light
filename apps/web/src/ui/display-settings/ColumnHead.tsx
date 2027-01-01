// Hlavička sloupce tabulky Nastavení zobrazení (návrh nastavení zobrazení 4 a 9, NZ2): název, z čeho se styl
// skládá (předloha podrobnosti, měřítko, kombinace vrstev), u pohledu „upraveno oproti stylu“ s počtem,
// ↺ = obnovit skupinu a ⋯ = nabídka sloupce (`columnActions`, actions.ts). U stylu otevře název „Projekt ▾“
// nabídku stylu jako sady: vlastnosti a správa stylu (návrh šablon a pohledů 2.3, SP1).
import { unlockPlace } from '../infopanel/saved-view.tsx';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { columnActions, resetGroup, type ColumnAction } from './actions.ts';
import { StyleManage } from './StyleManage.tsx';
import { StyleOptions } from './StyleOptions.tsx';
import type { Column } from './table-model.ts';
import { slovo } from '../../session/sada-okna.ts';

function runAction(s: Session, col: Column, a: ColumnAction) {
  if (a.ask === 'confirm' && !window.confirm(`${a.label.replace('…', '')} (${col.name})?`)) return;
  const name =
    a.ask === 'name'
      ? window.prompt(slovo('Název nového stylu', 'Název nové sady'), `${col.name} – kopie`)?.trim()
      : '';
  if (name === undefined || (a.ask === 'name' && !name)) return;
  a.run(s, name);
}

function Menu({ s, col, close }: { s: Session; col: Column; close: () => void }) {
  return (
    <div class="ds-menu" role="menu" data-testid={`ds-col-menu-${col.name}`}>
      {columnActions(col).map((a) => (
        <button
          key={a.id}
          role="menuitem"
          title={a.title}
          data-testid={`ds-col-action-${a.id}`}
          onClick={() => (close(), runAction(s, col, a))}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}

/** „upraveno oproti stylu (N)“ u sloupce pohledu (všechny úpravy z view.diff), nebo zámek. */
function Changes({ col }: { col: Column }) {
  const c = col.changes;
  if (col.locked)
    return (
      <span class="muted" data-testid="ds-view-locked">
        🔒 {slovo('přesně podle stylu', 'přesně podle sady')}
      </span>
    );
  if (!c || !c.total) return <span class="muted">{slovo('přesně podle stylu', 'přesně podle sady')}</span>;
  const n = ` (${c.total})`;
  return (
    <span
      class="ds-changed"
      data-testid="ds-view-changed"
      title={
        c.other ? `Výčet úprav a jejich vrácení: ${unlockPlace()} (vrstvy, podrobnost, pravidla…)` : undefined
      }
    >
      ● {slovo('upraveno oproti stylu', 'upraveno oproti sadě')}
      {n}
    </span>
  );
}

/** Nabídka stylu: vlastnosti sady a správa stylu. */
interface At {
  readonly top: number;
  readonly left: number;
}

/** Nabídka plave nad tabulkou (tabulka se posouvá a ořezávala by ji): pod názvem, celá v okně. */
function placeAt(el: HTMLElement): At {
  const r = el.getBoundingClientRect();
  const width = 430;
  return { top: r.bottom + 2, left: Math.max(4, Math.min(r.left, window.innerWidth - width - 8)) };
}

function StyleMenu(props: { s: Session; styleId: string; at: At; close: () => void }) {
  const { s, styleId, at, close } = props;
  const style = s.model.display.styles[styleId];
  if (!style) return null;
  return (
    <div
      class="ds-menu ds-style-menu"
      style={{ top: `${at.top}px`, left: `${at.left}px` }}
      data-testid={`ds-style-menu-${style.name}`}
    >
      <StyleOptions s={s} style={style} />
      <StyleManage s={s} style={style} close={close} />
    </div>
  );
}

function Name({ col, open, toggle }: { col: Column; open: boolean; toggle: (el: HTMLElement) => void }) {
  if (col.target.kind !== 'style') return <span class="ds-col-name">{col.name}</span>;
  return (
    <button
      class="ds-col-name ds-style-name"
      aria-haspopup="menu"
      aria-expanded={open}
      data-testid={`ds-style-open-${col.name}`}
      title={slovo(
        'Styl jako sada: vrstvy, přepisy, fáze, měřítko… a správa stylu',
        'Vrstvy, přepisy, fáze, měřítko… a správa sady',
      )}
      onClick={(e) => toggle(e.currentTarget)}
    >
      {col.name} ▾
    </button>
  );
}

export function ColumnHead({ s, col, group }: { s: Session; col: Column; group: string }) {
  const [open, setOpen] = useState(false);
  const [styleAt, setStyleAt] = useState<At | null>(null);
  const actions = columnActions(col);
  const t = col.target;
  return (
    <th title={col.hint} data-testid={`ds-col-${col.name}`}>
      <div class="ds-col-head">
        <Name
          col={col}
          open={!!styleAt}
          toggle={(el) => (setStyleAt(styleAt ? null : placeAt(el)), setOpen(false))}
        />
        {col.editable && (
          <button
            class="ds-reset"
            data-testid={`ds-reset-group-${col.name}`}
            title={`Obnovit výchozí: skupina ${group} · ${col.name}`}
            onClick={() => resetGroup(s, col, group)}
          >
            ↺
          </button>
        )}
        {actions.length > 0 && (
          <button
            class="ds-reset"
            aria-haspopup="menu"
            aria-expanded={open}
            data-testid={`ds-col-more-${col.name}`}
            title={`Nabídka: ${col.name}`}
            onClick={() => (setOpen(!open), setStyleAt(null))}
          >
            ⋯
          </button>
        )}
      </div>
      <div class="ds-col-info muted">{col.info.join(' · ')}</div>
      {col.target.kind === 'view' && <Changes col={col} />}
      {open && <Menu s={s} col={col} close={() => setOpen(false)} />}
      {styleAt && t.kind === 'style' && (
        <StyleMenu s={s} styleId={t.styleId} at={styleAt} close={() => setStyleAt(null)} />
      )}
    </th>
  );
}
