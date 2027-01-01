// Kombinace vrstev v patičce panelu Vrstvy (H1b; pokyn uživatele 13. 12., jako Archicad): uložené kombinace
// nezávislé na stylu – výběr, pole pro název a příkazy. Výběr přepne stavy vrstev aktivního půdorysu nebo 3D
// pohledu (H1c; pohled si ji pamatuje). Hlavní styl v horní liště se tu nikdy nemění. UI jen volá příkazy
// layerCombination.* a view.setLayerCombination.
import { layerCombinationOf, styleOfView, type GraphicView, type Id } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../session/session.ts';
import { Button } from './kit/Button.tsx';
import { slovo } from '../session/sada-okna.ts';

/** Rozepsaný název; přejmenování drží kombinaci, u které začalo (pohled ji mezitím může přepnout). */
export type Naming = { kind: 'new'; name: string } | { kind: 'rename'; name: string; id: Id | null } | null;

/** Pohled, pro který kombinace platí: aktivní půdorys, nebo 3D pohled (H1c). */
export type ComboViewOf = GraphicView & { readonly id: Id };

/** Výběr kombinace pro pohled; prázdná volba = výchozí kombinace stylu (`first` = její text). */
export function ComboSelect({ s, v, first }: { s: Session; v: ComboViewOf; first?: string }) {
  const d = s.model.display;
  const style = styleOfView(d, v);
  const combos = Object.values(d.layerCombinations).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const pick = (id: string) =>
    s.run('view.setLayerCombination', { viewId: v.id, combinationId: (id || null) as Id | null });
  return (
    <select
      data-testid="layer-combo-select"
      aria-label="Kombinace vrstev"
      value={v.layerCombinationId ?? ''}
      onChange={(e) => pick(e.currentTarget.value)}
    >
      <option value="">
        {first ??
          `${slovo('Výchozí stylu', 'Podle sady')} – ${d.layerCombinations[style.layerCombinationId]?.name ?? style.name}`}
      </option>
      {combos.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

/** Pole pro název (nová kombinace / přejmenování). */
export function NameField(p: { naming: NonNullable<Naming>; set: (n: Naming) => void; confirm: () => void }) {
  // Kurzor jednou při otevření; při každém překreslení by bral klávesy výkresu.
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  return (
    <div class="layer-combos-row">
      <input
        data-testid="layer-combo-name"
        placeholder={p.naming.kind === 'new' ? 'název nové kombinace' : 'nový název'}
        value={p.naming.name}
        ref={input}
        onInput={(e) => p.set({ ...p.naming, name: e.currentTarget.value })}
        onKeyDown={(e) => (e.key === 'Enter' ? p.confirm() : e.key === 'Escape' && p.set(null))}
      />
      <Button
        small
        kind="primary"
        testid="layer-combo-ok"
        disabled={!p.naming.name.trim()}
        onClick={p.confirm}
      >
        OK
      </Button>
      <Button small testid="layer-combo-cancel" onClick={() => p.set(null)}>
        Zrušit
      </Button>
    </div>
  );
}

/** Kombinace pohledu a její příkazy (patička panelu Vrstvy, layers/ComboFooter.tsx). */
export function useCombo(s: Session, v: ComboViewOf) {
  const [naming, setNaming] = useState<Naming>(null);
  const active = layerCombinationOf(s.model.display, v);
  const id = active?.id ?? null;
  const name = active?.name ?? '';
  return {
    id,
    name,
    naming,
    setNaming,
    modified: Object.keys(v.local.layerStates ?? {}).length > 0,
    askNew: () => setNaming({ kind: 'new', name: '' }),
    askRename: () => setNaming({ kind: 'rename', name, id }),
    overwrite: () => s.run('layerCombination.save', { combinationId: id, viewId: v.id }),
    remove: () => s.run('layerCombination.delete', { combinationId: id }),
    confirm() {
      const typed = naming?.name.trim();
      if (!naming || !typed) return;
      const r =
        naming.kind === 'new'
          ? s.run('layerCombination.create', { name: typed, viewId: v.id })
          : s.run('layerCombination.rename', { combinationId: naming.id, name: typed });
      if (r.ok) setNaming(null);
    },
  };
}
