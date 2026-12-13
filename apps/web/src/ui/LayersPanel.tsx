// Panel Vrstvy (katalog pohledů: úroveň 2, podle arditu): oko se stavem Normální / Šedá / Skrytá a zámek u každé
// vrstvy, pod stromem kombinace vrstev nezávislé na stylu (H1b) a × (zruší místní úpravy).
// Modelové prvky spadají do vrstvy podle kategorie; anotace (kóty) do skupiny anotací. Vrstvy jsou strom
// (navrh-hladiny-kategorie 4.5, LayerTree.tsx) s oddílem Skupiny anotací.
// Řídí okno, ve kterém se pracuje (jako Archicad / Revit): je-li aktivní 3D okno, mění vrstvy 3D pohledu
// (view3d.setLayerState; se srafy stejný panel i s kombinacemi); s přepínačem srafy řez / pohled (section.setLayerState) a výkres obkladu
// (roomElevation.setLayerState) v pracovním okně (H1c, připomínka 13. 12.); jinak aktivní půdorys
// (view.setLayerState). Režim „upravit kombinaci“ (✎ u stylu v okně Nastavení zobrazení, SP1) píše do
// kombinace vrstev stylu (layerCombination.setStates).
import {
  isViewModified,
  layerCounts,
  layerState,
  styleOfView,
  type GraphicView,
  type Id,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../flags.ts';
import type { Session } from '../session/session.ts';
import { activeTabOf, windowSection } from '../session/section-windows.ts';
import { active3d, is3DFocused } from '../view3d/state.ts';
import { openDimensionSettings } from './dimension-settings/DimensionSettingsDialog.tsx';
import { openDisplaySettings } from './display-settings/state.ts';
import { layerEdit, stopLayerEdit } from './layers-edit.ts';
import { LayerCombos } from './LayerCombos.tsx';
import { LayerTree, type TreeTarget } from './LayerTree.tsx';

/** Pohled, který panel řídí, a příkazy pro něj. */
interface Target extends TreeTarget {
  readonly view: GraphicView;
  readonly is3d: boolean;
  /** Řez / pohled nebo výkres obkladu v okně (bez kombinací vrstev a nástrojů půdorysu). */
  readonly drawing?: 'section' | 'room-elevation';
  reset(): void;
}

const localIds = (v: GraphicView): ReadonlySet<Id> => new Set(Object.keys(v.local.layerStates ?? {}));

/** Řez / pohled (fasáda) nebo výkres obkladu, který je v pracovním okně (H1c, připomínka 13. 12.). */
function drawingTarget(s: Session): Target | null {
  if (!flag('srafy')) return null;
  const d = s.model.display;
  const counts = layerCounts(s.model, null);
  const sec = windowSection(s, s.active);
  if (sec) {
    return {
      view: sec,
      is3d: false,
      drawing: 'section',
      state: (layerId) => layerState(d, sec, layerId),
      set: (layerId, patch) => s.run('section.setLayerState', { sectionId: sec.id, layerId, ...patch }),
      setMany: (states) => s.run('section.setLayerStates', { sectionId: sec.id, states }),
      local: localIds(sec),
      counts,
      reset: () => s.run('section.resetLayers', { sectionId: sec.id }),
    };
  }
  const re = s.model.roomElevations[activeTabOf(s, 'roomElevation') ?? ''];
  if (!re) return null;
  return {
    view: re,
    is3d: false,
    drawing: 'room-elevation',
    state: (layerId) => layerState(d, re, layerId),
    set: (layerId, patch) =>
      s.run('roomElevation.setLayerState', { roomElevationId: re.id, layerId, ...patch }),
    setMany: (states) => s.run('roomElevation.setLayerStates', { roomElevationId: re.id, states }),
    local: localIds(re),
    counts,
    reset: () => s.run('roomElevation.resetLayers', { roomElevationId: re.id }),
  };
}

function target(s: Session): Target {
  const d = s.model.display;
  const drawing = !is3DFocused(s) && drawingTarget(s);
  if (drawing) return drawing;
  if (is3DFocused(s)) {
    const v = active3d(s);
    return {
      view: v,
      is3d: true,
      state: (layerId) => layerState(d, v, layerId),
      set: (layerId, patch) => s.run('view3d.setLayerState', { viewId: v.id, layerId, ...patch }),
      setMany: (states) => s.run('view3d.setLayerStates', { viewId: v.id, states }),
      local: localIds(v),
      counts: layerCounts(s.model, null),
      // Styl znovu = místní úpravy (vrstvy) se zruší.
      reset: () => s.run('view3d.setStyle', { viewId: v.id, styleId: v.styleId }),
    };
  }
  const v = s.view;
  return {
    view: v,
    is3d: false,
    state: (layerId) => layerState(d, v, layerId),
    set: (layerId, patch) => s.run('view.setLayerState', { viewId: v.id, layerId, ...patch }),
    setMany: (states) => s.run('view.setLayerStates', { viewId: v.id, states }),
    local: localIds(v),
    counts: layerCounts(s.model, v.storeyId),
    reset: () => s.run('view.resetToStyle', { viewId: v.id }),
  };
}

/** Režim „upravit kombinaci“: oko a zámek píšou do kombinace vrstev stylu (všechny jeho pohledy). */
function comboTarget(s: Session, base: Target, comboId: Id): Target {
  return {
    ...base,
    state: (layerId) =>
      s.model.display.layerCombinations[comboId]?.states[layerId] ?? { visible: true, locked: false },
    set: (layerId, patch) =>
      s.run('layerCombination.setStates', { combinationId: comboId, states: { [layerId]: patch } }),
    setMany: (states) => s.run('layerCombination.setStates', { combinationId: comboId, states }),
    local: new Set(),
  };
}

/** Pod stromem půdorysu (H1b, připomínka uživatele 13. 12.): kombinace vrstev, pod nimi jen dvě tlačítka
 *  oken nastavení; „Co je vidět“ (podprvky kresby) je v Nastavení zobrazení › sloupec Tento pohled. */
function PlanTools({ s }: { s: Session }) {
  return (
    <>
      <LayerCombos s={s} />
      <div class="layer-links">
        <button
          data-testid="layers-display-settings"
          title="Všechny položky kresby (i co je vidět u oken a dveří) a významy čar, styly vedle sebe"
          onClick={() => openDisplaySettings(s)}
        >
          Nastavení zobrazení…
        </button>
        <button data-testid="layers-dim-settings" onClick={() => openDimensionSettings(s)}>
          Nastavení kót…
        </button>
      </div>
    </>
  );
}

/** Hlavička režimu úpravy kombinace vrstev stylu. */
function ComboHead({ s, name, styleName }: { s: Session; name: string; styleName: string }) {
  return (
    <>
      <h2 data-testid="layers-combo-edit">
        Vrstvy · kombinace {name} (styl {styleName})
      </h2>
      <p class="muted">
        Úprava platí ve všech pohledech stylů s touto kombinací; místní úpravy pohledů zůstanou.
      </p>
      <button
        data-testid="layers-combo-done"
        onClick={() => (stopLayerEdit(s), openDisplaySettings(s))}
        title="Konec úpravy kombinace, zpět do okna Nastavení zobrazení"
      >
        Hotovo
      </button>
    </>
  );
}

/** S přepínačem srafy je panel ve 3D stejný jako v půdorysu (pokyn uživatele 13. 12.): Šrafy, stavy, kombinace. */
function panelLook(t: Target) {
  const same3d = t.is3d && flag('srafy');
  const h1b = !t.is3d || same3d;
  return { same3d, h1b, hatches: h1b && flag('srafy') };
}

export function LayersPanel({ s }: { s: Session }) {
  const [query, setQuery] = useState('');
  const edit = layerEdit(s);
  const base = target(s);
  const t = edit ? comboTarget(s, base, edit.comboId) : base;
  const d = s.model.display;
  const style = styleOfView(d, t.view);
  const combo = d.layerCombinations[edit?.comboId ?? style.layerCombinationId];
  const modified = !edit && isViewModified(t.view);
  const plan = !edit && !t.is3d && !t.drawing;
  const locked = !edit && 'locked' in t.view && t.view.locked === true;
  const { same3d, h1b, hatches } = panelLook(t);
  return (
    <section
      data-testid="layers-panel"
      class={h1b ? 'layers-h1b' : undefined}
      data-target={edit ? 'combination' : t.is3d ? '3d' : (t.drawing ?? 'plan')}
    >
      {edit ? (
        <ComboHead s={s} name={combo?.name ?? ''} styleName={edit.styleName} />
      ) : (
        <h2>
          {`Vrstvy${t.is3d ? ' · 3D' : ''}${t.drawing ? ` · ${t.view.name}` : ''} · ` +
            `${combo?.name ?? style.name}${modified ? ' (upraveno)' : ''}`}
        </h2>
      )}
      {modified && (
        <button data-testid="layers-reset" title="Zrušit místní úpravy" onClick={() => t.reset()}>
          × Zrušit úpravy
        </button>
      )}
      {locked && (
        <p class="muted" data-testid="layers-locked">
          🔒 Pohled je zamčený na styl {style.name} – odemkněte ho (Obsah › Pohledy), nebo upravte styl.
        </p>
      )}
      <input
        data-testid="layers-search"
        placeholder="Hledat vrstvu…"
        value={query}
        onInput={(e) => setQuery(e.currentTarget.value)}
      />
      <fieldset class={`layer-fieldset${h1b ? ' layer-scroll' : ''}`} disabled={locked}>
        <LayerTree d={d} t={t} query={query} withAnnotations={!t.is3d} hatches={hatches} modes={h1b} />
      </fieldset>
      {plan && <PlanTools s={s} />}
      {same3d && !edit && <LayerCombos s={s} view={active3d(s)} />}
    </section>
  );
}
