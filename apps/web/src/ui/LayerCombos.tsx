// Kombinace vrstev pod stromem Vrstev (H1b, ?flags=h1b; pokyn uživatele 13. 12., jako Archicad): uložené
// kombinace nezávislé na stylu. Výběr přepne stavy vrstev aktivního půdorysu (pohled si ji pamatuje),
// „Uložit jako…“ založí novou ze stavů pohledu, Přejmenovat / Přepsat / Smazat mění vybranou. Hlavní styl
// v horní liště se tu nikdy nemění. UI jen volá příkazy layerCombination.* a view.setLayerCombination.
import { layerCombinationOf, styleOfView, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../session/session.ts';

/** Seznam kombinací seřazený podle názvu (cs). */
function sortedCombos(s: Session) {
  return Object.values(s.model.display.layerCombinations).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
}

/** Výběr kombinace pro aktivní půdorys; prázdná volba = výchozí kombinace stylu. */
function ComboSelect({ s }: { s: Session }) {
  const d = s.model.display;
  const v = s.view;
  const style = styleOfView(d, v);
  const pick = (id: string) =>
    s.run('view.setLayerCombination', { viewId: v.id, combinationId: (id || null) as Id | null });
  return (
    <label class="layer-combos-row">
      Kombinace vrstev
      <select
        data-testid="layer-combo-select"
        value={v.layerCombinationId ?? ''}
        onChange={(e) => pick(e.currentTarget.value)}
      >
        <option value="">
          Výchozí stylu {style.name} ({d.layerCombinations[style.layerCombinationId]?.name ?? '–'})
        </option>
        {sortedCombos(s).map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Přejmenovat / Přepsat / Smazat vybranou kombinaci. */
function ComboEdit(p: {
  s: Session;
  id: Id;
  name: string;
  typed: string;
  modified: boolean;
  done: (ok: boolean) => void;
}) {
  return (
    <div class="layer-combos-row">
      <button
        data-testid="layer-combo-rename"
        disabled={!p.typed}
        title="Přejmenuje vybranou kombinaci na název z pole"
        onClick={() => p.done(p.s.run('layerCombination.rename', { combinationId: p.id, name: p.typed }).ok)}
      >
        Přejmenovat
      </button>
      <button
        data-testid="layer-combo-overwrite"
        disabled={!p.modified}
        title={`Zapíše úpravy tohoto pohledu do kombinace ${p.name} (platí ve všech pohledech s ní)`}
        onClick={() => p.s.run('layerCombination.save', { combinationId: p.id, viewId: p.s.view.id })}
      >
        Přepsat
      </button>
      <button
        data-testid="layer-combo-delete"
        title={`Smaže kombinaci ${p.name}; výchozí kombinaci stylu smazat nejde`}
        onClick={() => p.s.run('layerCombination.delete', { combinationId: p.id })}
      >
        Smazat
      </button>
    </div>
  );
}

export function LayerCombos({ s }: { s: Session }) {
  const [name, setName] = useState('');
  const d = s.model.display;
  const v = s.view;
  const active = layerCombinationOf(d, v);
  const style = styleOfView(d, v);
  const modified = Object.keys(v.local.layerStates ?? {}).length > 0;
  const typed = name.trim();
  const done = (ok: boolean) => ok && setName('');
  return (
    <div class="layer-combos" data-testid="layer-combos">
      <ComboSelect s={s} />
      {modified && (
        <p class="muted" data-testid="layer-combo-modified">
          Pohled má vlastní úpravy vrstev (modrá tečka) nad kombinací {active?.name ?? ''}.
        </p>
      )}
      <div class="layer-combos-row">
        <input
          data-testid="layer-combo-name"
          placeholder="název kombinace"
          value={name}
          onInput={(e) => setName(e.currentTarget.value)}
        />
        <button
          data-testid="layer-combo-save-as"
          title="Uloží stavy vrstev tohoto pohledu jako novou kombinaci a pohled ji začne používat"
          onClick={() =>
            done(
              s.run('layerCombination.create', {
                name: typed || `${active?.name ?? style.name} – kopie`,
                viewId: v.id,
              }).ok,
            )
          }
        >
          Uložit jako…
        </button>
      </div>
      {active && (
        <ComboEdit s={s} id={active.id} name={active.name} typed={typed} modified={modified} done={done} />
      )}
    </div>
  );
}
