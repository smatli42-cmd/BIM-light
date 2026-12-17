// Kombinace vrstev hned pod stromem Vrstev (H1b; pokyn uživatele 13. 12., jako Archicad): uložené
// kombinace nezávislé na stylu. Výběr přepne stavy vrstev aktivního půdorysu nebo 3D pohledu (H1c; pohled si ji pamatuje),
// „Uložit jako…“ založí novou ze stavů pohledu, Přejmenovat / Přepsat / Smazat mění vybranou. Název se píše
// do pole, které se ukáže až po volbě (Enter potvrdí, Esc zruší). Hlavní styl v horní liště se tu nikdy
// nemění. UI jen volá příkazy layerCombination.* a view.setLayerCombination.
import { layerCombinationOf, styleOfView, type GraphicView, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../session/session.ts';
import { Button } from './kit/Button.tsx';

type Naming = { kind: 'new' | 'rename'; name: string } | null;

/** Pohled, pro který kombinace platí: aktivní půdorys, nebo 3D pohled (H1c). */
type ComboViewOf = GraphicView & { readonly id: Id };

/** Výběr kombinace pro pohled; prázdná volba = výchozí kombinace stylu. */
function ComboSelect({ s, v }: { s: Session; v: ComboViewOf }) {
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
function NameField(p: { naming: NonNullable<Naming>; set: (n: Naming) => void; confirm: () => void }) {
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
function ComboActions(p: {
  s: Session;
  v: ComboViewOf;
  id: Id | null;
  name: string;
  modified: boolean;
  ask: (n: Naming) => void;
}) {
  const { s, id } = p;
  return (
    <div class="layer-combos-row btn-row">
      <Button
        small
        testid="layer-combo-save-as"
        title="Uloží stavy vrstev tohoto pohledu jako novou kombinaci a pohled ji začne používat"
        onClick={() => p.ask({ kind: 'new', name: '' })}
      >
        Uložit jako…
      </Button>
      {id && (
        <>
          <Button small testid="layer-combo-rename" onClick={() => p.ask({ kind: 'rename', name: p.name })}>
            Přejmenovat
          </Button>
          <Button
            small
            testid="layer-combo-overwrite"
            disabled={!p.modified}
            title={`Zapíše úpravy tohoto pohledu do kombinace ${p.name} (platí ve všech pohledech s ní)`}
            onClick={() => s.run('layerCombination.save', { combinationId: id, viewId: p.v.id })}
          >
            Přepsat
          </Button>
          <Button
            small
            kind="danger"
            testid="layer-combo-delete"
            title={`Smaže kombinaci ${p.name}; výchozí kombinaci stylu smazat nejde`}
            onClick={() => s.run('layerCombination.delete', { combinationId: id })}
          >
            Smazat
          </Button>
        </>
      )}
    </div>
  );
}

export function LayerCombos({ s, view }: { s: Session; view?: ComboViewOf }) {
  const [naming, setNaming] = useState<Naming>(null);
  const v = view ?? s.view;
  const active = layerCombinationOf(s.model.display, v);
  const modified = Object.keys(v.local.layerStates ?? {}).length > 0;
  const confirm = () => {
    const name = naming?.name.trim();
    if (!naming || !name) return;
    const r =
      naming.kind === 'new'
        ? s.run('layerCombination.create', { name, viewId: v.id })
        : s.run('layerCombination.rename', { combinationId: active?.id, name });
    if (r.ok) setNaming(null);
  };
  return (
    <div class="layer-combos" data-testid="layer-combos">
      <div class="layer-combos-head">
        <span>Kombinace vrstev</span>
        {modified && (
          <span
            class="layer-local"
            data-testid="layer-combo-modified"
            title="Pohled má vlastní úpravy vrstev"
          />
        )}
      </div>
      <ComboSelect s={s} v={v} />
      {naming ? (
        <NameField naming={naming} set={setNaming} confirm={confirm} />
      ) : (
        <ComboActions
          s={s}
          v={v}
          id={active?.id ?? null}
          name={active?.name ?? ''}
          modified={modified}
          ask={setNaming}
        />
      )}
    </div>
  );
}
