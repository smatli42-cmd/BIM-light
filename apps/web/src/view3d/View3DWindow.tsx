// E – 3D okno vedle půdorysu (koncepce rozhraní, část 2 E; rozhodnutí 14; lišta podle Ardit Designeru):
// záložky s tlačítky Zobrazit vše / výběr / Zavřít, pod nimi lišta 3D pohledu (pohled · fáze · podlaží |
// otáčet, posun, přiblížit vše, Persp. / Axon., režim, slunce, procházka, Ořez, Řez, mřížka) a 3D model. Ukazuje uložený
// 3D pohled (View3d). Klik vybere prvek (výběr je společný s půdorysem), Shift+klik přidá / odebere;
// když kurzor stojí nad prvkem, ukáže se karta prvku.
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
import { cutSolids, exactCut } from './clip-plane.ts';
import { clipSolids } from './clip.ts';
import { Scope3DMenu } from './Scope3D.tsx';
import { modelSolids, viewSheets } from './scene-model.ts';
import type { Solid } from './solids.ts';
import { cursor3D } from './tool-3d.ts';
import { active3d, close3D, focus3D, is3DFocused, show3D, view3d } from './state.ts';
import { Toolbar3D, type CameraUi } from './Toolbar3D.tsx';
import { useHover3D } from './use-hover-3d.ts';
import { AppearanceDrop } from './use-appearance-drop.tsx';
import { cssVar, useViewer } from './use-viewer.ts';
import { flag } from '../flags.ts';

/** Šedá okolí při úpravě skupiny (maketa menu skupiny A); bez přepínače průsvitné jako dosud. */
const editGrey = () => (flag('menu-skupiny') ? cssVar('--edit-rest') || '#dcdfe4' : undefined);
import type { Viewer } from './viewer.ts';
import { TempFrame } from '../ui/TempFrame.tsx';
import { editedSolids, revealSolids, unhiddenView } from './reveal.ts';
import { beam3DEscape } from './beam-3d.ts';
import { tab3D } from './tab-3d.ts';
import { editKey } from '../interaction/keyboard.ts';
import './view3d.css';
import { selected3dIds } from './selection-3d.ts';
import { surfacePatternLines } from './surface-pattern-lines.ts';
import { paintedFaceSheets, surfaceColorSolids } from './surface-colors-3d.ts';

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
      viewer.rig.setProjection(active3d(s).projection);
      viewer.render();
    };
    viewer.walk.start((s.model.storeys[s.storeyId]?.elevation ?? 0) / 1000);
    setWalking(true);
  };
  useEffect(() => {
    const keyInfo = (e: KeyboardEvent) => ({
      key: e.key,
      shift: e.shiftKey,
      ctrl: e.ctrlKey || e.metaKey,
      alt: e.altKey,
    });
    const onKey = (e: KeyboardEvent) => {
      // Tab ve 3D: předvýběr kandidátů pod kurzorem (skupiny-rozbor 19).
      const field = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
      if (e.key === 'Tab' && is3DFocused(s) && !field && tab3D(s, e.shiftKey))
        return (e.preventDefault(), s.changed());
      if (e.key === 'Escape' && is3DFocused(s) && beam3DEscape(s)) return (e.preventDefault(), s.changed());
      // 3D místo jediného okna: půdorys klávesy nepřijímá, Del / Backspace / Ctrl+Z zpracuje 3D okno samo.
      if (view3d(s).solo && is3DFocused(s) && !field && editKey(s, keyInfo(e))) return e.preventDefault();
      if (e.key !== 'F3' || !e.shiftKey) return;
      e.preventDefault();
      toggleWalk();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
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
  useEffect(() => viewer?.setProjection(v.projection), [viewer, v.projection]);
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

/** Tělesa a povrchy 3D pohledu: rozsah podlaží, dočasné skrytí / izolace, ořezový kvádr a řez rovinou. */
function useScene(s: Session) {
  const v = active3d(s);
  const reveal = view3d(s).reveal;
  const openCab = view3d(s).openCabinets;
  const raw = useMemo(() => {
    const storeys = v.storeyIds ? new Set(v.storeyIds) : null;
    if (!reveal)
      return editedSolids(modelSolids(s.model, v, null, storeys, openCab), editedIds(s), editGrey());
    // Zobrazit skryté prvky: tělesa i se skrytými, skryté červeně, ostatní bledě (reveal.ts).
    const all = modelSolids(s.model, unhiddenView(v), null, storeys, openCab);
    const colors = { hidden: cssVar('--reveal') || '#d62828', ghost: cssVar('--reveal-ghost') || '#b4b4b4' };
    return revealSolids(s.model, v, all, colors);
  }, [s.model, v, reveal, openCab, groupUi(s).edit]);
  const box = v.sectionBox;
  const cut = v.cutPlane;
  const solids = useMemo(() => {
    const boxed = box ? clipSolids(raw, box) : raw;
    const cutDone = cut && exactCut(cut) ? cutSolids(boxed, cut) : boxed;
    // Barva plochy podle povrchu (navrh-povrchove-srafy Rozhodl Code 23).
    return surfaceColorSolids(s.model, cutDone);
  }, [raw, box, cut]);
  const surfaces = useMemo(() => {
    if (reveal) return { sheets: [], joints: [] };
    const rooms = viewSheets(s.model, v, null, box);
    return { ...rooms, sheets: [...rooms.sheets, ...paintedFaceSheets(s.model, solids)] };
  }, [s.model, v, box, reveal, solids]);
  // Povrchové šrafy (navrh-povrchove-srafy P4) z oříznutých těles – kreslí se jako spáry obkladů.
  const patterns = useMemo(
    () => (reveal ? [] : surfacePatternLines(s.model, v, solids)),
    [s.model, v, solids, reveal],
  );
  const joints = useMemo(() => [...surfaces.joints, ...patterns], [surfaces.joints, patterns]);
  return { raw, solids, sheets: surfaces.sheets, joints };
}

export function View3DWindow({ s }: { s: Session }) {
  useSession(s);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { viewer, error } = useViewer(s, canvas);
  const st = view3d(s);
  const v = active3d(s);
  const { raw, solids, sheets, joints } = useScene(s);
  useEffect(() => viewer?.setSolids(solids, sheets, joints), [viewer, solids, sheets, joints]);
  useViewLook(s, viewer, solids);
  useEffect(() => viewer?.setBox(v.sectionBox), [viewer, v.sectionBox]);
  useEffect(() => viewer?.fit(), [viewer, st.fit]);
  usePickable(viewer, st.reveal ? v.hiddenElements : null);
  const picked = selected3dIds(s.selection);
  useEffect(() => viewer?.setSelection(picked), [viewer, solids, picked.join(',')]);
  const cam = useCameraUi(s, viewer);
  const hover = useHover3D(s, viewer);
  const title =
    v.temporary?.mode === 'isolate' ? `3D · Výběr (${v.temporary.elementIds.length})` : '3D · Celý model';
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
        </span>
        <canvas ref={canvas} class="drawing" data-testid="canvas-3d" style={{ cursor: cursor3D(s) }} />
        {hover && <ElementCard s={s} id={hover.id} at={hover.at} order={hover.order} />}
        <AppearanceDrop s={s} viewer={viewer} />
        <TempFrame s={s} viewId={v.id} temp={v.temporary} />
        {st.reveal && (
          <div class="reveal-frame" data-testid="reveal-frame">
            <span>Zobrazit skryté prvky – klik na červený prvek ho odkryje, Esc konec</span>
          </div>
        )}
        <InfoToggle s={s} />
        {error && <p class="view3d-error">{error}</p>}
        {st.focused && <Toasts s={s} />}
      </main>
    </section>
  );
}
