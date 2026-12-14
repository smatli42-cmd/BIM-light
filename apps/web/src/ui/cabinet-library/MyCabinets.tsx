// Nástroj Skříň › Moje skříně (docs/STAV-nabytek-knihovna.md SK 3): položky vlastní knihovny po sadách; vybraná
// položka se klikem vloží do půdorysu stejně jako nová skříň (u stěny zády ke stěně, volně levým předním
// rohem, mezerník otočí). „Nová skříň“ vrátí nástroj na rozměry z korpusu. Správa: okno Moje skříně….
import { NO_SET_NAME, summarizeCabinetEntry, type CabinetEntry } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { cabinetDefaults } from '../../session/cabinet-defaults.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { CabinetLibraryDialog } from './CabinetLibraryDialog.tsx';
import { useCabinetLibrary } from './use-library.ts';

/** Položky po sadách (sady podle abecedy, bez sady na konci). */
export function bySet(entries: Iterable<CabinetEntry>): [string, CabinetEntry[]][] {
  const sets = new Map<string, CabinetEntry[]>();
  for (const e of entries) sets.set(e.set, [...(sets.get(e.set) ?? []), e]);
  return [...sets.entries()]
    .sort(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b, 'cs')))
    .map(([set, list]) => [set, list.sort((a, b) => a.name.localeCompare(b.name, 'cs'))]);
}

function Entry({ s, e }: { s: Session; e: CabinetEntry }) {
  const d = cabinetDefaults(s);
  const sum = summarizeCabinetEntry(e);
  const size = `${sum.size.width} × ${sum.size.height} × ${sum.size.depth}`;
  return (
    <li>
      <button
        type="button"
        class={d.library === e.id ? 'active' : ''}
        aria-pressed={d.library === e.id}
        data-testid="my-cabinet"
        data-id={e.id}
        title={`${size} mm${sum.appliances.length ? ` · ${sum.appliances.join(', ')}` : ''} · verze ${e.version}`}
        onClick={() => ((d.library = d.library === e.id ? null : e.id), s.changed())}
      >
        <span>{e.name}</span> <span class="muted">{size}</span>
      </button>
    </li>
  );
}

export function MyCabinets({ s }: { s: Session }) {
  const lib = useCabinetLibrary();
  const [manage, setManage] = useState(false);
  const d = cabinetDefaults(s);
  return (
    <Section
      title="Moje skříně"
      info="Skříně uložené v editoru (Uložit do knihovny…) – v programu, ve všech projektech. Vyber a klikni do půdorysu."
    >
      <div class="my-cabinets" data-testid="my-cabinets">
        <button
          type="button"
          class={d.library === null ? 'active' : ''}
          data-testid="my-cabinet-none"
          onClick={() => ((d.library = null), s.changed())}
        >
          Nová skříň (rozměry výše)
        </button>
        {!lib.loaded && <p class="muted">Načítám…</p>}
        {lib.loaded && !lib.entries.size && (
          <p class="muted">Zatím prázdná – skříň uložíš v editoru tlačítkem Uložit do knihovny….</p>
        )}
        {bySet(lib.entries.values()).map(([set, list]) => (
          <div key={set} class="furniture-cat" data-testid="my-cabinet-set">
            <span class="furniture-cat-name">{set || NO_SET_NAME}</span>
            <ul>
              {list.map((e) => (
                <Entry key={e.id} s={s} e={e} />
              ))}
            </ul>
          </div>
        ))}
        <button type="button" data-testid="my-cabinets-manage" onClick={() => setManage(true)}>
          Spravovat…
        </button>
      </div>
      {manage && <CabinetLibraryDialog s={s} onClose={() => setManage(false)} />}
    </Section>
  );
}
