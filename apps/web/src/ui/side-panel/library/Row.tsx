// Řádek Knihovny (maketa R6): vzorek 3,2 × 2,2, název a druh; podle popisu se rozbalí, vezme na kurzor, táhne nebo
// otevře editor. Skupiny (povrchy) se rozbalují, při hledání jsou otevřené.
import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { Icon, IconButton } from '../../icons/Icon.tsx';
import type { LibCtx, LibRow } from './types.ts';

export function Row({ r, c }: { r: LibRow; c: LibCtx }) {
  const opened = !!r.detail && c.open === r.id;
  const click = (e: MouseEvent) => {
    if (r.detail) c.setOpen(opened ? null : r.id);
    // Myš bere kus už stisknutím (onTake); klávesnice dá jen klik bez polohy.
    else if (!r.onTake || e.detail === 0) r.onClick?.();
  };
  return (
    <>
      <div class="sd-line">
        <button
          type="button"
          class={`sd-row sd-lib${r.selected || opened ? ' on' : ''}`}
          data-testid={r.testid}
          title={r.title ?? r.name}
          aria-expanded={r.detail ? opened : undefined}
          onClick={click}
          onDblClick={r.onDblClick}
          onPointerDown={r.onTake}
          draggable={!!r.onDragStart}
          onDragStart={r.onDragStart}
          onDragEnd={r.onDragEnd}
        >
          <span class="sd-sw">{r.swatch()}</span>
          <span class="sd-name">{r.name}</span>
          {r.note && <small>{r.note}</small>}
        </button>
        {r.edit && <IconButton icon="pen" label={r.edit.label} testid={r.edit.testid} onClick={r.edit.run} />}
      </div>
      {opened && <div class="sd-detail">{r.detail?.()}</div>}
    </>
  );
}

function Fold(p: { name: string; rows: readonly LibRow[]; all: boolean; c: LibCtx }) {
  const [opened, setOpened] = useState(false);
  const open = p.all || opened;
  return (
    <>
      <button
        type="button"
        class="sd-row"
        aria-expanded={open}
        data-testid={`library-group-${p.name}`}
        onClick={() => setOpened(!open)}
      >
        <Icon name={open ? 'chevron-down' : 'chevron-right'} size={14} />
        <span class="sd-name">{p.name}</span>
        <small>{p.rows.length}</small>
      </button>
      {open &&
        p.rows.map((r, i) => (
          <Fragment key={r.id}>
            {r.sub && r.sub !== p.rows[i - 1]?.sub && <div class="sd-hint sd-subhead">{r.sub}</div>}
            <Row r={r} c={p.c} />
          </Fragment>
        ))}
    </>
  );
}

/** Řádky dlaždice; se skupinami po skupinách v pořadí, v jakém přišly. */
export function Rows({ rows, all, c }: { rows: readonly LibRow[]; all: boolean; c: LibCtx }) {
  if (!rows[0]?.group)
    return (
      <>
        {rows.map((r) => (
          <Row key={r.id} r={r} c={c} />
        ))}
      </>
    );
  const groups = new Map<string, LibRow[]>();
  for (const r of rows) groups.set(r.group ?? '', [...(groups.get(r.group ?? '') ?? []), r]);
  return (
    <>
      {[...groups].map(([name, list]) => (
        <Fold key={name} name={name} rows={list} all={all} c={c} />
      ))}
    </>
  );
}
