// Řádek seznamu Obsahu (navrh-obsah 2.5, maketa radek()): název celý, zalomený, nikdy zkrácený tečkami; vpravo
// údaj a ⋯. Klik otevře, F2 nebo dvojklik přejmenuje, Delete smaže nebo odebere, pravé tlačítko = nabídka ⋯.
import type { Session } from '../../session/session.ts';
import { isRenameKey, RenameInput } from '../content/RenameInput.tsx';
import { noteOf, type PlaceSource } from '../sheet/organizer-actions.ts';
import { Icon } from '../icons/Icon.tsx';
import {
  canRemove,
  keptReason,
  openRow,
  removeFromViews,
  removeRow,
  renameRow,
  sourceOf,
} from './item-actions.ts';
import { canPick, type ListCtx } from './list-ctx.ts';
import type { Near } from './folder-menu.ts';
import { rowMenu } from './row-menu.ts';
import { marked } from './search.ts';
import type { ListItem, ViewFacts } from './types.ts';
import { shownDiff, slovo } from '../../session/sada-okna.ts';

export function Marked({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  return <>{marked(text, query).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text))}</>;
}

function OnSheet({ v }: { v: ViewFacts }) {
  if (!v.sheets.length)
    return (
      <span class="cl-sheet free" data-testid="view-no-sheet" title="Ještě není na žádném výkresu">
        <Icon name="sheet-off" size={12} />
        bez výkresu
      </span>
    );
  const label = v.sheets.map((x) => x.label).join(', ');
  return (
    <span class="cl-sheet" data-testid="view-sheet" title={`Je na výkresu ${label}`}>
      <Icon name="sheet-on" size={12} />
      {label}
    </span>
  );
}

/** Štítek otevřeného pohledu, zámek a počet úprav proti stylu (jen uložené pohledy). */
function Marks({ s, x, open }: { s: Session; x: ListItem; open: boolean }) {
  const v = s.model.views[x.id];
  if (x.kind !== 'view' || !v) return null;
  const n = v.locked ? 0 : shownDiff(s.model.display, v).length;
  if (!open && !v.locked && !n) return null;
  return (
    <span class="cl-marks">
      {v.locked && (
        <span
          data-testid="view-locked"
          title={slovo('Přesně podle stylu (zamčeno)', 'Přesně podle sady (zamčeno)')}
        >
          <Icon name="lock" size={12} />
        </span>
      )}
      {n > 0 && (
        <span
          class="cl-changed"
          data-testid="view-badge"
          title={slovo('Upraveno oproti stylu', 'Upraveno oproti sadě')}
        >
          ● {n}
        </span>
      )}
      {open && (
        <span class="view-open-tag" data-testid="view-open-tag" title="Úpravy zobrazení se ukládají sem">
          otevřený
        </span>
      )}
    </span>
  );
}

const scaleNote = (s: Session, { kind, id }: ListItem) =>
  kind === 'section' || kind === 'roomElevation' || kind === 'view3d' ? noteOf(s.model, { kind, id }) : '';

function Meta({ s, x, open, org }: { s: Session; x: ListItem; open: boolean; org: boolean }) {
  // V Organizátoru má měřítko i řádek Projektu.
  const note = x.note ?? (org && !x.view && scaleNote(s, x));
  if (note) return <span class="cl-meta">{note}</span>;
  if (!x.view) return null;
  return (
    <span class="cl-meta">
      <span>{x.view.scale}</span>
      <OnSheet v={x.view} />
      <Marks s={s} x={x} open={open} />
    </span>
  );
}

/** Bublina: celý název, sada a co udělá klik. */
function tip(s: Session, x: ListItem, org: boolean): string {
  const style = x.view && s.model.display.styles[x.view.styleId]?.name;
  const what = x.kind === 'groupType' ? 'Klik vybere všechny v modelu' : 'Klik otevře';
  if (org) return `${x.full}\nKlik vybere, táhni na výkres nebo do Pohledů, dvojklik nebo F2 přejmenuje`;
  return `${x.full}${style ? ` (sada ${style})` : ''}\n${what}, F2 přejmenuje`;
}

function Check({ on, name, onClick }: { on: boolean; name: string; onClick: (e: MouseEvent) => void }) {
  return (
    <button
      class="cl-check"
      role="checkbox"
      aria-checked={on}
      aria-label={`Vybrat: ${name}`}
      data-testid="view-check"
      onClick={onClick}
    >
      <Icon name={on ? 'select-rows' : 'layout-one'} size={16} />
    </button>
  );
}

function keysOf(c: ListCtx, x: ListItem, at: string) {
  return (e: KeyboardEvent) => {
    if (isRenameKey(e)) {
      e.preventDefault();
      c.setRenaming(at);
    }
    if (e.key !== 'Delete') return;
    // Delete patří řádku, ne prvkům vybraným ve výkresu.
    e.preventDefault();
    e.stopPropagation();
    if (canRemove(x)) removeRow(c.s, x, c.tab === 'views');
    else c.s.toast(keptReason(x));
  };
}

function RenameRow({ c, x, depth }: { c: ListCtx; x: ListItem; depth: number }) {
  return (
    <div class="cl-row" style={{ '--cl-depth': depth }}>
      <RenameInput
        value={x.kind === 'storey' ? x.name : x.full}
        testid="cl-rename-input"
        onCommit={(name) => renameRow(c.s, x, name)}
        done={() => c.setRenaming(null)}
      />
    </div>
  );
}

/** Sloupec Pohledy v Organizátoru: křížek odebere jedním klikem; uložený půdorys ho nemá, místo drží zarovnání. */
export function Remove({ c, name, source }: { c: ListCtx; name: string; source: PlaceSource | null }) {
  if (!c.org || c.tab !== 'views') return null;
  if (!source) return <span class="cl-more" />;
  return (
    <button
      class="cl-more"
      data-testid="cl-remove"
      aria-label={`Odebrat z Pohledů: ${name}`}
      title="Odebrat z Pohledů"
      onClick={() => removeFromViews(c.s, source)}
    >
      <Icon name="close" size={16} />
    </button>
  );
}

interface RowProps {
  c: ListCtx;
  x: ListItem;
  /** Místo v seznamu (rowAt); tentýž pohled může mít řádek ve dvou skupinách. */
  at: string;
  depth: number;
  near: Near<ListItem>;
}

export function Row({ c, x, at, depth, near }: RowProps) {
  const { s, picking } = c;
  const open = x.key === c.openKey;
  const style = { '--cl-depth': depth };
  if (c.renaming === at || c.renaming === x.key) return <RenameRow c={c} x={x} depth={depth} />;
  const picked = picking?.ids.has(x.id) ?? false;
  const check = picking && canPick(x) ? picking : null;
  const pick = () => c.startPicking(x, at);
  const menu = (anchor: HTMLElement) =>
    c.openMenu(anchor, x.full, (submenu) =>
      rowMenu(
        {
          ...{ s, tab: c.tab, submenu, pick: c.org ? null : pick, near, opened: c.org?.opened },
          rename: (key) => c.setRenaming(key === x.key ? at : key),
        },
        x,
      ),
    );
  const click = (e: MouseEvent) => {
    const more = e.ctrlKey || e.metaKey || e.shiftKey;
    if (c.org && !more) return check?.only(x, at);
    if (check) check.toggle(x, at, e.shiftKey);
    else if (canPick(x) && more) pick();
    else if (!c.org) openRow(s, x);
  };
  return (
    <div
      class={`cl-row${open ? ' on' : ''}${picked ? ' picked' : ''}`}
      style={style}
      draggable={c.drag !== null || (c.org !== null && canPick(x))}
      data-testid={open && c.tab === 'views' ? 'view-row-open' : undefined}
      onContextMenu={(e) => {
        const more = e.currentTarget.querySelector<HTMLElement>('.cl-more');
        if (!more) return;
        e.preventDefault();
        menu(more);
      }}
    >
      {check && <Check on={picked} name={x.full} onClick={(e) => check.toggle(x, at, e.shiftKey)} />}
      {picking && !check && <span class="cl-check" />}
      <button
        class="cl-open"
        data-testid={x.testid}
        data-name={x.full}
        data-key={at}
        aria-current={open ? 'true' : undefined}
        title={tip(s, x, !!c.org)}
        onClick={click}
        onDblClick={() => (!check || c.org) && c.setRenaming(at)}
        onKeyDown={keysOf(c, x, at)}
      >
        <Icon name={x.icon} size={16} />
        {x.mark && <span class="cl-mark">{x.mark}</span>}
        <span class="cl-name">
          <Marked text={x.name} query={c.query} />
        </span>
        <Meta s={s} x={x} open={open} org={!!c.org} />
      </button>
      <button
        class="cl-more"
        data-testid={x.kind === 'view' ? 'view-more' : 'row-more'}
        aria-label={`Nabídka: ${x.full}`}
        aria-haspopup="menu"
        title="Další volby"
        onClick={(e) => menu(e.currentTarget)}
      >
        <Icon name="more" size={16} />
      </button>
      <Remove c={c} name={x.full} source={x.kind === 'view' ? null : sourceOf(x)} />
    </div>
  );
}
