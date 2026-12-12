// Strom povrchů (navrh-povrchove-srafy 4.6): skupina › kategorie › povrchy, data z jádra (appearanceTree).
// Ve výběru povrchu klik vybere; v panelu Povrchy se položka táhne myší na plochu ve 3D (4.7).
import { appearanceTree, type Appearance } from '@bim-light/core';
import { endAppearanceDrag, startAppearanceDrag } from './appearance-drag.ts';

export function AppearanceChip({ a }: { a: Appearance | undefined }) {
  return <span class="appearance-chip" style={{ background: a?.color ?? 'transparent' }} />;
}

export function AppearanceTree(p: {
  list: Appearance[];
  open: boolean;
  value: string | null;
  pick?: (id: string) => void;
  /** Položky jdou táhnout na plochu (panel Povrchy). */
  drag?: boolean;
}) {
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
                  title={p.drag ? `${a.name}: přetáhněte na plochu ve 3D` : (a.colorRef ?? a.name)}
                  draggable={p.drag}
                  onDragStart={p.drag ? (e) => startAppearanceDrag(e, a.id) : undefined}
                  onDragEnd={p.drag ? endAppearanceDrag : undefined}
                  onClick={() => p.pick?.(a.id)}
                >
                  <AppearanceChip a={a} /> {a.name}
                </button>
              ))}
            </div>
          ))}
        </details>
      ))}
    </div>
  );
}
