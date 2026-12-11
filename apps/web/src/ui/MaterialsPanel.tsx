// Panel Materiály (podle arditu): hlavička s počtem, Nový, hledání, seznam s náhledem šrafy; rozbalení =
// vlastnosti materiálu (MaterialDetail, stejné jako v Editoru typů › Materiály). Vše přes příkazy.
import type { Material } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../flags.ts';
import { openMaterials } from '../session/material-pick.ts';
import type { Session } from '../session/session.ts';
import { MaterialDetail } from './materials/MaterialDetail.tsx';
import { MaterialSwatch } from './materials/MaterialSwatch.tsx';
import { createMaterial } from './materials/new-material.ts';
import { endAppearanceDrag, startAppearanceDrag } from './materials/appearance-drag.ts';

/** Řádek materiálu s výchozím povrchem jde táhnout na plochu ve 3D (navrh-povrchove-srafy 4.7). */
function dragLook(m: Material) {
  const look = flag('povrchove-srafy') ? m.appearanceId : null;
  if (!look) return {};
  return {
    draggable: true,
    title: `${m.name}: přetáhněte na plochu ve 3D (výchozí povrch materiálu)`,
    onDragStart: (e: DragEvent) => startAppearanceDrag(e, look),
    onDragEnd: endAppearanceDrag,
  };
}

const filtered = (all: Material[], q: string) =>
  all.filter((m) => !q || `${m.name} ${m.category}`.toLowerCase().includes(q));

export function MaterialsPanel({ s }: { s: Session }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const all = Object.values(s.model.materials);
  const shown = filtered(all, query.trim().toLowerCase());
  const add = () => {
    const id = createMaterial(s, (open && s.model.materials[open]?.category) || 'Ostatní');
    if (!id) return;
    setQuery('');
    setOpen(id);
  };
  return (
    <section data-testid="materials">
      <h2>Materiály · {all.length}</h2>
      <span class="row">
        <button data-testid="material-new" onClick={add}>
          + Nový
        </button>
        <button data-testid="material-open-tab" onClick={() => openMaterials(s, open)}>
          Editor materiálů…
        </button>
      </span>
      <input
        data-testid="material-search"
        placeholder="Hledat…"
        value={query}
        onInput={(e) => setQuery(e.currentTarget.value)}
      />
      <ul class="material-list">
        {shown.map((m) => (
          <li key={m.id}>
            <button
              class="material-row"
              data-testid="material-row"
              onClick={() => setOpen(open === m.id ? null : m.id)}
              {...dragLook(m)}
            >
              <MaterialSwatch model={s.model} m={m} size={28} />
              <span>{m.name}</span>
              <span class="muted">{m.category}</span>
            </button>
            {open === m.id && (
              <MaterialDetail s={s} m={m} onDuplicated={setOpen} onDeleted={() => setOpen(null)} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
