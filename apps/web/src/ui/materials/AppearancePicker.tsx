// Výběr povrchu z knihovny povrchů (navrh-povrchove-srafy 4.6; pokyn uživatele 2026-12-11): strom kategorií
// (Dřevo › fasády, Dlažby, Střešní krytiny…) s hledáním. Hledání i strom počítá jádro (searchAppearances).
// Použití: výchozí povrch materiálu (editor materiálů) a přetření plochy (info box › Povrchy).
import { findAppearance, searchAppearances } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { AppearanceChip as Chip, AppearanceTree as Tree } from './AppearanceTree.tsx';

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
