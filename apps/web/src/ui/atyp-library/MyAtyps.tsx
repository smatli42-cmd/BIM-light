// Nabídka Nábytek › Moje atypy (A5b 4; navrh-atyp-nabytek-2 3.13): záložky Skříně / Stoly / Sestavy, položky
// podle abecedy. Klik zapne nástroj vkládání (obrys pod kurzorem, mezerník otočí, klik vloží vcelku).
// Správa (přejmenovat, smazat, export, import): okno Spravovat….
import {
  ATYP_KINDS,
  ATYP_KIND_NAMES,
  summarizeAtypEntry,
  type AtypEntry,
  type AtypKind,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { startAtypPlacing } from '../../session/atyp-library.ts';
import type { Session } from '../../session/session.ts';
import { MenuHead, MenuItem } from '../kit/Menu.tsx';
import { AtypLibraryDialog } from './AtypLibraryDialog.tsx';
import { useAtypLibrary } from './use-library.ts';

/** Záložky nabídky (množné číslo). */
const TABS: Readonly<Record<AtypKind, string>> = { cabinet: 'Skříně', table: 'Stoly', assembly: 'Sestavy' };

/** Položky druhu `kind` podle abecedy (s hledáním). */
export function entriesOf(all: Iterable<AtypEntry>, kind: AtypKind | null, q = ''): AtypEntry[] {
  const needle = q.trim().toLocaleLowerCase('cs');
  return [...all]
    .filter((e) => (!kind || e.kind === kind) && e.name.toLocaleLowerCase('cs').includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
}

function Entry({ s, e, close }: { s: Session; e: AtypEntry; close: () => void }) {
  const sum = summarizeAtypEntry(e);
  const size = `${sum.size.width} × ${sum.size.depth} × ${sum.size.height}`;
  const extra = [
    e.kind === 'assembly' ? `${sum.pieces} kusů` : '',
    sum.appliances.join(', '),
    `verze ${e.version}`,
  ].filter(Boolean);
  return (
    <li class="furniture-item">
      <MenuItem
        testid="my-atyp"
        dataKey={e.id}
        label={e.name}
        shortcut={size}
        title={`${size} mm · ${extra.join(' · ')} – klikni a vlož do půdorysu`}
        onClick={() => (close(), startAtypPlacing(s, e.id))}
      />
    </li>
  );
}

export function MyAtyps({ s, q, close }: { s: Session; q: string; close: () => void }) {
  const lib = useAtypLibrary();
  const [tab, setTab] = useState<AtypKind>('cabinet');
  const [manage, setManage] = useState(false);
  const list = entriesOf(lib.entries.values(), tab, q);
  return (
    <section class="furniture-kind" data-testid="my-atyps">
      <MenuHead>{`Moje atypy – ${ATYP_KIND_NAMES[tab]}`}</MenuHead>
      <div class="seg" role="tablist">
        {ATYP_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            class={tab === k ? 'active' : ''}
            data-testid={`my-atyps-tab-${k}`}
            onClick={() => setTab(k)}
          >
            {TABS[k]} ({entriesOf(lib.entries.values(), k).length})
          </button>
        ))}
      </div>
      {!lib.loaded && <p class="muted">Načítám…</p>}
      {lib.loaded && !list.length && (
        <p class="muted">
          {q
            ? 'Nic nenalezeno.'
            : 'Zatím prázdné – ulož atyp nebo sestavu v info boxu (Uložit atyp… / Uložit sestavu…).'}
        </p>
      )}
      <ul>
        {list.map((e) => (
          <Entry key={e.id} s={s} e={e} close={close} />
        ))}
      </ul>
      <button type="button" data-testid="my-atyps-manage" onClick={() => setManage(true)}>
        Spravovat Moje atypy…
      </button>
      {manage && <AtypLibraryDialog s={s} onClose={() => setManage(false)} />}
    </section>
  );
}
