// Panel Vrstvy (katalog pohledů: úroveň 2, podle arditu): kombinace vrstev stylu, oko (viditelná)
// a zámek (nejde vybrat ani upravit) u každé vrstvy, co je vidět (podprvky kresby: okna a dveře…), „Uložit jako styl…“ a × (zruší místní úpravy).
// Modelové prvky spadají do vrstvy podle kategorie; anotace (kóty) do skupiny anotací.
// Řídí okno, ve kterém se pracuje (jako Archicad / Revit): je-li aktivní 3D okno, mění vrstvy 3D pohledu
// (view3d.setLayerState), jinak aktivní půdorys (view.setLayerState).
import {
  isViewModified,
  layerState,
  styleOfView,
  type GraphicView,
  type Id,
  type Layer,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../session/session.ts';
import { active3d, is3DFocused } from '../view3d/state.ts';
import { DrawingParts } from './DrawingParts.tsx';
import { openDimensionSettings } from './dimension-settings/DimensionSettingsDialog.tsx';
import { openDisplaySettings } from './display-settings/state.ts';

/** Pohled, který panel řídí, a příkazy pro něj. */
interface Target {
  readonly view: GraphicView;
  readonly is3d: boolean;
  set(layerId: Id, patch: { visible?: boolean; locked?: boolean }): void;
  reset(): void;
}

function target(s: Session): Target {
  if (is3DFocused(s)) {
    const v = active3d(s);
    return {
      view: v,
      is3d: true,
      set: (layerId, patch) => s.run('view3d.setLayerState', { viewId: v.id, layerId, ...patch }),
      // Styl znovu = místní úpravy (vrstvy) se zruší.
      reset: () => s.run('view3d.setStyle', { viewId: v.id, styleId: v.styleId }),
    };
  }
  const v = s.view;
  return {
    view: v,
    is3d: false,
    set: (layerId, patch) => s.run('view.setLayerState', { viewId: v.id, layerId, ...patch }),
    reset: () => s.run('view.resetToStyle', { viewId: v.id }),
  };
}

function LayerRow({ s, t, layer }: { s: Session; t: Target; layer: Layer }) {
  const st = layerState(s.model.display, t.view, layer.id);
  return (
    <li class="layer-item" data-testid={`layer-${layer.name}`}>
      <button
        data-testid="layer-eye"
        class={st.visible ? 'on' : 'off'}
        title={st.visible ? 'Viditelná – skrýt' : 'Skrytá – zobrazit'}
        onClick={() => t.set(layer.id, { visible: !st.visible })}
      >
        {st.visible ? '👁' : '–'}
      </button>
      <button
        data-testid="layer-lock"
        class={st.locked ? 'on' : 'off'}
        title={st.locked ? 'Zamčená – odemknout' : 'Odemčená – zamknout'}
        onClick={() => t.set(layer.id, { locked: !st.locked })}
      >
        {st.locked ? '🔒' : '🔓'}
      </button>
      <span>{layer.name}</span>
    </li>
  );
}

/** Uložit vrstvy půdorysu jako nový styl (jen půdorys; 3D pohled má styl v liště 3D okna). */
function SaveStyle({ s, name0 }: { s: Session; name0: string }) {
  const [name, setName] = useState('');
  const save = () => {
    // Příkaz styl uloží a pohled ho rovnou začne používat (jeden krok Undo).
    s.run('style.saveFromView', { viewId: s.view.id, name: name.trim() || `${name0} – kopie` });
    setName('');
  };
  return (
    <>
      <label>
        Uložit jako styl
        <input
          data-testid="save-style-name"
          placeholder="název stylu"
          value={name}
          onInput={(e) => setName(e.currentTarget.value)}
        />
      </label>
      <button data-testid="save-style" onClick={save}>
        Uložit jako…
      </button>
    </>
  );
}

export function LayersPanel({ s }: { s: Session }) {
  const [query, setQuery] = useState('');
  const t = target(s);
  const d = s.model.display;
  const style = styleOfView(d, t.view);
  const combo = d.layerCombinations[style.layerCombinationId];
  const q = query.trim().toLowerCase();
  const layers = Object.values(d.layers).filter((l) => !q || l.name.toLowerCase().includes(q));
  const modified = isViewModified(t.view);
  return (
    <section data-testid="layers-panel" data-target={t.is3d ? '3d' : 'plan'}>
      <h2>
        Vrstvy{t.is3d ? ' · 3D' : ''} · {combo?.name ?? style.name}
        {modified ? ' (upraveno)' : ''}
      </h2>
      {modified && (
        <button data-testid="layers-reset" title="Zrušit místní úpravy" onClick={() => t.reset()}>
          × Zrušit úpravy
        </button>
      )}
      <input placeholder="Hledat vrstvu…" value={query} onInput={(e) => setQuery(e.currentTarget.value)} />
      <ul class="layer-list">
        {layers.map((l) => (
          <LayerRow key={l.id} s={s} t={t} layer={l} />
        ))}
      </ul>
      {!t.is3d && <DrawingParts s={s} view={s.view} />}
      {!t.is3d && (
        <button
          data-testid="layers-display-settings"
          title="Všechny položky kresby a významy čar, styly vedle sebe"
          onClick={() => openDisplaySettings(s)}
        >
          Nastavení zobrazení…
        </button>
      )}
      {!t.is3d && (
        <button data-testid="layers-dim-settings" onClick={() => openDimensionSettings(s)}>
          Nastavení kót…
        </button>
      )}
      {!t.is3d && <SaveStyle s={s} name0={style.name} />}
    </section>
  );
}
