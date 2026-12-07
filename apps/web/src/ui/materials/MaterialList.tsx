// Záložka Materiály – levý sloupec (Ardit seznam materiálů, Revit Material Browser): hledání, Nový,
// Načíst z knihovny, materiály projektu po kategoriích s náhledem šrafy a λ („bez λ“).
import { MATERIAL_CATEGORIES, type Material } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { MaterialSwatch } from './MaterialSwatch.tsx';
import { createMaterial } from './new-material.ts';

const num = (v: number) => v.toLocaleString('cs-CZ', { maximumFractionDigits: 4 });

/** λ do seznamu: „λ 0,039“ nebo „bez λ“ (jako Ardit). */
export const lambdaText = (m: Pick<Material, 'lambda'>): string =>
  m.lambda === null ? 'bez λ' : `λ ${num(m.lambda)}`;

export function selectMaterial(s: Session, id: string | null) {
  if (!id) return;
  s.typeEditor = id;
  s.changed();
}

function Row({ s, m, active }: { s: Session; m: Material; active: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, [active]);
  return (
    <li>
      <button
        ref={ref}
        class={`material-row${active ? ' active' : ''}`}
        data-testid="mat-tab-row"
        onClick={() => selectMaterial(s, m.id)}
      >
        <MaterialSwatch model={s.model} m={m} />
        <span>{m.name}</span>
        <span class="muted">{lambdaText(m)}</span>
      </button>
    </li>
  );
}

/** Materiály po kategoriích (pořadí kategorií jako v Arditu), uvnitř podle abecedy. */
function Groups(p: { s: Session; all: readonly Material[]; current: Material | undefined }) {
  return (
    <ul class="material-list">
      {MATERIAL_CATEGORIES.map((cat) => {
        const items = p.all
          .filter((m) => m.category === cat)
          .sort((a, b) => a.name.localeCompare(b.name, 'cs', { numeric: true }));
        if (items.length === 0) return null;
        return (
          <li key={cat}>
            <p class="te-group">
              {cat} · {items.length}
            </p>
            <ul class="material-list">
              {items.map((m) => (
                <Row key={m.id} s={p.s} m={m} active={p.current?.id === m.id} />
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}

export function MaterialList(p: {
  s: Session;
  current: Material | undefined;
  library: boolean;
  onLibrary: (on: boolean) => void;
}) {
  const { s, current } = p;
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const all = Object.values(s.model.materials).filter(
    (m) => !q || `${m.name} ${m.category} ${m.note}`.toLowerCase().includes(q),
  );
  const add = () => selectMaterial(s, createMaterial(s, current?.category));
  return (
    <div class="te-list" data-testid="mat-tab-list">
      <input
        data-testid="mat-tab-search"
        placeholder="Hledat materiál…"
        value={query}
        onInput={(e) => setQuery(e.currentTarget.value)}
      />
      <span class="row">
        <button data-testid="mat-tab-new" onClick={add}>
          + Nový
        </button>
        <button
          data-testid="mat-tab-library"
          aria-pressed={p.library}
          class={p.library ? 'active' : ''}
          onClick={() => p.onLibrary(!p.library)}
        >
          Načíst z knihovny…
        </button>
      </span>
      <Groups s={s} all={all} current={current} />
    </div>
  );
}
