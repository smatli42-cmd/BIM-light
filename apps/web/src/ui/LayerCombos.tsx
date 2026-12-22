// Kombinace vrstev hned pod stromem Vrstev (H1b; pokyn uživatele 13. 12., jako Archicad): uložené
// kombinace nezávislé na stylu. Výběr přepne stavy vrstev aktivního půdorysu nebo 3D pohledu (H1c; pohled si ji pamatuje),
// „Uložit jako…“ založí novou ze stavů pohledu, Přejmenovat / Přepsat / Smazat mění vybranou. Název se píše
// do pole, které se ukáže až po volbě (Enter potvrdí, Esc zruší). Hlavní styl v horní liště se tu nikdy
// nemění. UI jen volá příkazy layerCombination.* a view.setLayerCombination.
import { layerCombinationOf, styleOfView, type GraphicView, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../session/session.ts';
import { Button } from './kit/Button.tsx';

export type Naming = { kind: 'new' | 'rename'; name: string } | null;

/** Pohled, pro který kombinace platí: aktivní půdorys, nebo 3D pohled (H1c). */
export type ComboViewOf = GraphicView & { readonly id: Id };

/** Výběr kombinace pro pohled; prázdná volba = výchozí kombinace stylu. */
export function ComboSelect({ s, v }: { s: Session; v: ComboViewOf }) {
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
        Výchozí stylu – {d.layerCombinations[style.layerCombinationId]?.name ?? style.name}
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
  return (
    <div class="layer-combos-row">
      <input
        data-testid="layer-combo-name"
        placeholder={p.naming.kind === 'new' ? 'název nové kombinace' : 'nový název'}
        value={p.naming.name}
        ref={(el) => el?.focus()}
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

/** Uložit jako… / Přejmenovat / Přepsat / Smazat. */
function ComboActions({ c }: { c: ReturnType<typeof useCombo> }) {
  return (
    <div class="layer-combos-row btn-row">
      <Button
        small
        testid="layer-combo-save-as"
        title="Uloží stavy vrstev tohoto pohledu jako novou kombinaci a pohled ji začne používat"
        onClick={c.askNew}
      >
        Uložit jako…
      </Button>
      {c.id && (
        <>
          <Button small testid="layer-combo-rename" onClick={c.askRename}>
            Přejmenovat
          </Button>
          <Button
            small
            testid="layer-combo-overwrite"
            disabled={!c.modified}
            title={`Zapíše úpravy tohoto pohledu do kombinace ${c.name} (platí ve všech pohledech s ní)`}
            onClick={c.overwrite}
          >
            Přepsat
          </Button>
          <Button
            small
            kind="danger"
            testid="layer-combo-delete"
            title={`Smaže kombinaci ${c.name}; výchozí kombinaci stylu smazat nejde`}
            onClick={c.remove}
          >
            Smazat
          </Button>
        </>
      )}
    </div>
  );
}

/** Kombinace pohledu a její příkazy (dnešní panel i patička panelu Sloupce, layers/ComboFooter.tsx). */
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
    askRename: () => setNaming({ kind: 'rename', name }),
    overwrite: () => s.run('layerCombination.save', { combinationId: id, viewId: v.id }),
    remove: () => s.run('layerCombination.delete', { combinationId: id }),
    confirm() {
      const typed = naming?.name.trim();
      if (!naming || !typed) return;
      const r =
        naming.kind === 'new'
          ? s.run('layerCombination.create', { name: typed, viewId: v.id })
          : s.run('layerCombination.rename', { combinationId: id, name: typed });
      if (r.ok) setNaming(null);
    },
  };
}

export function LayerCombos({ s, view }: { s: Session; view?: ComboViewOf }) {
  const v = view ?? s.view;
  const c = useCombo(s, v);
  return (
    <div class="layer-combos" data-testid="layer-combos">
      <div class="layer-combos-head">
        <span>Kombinace vrstev</span>
        {c.modified && (
          <span
            class="layer-local"
            data-testid="layer-combo-modified"
            title="Pohled má vlastní úpravy vrstev"
          />
        )}
      </div>
      <ComboSelect s={s} v={v} />
      {c.naming ? (
        <NameField naming={c.naming} set={c.setNaming} confirm={c.confirm} />
      ) : (
        <ComboActions c={c} />
      )}
    </div>
  );
}
