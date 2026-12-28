// Panel Vrstvy (katalog pohledů: úroveň 2; docs/maketa-panel-hladin.md, varianta A – Sloupce): stav a zámek u každé
// vrstvy, pod stromem kombinace vrstev nezávislé na stylu (H1b) a × (zruší místní úpravy).
// Modelové prvky spadají do vrstvy podle kategorie; anotace (kóty) do skupiny anotací. Vrstvy jsou strom
// (navrh-hladiny-kategorie 4.5, layers/) s oddílem Skupiny anotací.
// Řídí okno, ve kterém se pracuje (jako Archicad / Revit): je-li aktivní 3D okno, mění vrstvy 3D pohledu
// (view3d.setLayerState; se srafy stejný panel i s kombinacemi); s přepínačem srafy řez / pohled (section.setLayerState) a výkres obkladu
// (roomElevation.setLayerState) v pracovním okně (H1c, připomínka 13. 12.); jinak aktivní půdorys
// (view.setLayerState). Režim „upravit kombinaci“ (✎ u stylu v okně Nastavení zobrazení, SP1) píše do
// kombinace vrstev stylu (layerCombination.setStates).
import { unlockPlace } from './infopanel/saved-view.tsx';
import {
  comboLayerState,
  isViewModified,
  layerCounts,
  layerState,
  styleOfView,
  type GraphicView,
  type Id,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { activeTabOf, shownView, windowSection } from '../session/section-windows.ts';
import { active3d, is3DFocused } from '../view3d/state.ts';
import { openDisplaySettings } from './display-settings/state.ts';
import { layerEdit, stopLayerEdit } from './layers-edit.ts';
import { ComboFooter } from './layers/ComboFooter.tsx';
import { ComboTop, ResetLine, TargetName } from './side-panel/ComboTop.tsx';
import { LayersColumns } from './layers/LayersColumns.tsx';
import type { PanelTarget } from './layers/layer-ops.ts';

/** Pohled, který panel řídí, a příkazy pro něj. */
interface Target extends PanelTarget {
  readonly view: GraphicView;
  readonly is3d: boolean;
  /** Řez / pohled nebo výkres obkladu v okně (bez kombinací vrstev a nástrojů půdorysu). */
  readonly drawing?: 'section' | 'room-elevation';
  reset(): void;
}

/** Čtení stavů pohledu: vlastní, podle stylu nebo kombinace (bez místní úpravy) a klíč pohledu. */
const reads = (s: Session, v: GraphicView & { readonly id: Id }) => ({
  key: v.id,
  state: (layerId: Id) => layerState(s.model.display, v, layerId),
  base: (layerId: Id) => comboLayerState(s.model.display, v, layerId),
});

const localIds = (v: GraphicView): ReadonlySet<Id> => new Set(Object.keys(v.local.layerStates ?? {}));

/** Řez / pohled (fasáda) nebo výkres obkladu, který je v pracovním okně (H1c, připomínka 13. 12.). */
function drawingTarget(s: Session): Target | null {
  const counts = layerCounts(s.model, null);
  const sec = windowSection(s, s.active);
  if (sec) {
    return {
      view: sec,
      is3d: false,
      drawing: 'section',
      ...reads(s, sec),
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
    ...reads(s, re),
    set: (layerId, patch) =>
      s.run('roomElevation.setLayerState', { roomElevationId: re.id, layerId, ...patch }),
    setMany: (states) => s.run('roomElevation.setLayerStates', { roomElevationId: re.id, states }),
    local: localIds(re),
    counts,
    reset: () => s.run('roomElevation.resetLayers', { roomElevationId: re.id }),
  };
}

function target(s: Session): Target {
  const drawing = !is3DFocused(s) && drawingTarget(s);
  if (drawing) return drawing;
  if (is3DFocused(s)) {
    const v = active3d(s);
    return {
      view: v,
      is3d: true,
      ...reads(s, v),
      set: (layerId, patch) => s.run('view3d.setLayerState', { viewId: v.id, layerId, ...patch }),
      setMany: (states) => s.run('view3d.setLayerStates', { viewId: v.id, states }),
      local: localIds(v),
      counts: layerCounts(s.model, null),
      // Styl znovu = místní úpravy (vrstvy) se zruší.
      reset: () => s.run('view3d.setStyle', { viewId: v.id, styleId: v.styleId }),
    };
  }
  const v = shownView(s);
  return {
    view: v,
    is3d: false,
    ...reads(s, v),
    set: (layerId, patch) => s.run('view.setLayerState', { viewId: v.id, layerId, ...patch }),
    setMany: (states) => s.run('view.setLayerStates', { viewId: v.id, states }),
    local: localIds(v),
    counts: layerCounts(s.model, v.storeyId),
    reset: () => s.run('view.resetToStyle', { viewId: v.id }),
  };
}

/** Režim „upravit kombinaci“: oko a zámek píšou do kombinace vrstev stylu (všechny jeho pohledy). */
function comboTarget(s: Session, base: Target, comboId: Id): Target {
  const { base: _style, ...view } = base;
  return {
    ...view,
    key: comboId,
    state: (layerId) =>
      s.model.display.layerCombinations[comboId]?.states[layerId] ?? { visible: true, locked: false },
    set: (layerId, patch) =>
      s.run('layerCombination.setStates', { combinationId: comboId, states: { [layerId]: patch } }),
    setMany: (states) => s.run('layerCombination.setStates', { combinationId: comboId, states }),
    local: new Set(),
  };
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

/** Proč vrstvy nejdou měnit. */
const LockedNote = ({ style }: { style: string }) => (
  <p class="muted" data-testid="layers-locked">
    🔒 Pohled je zamčený na styl {style} – odemkněte ho ({unlockPlace()}), nebo upravte styl.
  </p>
);

/** Hlava panelu Sloupce: co panel řídí a vpravo „× Zrušit úpravy“ (docs/maketa-panel-hladin.md). */
function ColumnsHead(p: { name: string; modified: boolean; reset: () => void }) {
  return (
    <div class="lc-head">
      <h2>{`${p.name}${p.modified ? ' (upraveno)' : ''}`}</h2>
      {p.modified && (
        <button
          type="button"
          class="lc-link"
          data-testid="layers-reset"
          title="Zrušit místní úpravy"
          onClick={p.reset}
        >
          × Zrušit úpravy
        </button>
      )}
    </div>
  );
}

/** Co panel řídí: „Vrstvy · 3D · Studie“, u řezu a výkresu obkladu jeho název. */
const targetName = (t: Target, look: string) =>
  `Vrstvy${t.is3d ? ' · 3D' : ''}${t.drawing ? ` · ${t.view.name}` : ''} · ${look}`;

/** Panel je ve 3D stejný jako v půdorysu (pokyn uživatele 13. 12.): Šrafy, stavy, kombinace. */
export function LayersPanel({ s, comboOnTop }: { s: Session; comboOnTop?: boolean }) {
  const edit = layerEdit(s);
  const base = target(s);
  const t = edit ? comboTarget(s, base, edit.comboId) : base;
  const d = s.model.display;
  const style = styleOfView(d, t.view);
  const combo = d.layerCombinations[edit?.comboId ?? style.layerCombinationId];
  const plan = !edit && !t.is3d && !t.drawing;
  const locked = !edit && 'locked' in t.view && t.view.locked === true;
  const combos = plan || (t.is3d && !edit);
  const comboView = t.is3d ? active3d(s) : s.view;
  const modified = isViewModified(t.view);
  return (
    <LayersColumns
      s={s}
      d={d}
      t={t}
      annotations={!t.is3d}
      readOnly={locked}
      target={edit ? 'combination' : t.is3d ? '3d' : (t.drawing ?? 'plan')}
      head={
        <>
          {edit ? (
            <ComboHead s={s} name={combo?.name ?? ''} styleName={edit.styleName} />
          ) : comboOnTop ? (
            <>
              {combos && <ComboTop s={s} view={comboView} plan={plan} style={style.name} />}
              {(t.is3d || t.drawing) && <TargetName name={t.is3d ? '3D pohled' : t.view.name} />}
            </>
          ) : (
            <ColumnsHead
              name={targetName(t, combo?.name ?? style.name)}
              modified={modified}
              reset={() => t.reset()}
            />
          )}
          {locked && <LockedNote style={style.name} />}
        </>
      }
      foot={
        comboOnTop
          ? !edit && modified && <ResetLine reset={() => t.reset()} />
          : combos && <ComboFooter s={s} view={comboView} plan={plan} />
      }
    />
  );
}
