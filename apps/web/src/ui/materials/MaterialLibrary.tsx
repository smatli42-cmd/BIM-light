// Záložka Materiály – Načíst z knihovny (Revit Material Browser: knihovna pod materiály projektu; Archicad
// Import materiálů): materiály všech knihoven, které projekt nemá (stejný původ ani název), po kategoriích;
// zaškrtnuté se načtou jedním příkazem material.load (jeden krok Zpět, kopie s odkazem na původ).
import {
  catalogInProject,
  MATERIAL_CATEGORIES,
  materialCatalog,
  type CatalogMaterial,
  type Material,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { MaterialSwatch } from './MaterialSwatch.tsx';

const num = (v: number) => v.toLocaleString('cs-CZ', { maximumFractionDigits: 4 });

/** λ do seznamu: „λ 0,039“ nebo „bez λ“ (jako Ardit). */
const lambdaText = (m: Pick<Material, 'lambda'>): string =>
  m.lambda === null ? 'bez λ' : `λ ${num(m.lambda)}`;

function selectMaterial(s: Session, id: string | null) {
  if (!id) return;
  s.typeEditor = id;
  s.changed();
}

function Item(p: { s: Session; e: CatalogMaterial; on: boolean; toggle: () => void }) {
  return (
    <li>
      <label class="material-row" data-testid="mat-lib-row">
        <input type="checkbox" checked={p.on} onChange={p.toggle} data-testid={`mat-lib-${p.e.key}`} />
        <MaterialSwatch model={p.s.model} m={p.e.material} />
        <span>{p.e.material.name}</span>
        <span class="muted">
          {lambdaText(p.e.material)} · {p.e.library}
        </span>
      </label>
    </li>
  );
}

export function MaterialLibrary({ s, onDone }: { s: Session; onDone: () => void }) {
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const absent = materialCatalog().filter((e) => !catalogInProject(s.model, e));
  const missing = absent.filter((e) => !q || e.material.name.toLowerCase().includes(q));
  // Zaškrtnuté zůstane i pod jiným hledáním; zmizí, jen když ho projekt mezitím dostal.
  const keys = chosen.filter((k) => absent.some((e) => e.key === k));
  const toggle = (k: string) => setChosen(keys.includes(k) ? keys.filter((x) => x !== k) : [...keys, k]);
  const load = () => {
    const r = s.run('material.load', { keys });
    if (!r.ok) return;
    setChosen([]);
    selectMaterial(s, r.created[0] ?? null);
    onDone();
  };
  return (
    <div class="te-preview mat-library" data-testid="mat-library">
      <strong>Knihovna materiálů</strong>
      <input
        data-testid="mat-lib-search"
        placeholder="Hledat v knihovně…"
        value={query}
        onInput={(e) => setQuery(e.currentTarget.value)}
      />
      {absent.length === 0 && <p class="hint">Všechny materiály knihovny už projekt má.</p>}
      <ul class="material-list">
        {MATERIAL_CATEGORIES.map((cat) => {
          const items = missing.filter((e) => e.material.category === cat);
          return items.length === 0 ? null : (
            <li key={cat}>
              <p class="te-group">{cat}</p>
              <ul class="material-list">
                {items.map((e) => (
                  <Item key={e.key} s={s} e={e} on={keys.includes(e.key)} toggle={() => toggle(e.key)} />
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      <span class="row">
        <button data-testid="mat-lib-load" disabled={keys.length === 0} onClick={load}>
          Načíst vybrané ({keys.length})
        </button>
        <button onClick={onDone}>Zavřít knihovnu</button>
      </span>
    </div>
  );
}
