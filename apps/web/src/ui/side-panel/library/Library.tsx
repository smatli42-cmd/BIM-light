// Sekce Knihovna pravého panelu R6 (maketa, docs/STAV-pravy-panel.md): jedno hledání přes všech šest dlaždic,
// pod dlaždicemi seznam vybrané a dole její tlačítka. Při hledání se ukáže vybraná dlaždice první, pak ostatní.
import { useState } from 'preact/hooks';
import type { Session } from '../../../session/session.ts';
import { setSidePanel, sidePanel, type LibraryKind } from '../../../session/side-panel.ts';
import { useAtypLibrary } from '../../atyp-library/use-library.ts';
import { Icon } from '../../icons/Icon.tsx';
import { DRAWN_KIND } from './drawn.tsx';
import { FURNITURE_KIND } from './furniture.tsx';
import { HATCHES_KIND } from './hatches.tsx';
import { LOOKS_KIND } from './looks.tsx';
import { MATERIALS_KIND } from './materials.tsx';
import { Rows } from './Row.tsx';
import { TYPES_KIND } from './element-types.tsx';
import type { LibCtx, LibKind } from './types.ts';

export const LIB_KINDS: readonly LibKind[] = [
  TYPES_KIND,
  MATERIALS_KIND,
  LOOKS_KIND,
  HATCHES_KIND,
  DRAWN_KIND,
  FURNITURE_KIND,
];

function Tiles({ s, kind }: { s: Session; kind: LibraryKind }) {
  return (
    <div class="sd-tiles" role="group" aria-label="Co je v knihovně">
      {LIB_KINDS.map((k) => (
        <button
          key={k.id}
          type="button"
          class="sd-tile"
          data-testid={k.testid}
          aria-pressed={k.id === kind}
          onClick={() => setSidePanel(s, { kind: k.id })}
        >
          <Icon name={k.icon} size={20} />
          {k.name}
        </button>
      ))}
    </div>
  );
}

function Search({ s, query }: { s: Session; query: string }) {
  return (
    <input
      type="search"
      class="sd-search"
      placeholder="Hledat v celé knihovně…"
      aria-label="Hledat v celé knihovně"
      data-testid="library-search"
      value={query}
      onInput={(e) => setSidePanel(s, { query: e.currentTarget.value })}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') setSidePanel(s, { query: '' });
      }}
    />
  );
}

export function Library({ s }: { s: Session }) {
  useAtypLibrary(s);
  const { kind, query } = sidePanel(s);
  const [open, setOpen] = useState<string | null>(null);
  const c: LibCtx = { s, open, setOpen };
  const q = query.trim();
  const now = LIB_KINDS.find((k) => k.id === kind) ?? TYPES_KIND;
  const shown = (q ? [now, ...LIB_KINDS.filter((k) => k !== now)] : [now])
    .map((k) => ({ k, rows: k.rows(c, q) }))
    .filter((x) => !q || x.rows.length > 0);
  return (
    <section class="sd-library" data-testid="library-panel">
      <Search s={s} query={query} />
      <Tiles s={s} kind={now.id} />
      <div class="sd-list" data-testid="library-list">
        {shown.map(({ k, rows }) => (
          <div key={k.id} data-testid={`library-rows-${k.id}`}>
            <h3 class="sd-th">
              {k.name} · {rows.length}
            </h3>
            {k.hint && !q && <p class="sd-hint">{k.hint}</p>}
            <Rows rows={rows} all={!!q} c={c} />
          </div>
        ))}
        {!shown.length && (
          <p class="sd-hint" data-testid="library-none">
            Nic takového v knihovně není.
          </p>
        )}
      </div>
      <div class="sd-foot">{now.foot(c)}</div>
    </section>
  );
}
