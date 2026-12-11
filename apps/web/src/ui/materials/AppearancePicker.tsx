// Výběr povrchu z knihovny povrchů (navrh-povrchove-srafy 4.6; pokyn uživatele 2026-12-11): strom kategorií
// (Dřevo › fasády, Dlažby, Střešní krytiny…) s hledáním. Hledání i strom počítá jádro (searchAppearances).
// Použití: výchozí povrch materiálu (editor materiálů) a přetření plochy (info box › Povrchy).
import { appearanceTree, findAppearance, searchAppearances, type Appearance } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';

function Chip({ a }: { a: Appearance | undefined }) {
  return <span class="appearance-chip" style={{ background: a?.color ?? 'transparent' }} />;
}

function Tree(p: { list: Appearance[]; open: boolean; value: string | null; pick: (id: string) => void }) {
  return (
    <div class="appearance-tree">
      {appearanceTree(p.list).map((b) => (
        <details key={b.label} open={p.open}>
          <summary>{b.label}</summary>
          {b.leaves.map((l) => (
            <div key={l.key} class="appearance-leaf">
              {b.leaves.length > 1 && <div class="muted">{l.label}</div>}
              {l.items.map((a) => (
                <button
                  type="button"
                  key={a.id}
                  class={a.id === p.value ? 'appearance-item active' : 'appearance-item'}
                  data-testid={`appearance-${a.id}`}
                  title={a.colorRef ?? a.name}
                  onClick={() => p.pick(a.id)}
                >
                  <Chip a={a} /> {a.name}
                </button>
              ))}
            </div>
          ))}
        </details>
      ))}
    </div>
  );
}

/** Tlačítko s vybraným povrchem; po rozbalení hledání a strom. `none` = popis volby bez povrchu. */
export function AppearancePicker(p: {
  s: Session;
  value: string | null;
  none: string;
  testid: string;
  onPick: (id: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const current = p.value ? findAppearance(p.s.model.display, p.value) : undefined;
  const pick = (id: string | null) => {
    setOpen(false);
    setQ('');
    p.onPick(id);
  };
  return (
    <span class="appearance-picker" data-testid={p.testid}>
      <button type="button" data-testid={`${p.testid}-open`} onClick={() => setOpen(!open)}>
        <Chip a={current} /> {current?.name ?? p.none}
      </button>
      {open && (
        <div class="appearance-popup">
          <input
            type="search"
            placeholder="Hledat povrch (cihla, dub, RAL…)"
            data-testid={`${p.testid}-search`}
            value={q}
            onInput={(e) => setQ(e.currentTarget.value)}
          />
          <button type="button" class="appearance-item" onClick={() => pick(null)}>
            {p.none}
          </button>
          <Tree list={searchAppearances(p.s.model.display, q)} open={!!q} value={p.value} pick={pick} />
        </div>
      )}
    </span>
  );
}
