// E – 3D okno vedle půdorysu (koncepce rozhraní, část 2 E; rozhodnutí 14; lišta podle Ardit Designeru):
// záložky s tlačítky Zobrazit vše / výběr / Zavřít, pod nimi lišta 3D pohledu (pohled · fáze · podlaží |
// otáčet, posun, přiblížit vše, Persp. / Axon., režim, slunce, procházka, Ořez, Řez, mřížka) a 3D model. Ukazuje uložený
// 3D pohled (View3d). Klik vybere prvek (výběr je společný s půdorysem), Shift+klik přidá / odebere;
// když kurzor stojí nad prvkem, ukáže se karta prvku.
import { fieldKeepsKey } from '../keys/field.ts';
import { sunDirection } from '@bim-light/core';
import { editedIds, groupUi } from '../session/groups.ts';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Session } from '../session/session.ts';
import { setScreen } from '../ui/bottom/groups.tsx';
import { ElementCard } from '../ui/HoverCard.tsx';
import { Toasts } from '../ui/Overlays.tsx';
import { IconButton } from '../ui/icons/Icon.tsx';
import { useSession } from '../ui/use-session.ts';
import type { DragTool } from './camera-rig.ts';
import { useSavedCamera } from './Camera3D.tsx';
import { Scope3DMenu } from './Scope3D.tsx';
import { SceneCache, type SceneContent } from './scene-cache.ts';
import type { Solid } from '@bim-light/core/solids-3d';
import { cursor3D } from './tool-3d.ts';
import {
  active3d,
  isFoundationOnly,
  close3D,
  focus3D,
  is3DFocused,
  show3D,
  shownProjection,
  view3d,
} from './state.ts';
import { revealedIds } from './reveal.ts';
import { Toolbar3D, type CameraUi } from './Toolbar3D.tsx';
import { useHotSide } from './use-hot-side.ts';
import { useHover3D } from './use-hover-3d.ts';
import { AppearanceDrop } from './use-appearance-drop.tsx';
import { cssVar, useViewer } from './use-viewer.ts';

/** Šedá okolí při úpravě skupiny (maketa menu skupiny A); bez přepínače průsvitné jako dosud. */
const editGrey = () => cssVar('--edit-rest') || '#dcdfe4';
import type { Viewer } from './viewer.ts';
import { SavedFrame, SavedTag } from '../ui/SavedFrame.tsx';
import { framedView } from '../session/saved-window.ts';
import { TempFrame } from '../ui/TempFrame.tsx';
import { beam3DEscape } from './beam-3d.ts';
import { currentTab } from '../session/tabs.ts';
import { tab3D } from './tab-3d.ts';
import { editKey, escapeKey } from '../interaction/keyboard.ts';
import './view3d.css';
import { selected3dIds } from './selection-3d.ts';
import { useTerrainLayer } from './terrain-3d.ts';
import { TerrainCredit } from '../ui/terrain/TerrainCredit.tsx';

/** Horní řádek 3D okna: záložky pohledů a vpravo Zobrazit vše / výběr ve 3D a Zavřít (dřív samostatná hlavička;
 *  připomínka uživatele 2026-11-30 – méně řádků nad 3D modelem). Název („3D · Celý model“) je štítek v rohu. */
function Top3D({ s }: { s: Session }) {
  return (
    <div class="window-3d-top">
      <span class="window-3d-actions">
        <IconButton
          icon="cube"
          label="Zobrazit vše ve 3D"
          shortcut="Ctrl+F4 / Shift+F4"
          testid="view3d-all"
          onClick={() => show3D(s, false)}
        />
        <IconButton
          icon="cube-selection"
          label="Zobrazit výběr ve 3D"
          shortcut="F4"
          testid="view3d-selection"
          onClick={() => show3D(s, true)}
        />
        <IconButton icon="close" label="Zavřít 3D okno" testid="view3d-close" onClick={() => close3D(s)} />
      </span>
    </div>
  );
}

/** Lišta 3D pohledu: vlevo rozsah (pohled, fáze, podlaží v jedné nabídce), vpravo nástroje jako v Arditu. */
function Bar3D(props: { s: Session; raw: readonly Solid[]; viewer: Viewer | null; cam: CameraUi }) {
  const { s } = props;
  return (
    <div class="window-3d-bar" data-testid="view3d-bar">
      <Scope3DMenu s={s} />
      <Toolbar3D {...props} />
    </div>
  );
}

/** Klávesy 3D okna. Posluchač se přihlásí jednou a volá vždy poslední `toggleWalk` (nález 55-2). */
function useKeys3D(s: Session, toggleWalk: () => void) {
  const walk = useRef(toggleWalk);
  walk.current = toggleWalk;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Tab ve 3D: předvýběr kandidátů pod kurzorem (skupiny-rozbor 19).
      const field = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
      if (e.key === 'Tab' && is3DFocused(s) && !field && tab3D(s, e.shiftKey))
        return (e.preventDefault(), s.changed());
      if (e.key === 'Escape' && is3DFocused(s) && beam3DEscape(s)) return (e.preventDefault(), s.changed());
      // 3D místo jediného okna nebo vedle výkresu a výkazu: půdorys klávesy nepřijímá, Esc / Del / Backspace / Ctrl+Z zpracuje 3D okno samo.
      const alone = (view3d(s).solo || noPlanKeys(s)) && is3DFocused(s);
      if (alone && !e.defaultPrevented && !fieldKeepsKey(e) && soloKey(s, e)) return e.preventDefault();
      if (e.key !== 'F3' || !e.shiftKey) return;
      e.preventDefault();
      walk.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s]);
}

/** Vedle 3D stojí okno, které klávesy modelu nezpracuje (výkres, výkaz, výkres obkladu)? */
function noPlanKeys(s: Session): boolean {
  const w = s.windows[s.active];
  return !!w && ['sheet', 'schedule', 'roomElevation', 'footing'].includes(currentTab(s, w).kind);
}

function soloKey(s: Session, e: KeyboardEvent): boolean {
  if (e.key !== 'Escape') return editKey(s, keyInfo(e));
  escapeKey(s);
  s.changed();
  return true;
}

const keyInfo = (e: KeyboardEvent) => ({
  key: e.key,
  shift: e.shiftKey,
  ctrl: e.ctrlKey || e.metaKey,
  alt: e.altKey,
});

/** Otáčet / posouvat a procházka (jen ovládání kamery, ne data pohledu); Shift+F3 procházka. */
function useCameraUi(s: Session, viewer: Viewer | null): CameraUi {
  const [tool, setToolState] = useState<DragTool>('orbit');
  const [walking, setWalking] = useState(false);
  const setTool = (t: DragTool) => {
    viewer?.rig.setDragTool(t);
    setToolState(t);
  };
  const toggleWalk = () => {
    if (!viewer) return;
    if (viewer.walk.active) return viewer.walk.stop();
    viewer.onWalkEnd = () => {
      setWalking(false);
      viewer.rig.setProjection(shownProjection(s));
      viewer.render();
    };
    viewer.walk.start((s.model.storeys[s.storeyId]?.elevation ?? 0) / 1000);
    setWalking(true);
  };
  useKeys3D(s, toggleWalk);
  return { tool, setTool, walking, toggleWalk };
}

/** Promítne data 3D pohledu do prohlížeče: vzhled, slunce, řez, mřížka, projekce. */
function useViewLook(s: Session, viewer: Viewer | null, solids: readonly Solid[]) {
  const v = active3d(s);
  const background = cssVar('--paper') || '#ffffff';
  const ink = cssVar('--ink') || '#1e1e1e';
  const sunDir = sunDirection(s.model, v.sun);
  const sunKey = `${sunDir.x},${sunDir.y},${sunDir.z}`;
  useEffect(
    () => viewer?.setLook({ mode: v.renderMode, background, ink, shadows: v.sun.shadows, sunDir }),
    [viewer, v.renderMode, background, ink, v.sun.shadows, sunKey, solids],
  );
  useEffect(() => viewer?.setCut(v.cutPlane), [viewer, v.cutPlane, solids]);
  const floor = s.model.storeys[s.storeyId]?.elevation ?? 0;
  useEffect(() => viewer?.setGrid(v.grid ? floor : null), [viewer, v.grid, floor, solids, background]);
  const projection = shownProjection(s);
  useEffect(() => viewer?.setProjection(projection), [viewer, projection]);
}

/** „i“ vpravo dole: karty prvků po podržení myši zapnout / vypnout (stejné nastavení jako v půdorysu). */
function InfoToggle({ s }: { s: Session }) {
  const on = s.screen.infoCards;
  return (
    <button
      class="info-3d"
      data-testid="view3d-info"
      aria-pressed={on}
      title={on ? 'Karty prvků po podržení myši (zapnuto)' : 'Karty prvků (vypnuto)'}
      onClick={() => setScreen(s, { infoCards: !on })}
    >
      i
    </button>
  );
}

/** V režimu Zobrazit skryté jde kliknutím trefit jen skrytý prvek (klik ho odkryje). */
function usePickable(viewer: Viewer | null, hidden: readonly string[] | null | undefined) {
  const key = hidden ? hidden.join(',') : null;
  useEffect(() => {
    if (!viewer) return;
    const set = hidden ? new Set(hidden) : null;
    viewer.pickable = set ? (id) => set.has(id) : null;
  }, [viewer, key]);
}

/** Zvýrazní vybrané prvky (výběr je společný s půdorysem). */
function useSelected(s: Session, viewer: Viewer | null, solids: readonly Solid[]) {
  const picked = selected3dIds(s.selection);
  useEffect(() => viewer?.setSelection(picked), [viewer, solids, picked.join(',')]);
}

/** Paměť scény patří sezení: zavřené a znovu otevřené 3D okno počítá jen to, co se mezitím změnilo. */
const scenes = new WeakMap<Session, SceneCache>();

function sceneOf(s: Session): SceneCache {
  let scene = scenes.get(s);
  if (!scene) scenes.set(s, (scene = new SceneCache()));
  return scene;
}

/** Tělesa a povrchy 3D pohledu; scéna si je pamatuje a po změně přepočítá jen dotčené (scene-cache.ts). */
function useScene(s: Session): SceneContent {
  const view = active3d(s);
  const { reveal } = view3d(s);
  const openCabinets = view3d(s).openCabinets || !!view.openCabinets;
  return useMemo(() => {
    const colors = { hidden: cssVar('--reveal') || '#d62828', ghost: cssVar('--reveal-ghost') || '#b4b4b4' };
    return sceneOf(s).build({
      model: s.model,
      view,
      openCabinets,
      edited: editedIds(s),
      grey: editGrey(),
      reveal: reveal ? colors : null,
    });
  }, [s.model, view, reveal, openCabinets, groupUi(s).edit]);
}

export function View3DWindow({ s }: { s: Session }) {
  useSession(s);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { viewer, error } = useViewer(s, canvas);
  const st = view3d(s);
  const v = active3d(s);
  const { raw, solids, sheets, joints } = useScene(s);
  useEffect(() => viewer?.setSolids(solids, sheets, joints), [viewer, solids, sheets, joints]);
  const terrain = useTerrainLayer(s, v, viewer);
  useViewLook(s, viewer, solids);
  useEffect(() => viewer?.setBox(v.sectionBox), [viewer, v.sectionBox]);
  useSavedCamera(s, viewer);
  usePickable(viewer, st.reveal ? revealedIds(s.model, v) : null);
  useSelected(s, viewer, solids);
  useHotSide(s, viewer);
  const saved = framedView(s, { kind: '3d', id: v.id });
  const cam = useCameraUi(s, viewer);
  const hover = useHover3D(s, viewer);
  const title = isFoundationOnly(s)
    ? '3D · Základy a deska'
    : v.temporary?.mode === 'isolate'
      ? `3D · Výběr (${v.temporary.elementIds.length})`
      : '3D · Celý model';
  return (
    <section
      class={st.focused ? 'window window-3d active' : 'window window-3d'}
      data-testid="window-3d"
      onMouseDown={() => focus3D(s)}
    >
      <Top3D s={s} />
      <Bar3D s={s} raw={raw} viewer={viewer} cam={cam} />
      <main class="workspace">
        <span class="view-label view-label-3d">
          <b data-testid="window-3d-title">{title}</b>
          <span class="view-hint">
            {cam.walking
              ? 'Procházka: W A S D pohyb, Q / E dolů / nahoru, tažení rozhlížení, Esc konec'
              : 'Levé tlačítko otáčí, pravé posouvá, kolečko přibližuje'}
          </span>
          <SavedTag s={s} index={s.active} saved={saved} />
        </span>
        <SavedFrame saved={saved} />
        <canvas ref={canvas} class="drawing" data-testid="canvas-3d" style={{ cursor: cursor3D(s) }} />
        {hover && <ElementCard s={s} id={hover.id} at={hover.at} order={hover.order} />}
        <AppearanceDrop s={s} viewer={viewer} />
        <TempFrame s={s} viewId={v.id} temp={v.temporary} />
        {st.reveal && (
          <div class="reveal-frame" data-testid="reveal-frame">
            <span>Zobrazit skryté prvky – klik na červený prvek ho odkryje, Esc konec</span>
          </div>
        )}
        {terrain?.photo && <TerrainCredit photo={terrain.photo} />}
        <InfoToggle s={s} />
        {error && <p class="view3d-error">{error}</p>}
        {st.focused && <Toasts s={s} />}
      </main>
    </section>
  );
}
