// Levá paleta okna Editoru 2D (ED2b): sbalitelné skupiny nástrojů z jednoho seznamu EDITOR_PALETTE. Tlačítko
// má stejné data-testid jako lišta ED2 (`editor2d-tool-<id>`), zapnutý nástroj je zvýrazněný.
import { useState } from 'preact/hooks';
import type { AliasTarget } from '../../interaction/editor2d/aliases.ts';
import type { Editor2DInput } from '../../interaction/editor2d/host.ts';
import { runTarget } from '../../interaction/editor2d/keys.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { EDITOR_PALETTE, type PaletteGroup, type PaletteItem } from './palette.ts';

/** Je položka právě zapnutá (nástroj plochy, nebo režim okna)? */
function isOn(s: Session, h: Editor2DInput | null, it: PaletteItem): boolean {
  if (!h) return false;
  const t = it.target;
  if (t.kind === 'tool') return h.mode === 'draft' && s.tool.id === t.tool;
  if (t.action === 'select') return h.mode === 'draft' && s.tool.id === 'select';
  return h.mode === t.action;
}

function Group(p: {
  g: PaletteGroup;
  closed: boolean;
  toggle: () => void;
  on: (it: PaletteItem) => boolean;
  go: (t: AliasTarget) => void;
}) {
  return (
    <section class="ed2-pal-group" data-testid={`editor2d-pal-${p.g.id}`}>
      <button
        class="ed2-pal-head"
        aria-expanded={!p.closed}
        data-testid={`editor2d-pal-head-${p.g.id}`}
        onClick={p.toggle}
      >
        <span class="ed2-pal-chev" aria-hidden="true">
          {p.closed ? '›' : '⌄'}
        </span>
        {p.g.name}
      </button>
      {!p.closed && (
        <div class="ed2-pal-items">
          {p.g.items.map((it) => {
            const on = p.on(it);
            return (
              <button
                key={it.id}
                class={on ? 'on' : ''}
                aria-pressed={on}
                title={it.title}
                data-testid={`editor2d-tool-${it.id}`}
                onClick={() => p.go(it.target)}
              >
                <Icon name={it.icon} size={22} />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function Palette({ s, h }: { s: Session; h: Editor2DInput | null }) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const go = (t: AliasTarget) => {
    if (!h) return;
    h.line.remember(t);
    runTarget(h, t);
    s.changed();
  };
  const toggle = (id: string) => {
    const n = new Set(closed);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setClosed(n);
  };
  return (
    <nav class="ed2-palette" data-testid="editor2d-palette" aria-label="Nástroje Editoru 2D">
      {EDITOR_PALETTE.map((g) => (
        <Group
          key={g.id}
          g={g}
          closed={closed.has(g.id)}
          toggle={() => toggle(g.id)}
          on={(it) => isOn(s, h, it)}
          go={go}
        />
      ))}
    </nav>
  );
}
