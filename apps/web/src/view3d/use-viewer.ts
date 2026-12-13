// Napojení 3D prohlížeče na sezení: vytvoření (WebGL), velikost podle okna, výběr kliknutím (výběr je
// společný s půdorysem, Shift / Ctrl+klik přidá / odebere, klik na prvek skupiny vybere celou skupinu), tažení úchytů kvádru a roviny řezu jako příkazy.
import { subjectState, type Category } from '@bim-light/core';
import { joinClick } from '../interaction/join.ts';
import { useEffect, useState } from 'preact/hooks';
import type { Session } from '../session/session.ts';
import { afterPick, selectedIds, selectIds } from '../session/groups.ts';
import { active3d, setBox3D, view3d } from './state.ts';
import { unhideInView } from '../session/hidden.ts';
import { installTestHook3D } from './test-hook-3d.ts';
import { Viewer } from './viewer.ts';
import { click3DTabbed, tool3DTabbed, track3D } from './tab-3d.ts';
import { beam3DClick } from './beam-3d.ts';
import { roofWindow3DClick } from './roof-window-3d.ts';
import { pickHits } from './pick-hits.ts';
import { registerSurface } from '../ai/live/live-surfaces.ts';
import { Box3 } from 'three';

export const cssVar = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Prvek pod kurzorem ve 3D, který jde vybrat (zamčená vrstva = jako do prázdna). */
function pickedElement(s: Session, id: string | null): { readonly id: string } | undefined {
  if (!id) return undefined;
  const m = s.model;
  // Zamčená vrstva 3D pohledu (panel Vrstvy ve 3D) = prvek nejde vybrat, klik jde jako do prázdna.
  // Strom vrstev: skříň a předmět mají vlastní podkategorii (druh), proto i `kind` (kontrola rozdílu H1).
  const free = (category: Category, kind?: string) =>
    !subjectState(m.display, active3d(s), kind ? { category, kind } : { category }).locked;
  const hit = m.elements[id];
  if (hit) return free(hit.category) ? hit : undefined;
  if (m.openings[id]?.fill) return m.openings[id]; // okno / dveře ve 3D = otvor s výplní
  if (m.slabOpenings[id]?.fill) return m.slabOpenings[id]; // střešní okno
  const other = [
    [m.stairs[id], 'stair', 'stair'], // schodiště (S2)
    [m.railings[id], 'railing', 'railing'], // zábradlí (S3)
    [m.cabinets[id], 'furniture', 'cabinet'], // skříň (nábytek N1)
    [m.items?.[id], 'furniture', 'item'], // volný předmět (předměty P1; připomínka uživatele 2026-12-13)
  ] as const;
  return other.find(([el, category, kind]) => el && free(category, kind))?.[0];
}

/** Klik bez tažení (posun do 4 px) = výběr; tažení otáčí nebo posouvá. */
function clickPick(s: Session, v: Viewer) {
  let down: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent) => (down = e.button === 0 ? { x: e.offsetX, y: e.offsetY } : null);
  const onUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.offsetX - down.x, e.offsetY - down.y) > 4) return;
    down = null;
    const toggle = e.shiftKey || e.ctrlKey || e.metaKey;
    if (s.tool.id === 'beam')
      return void (beam3DClick(s, pickHits(v, e.offsetX, e.offsetY), tool3DTabbed(s)), s.changed());
    if (s.tool.id === 'roofWindow')
      return void (roofWindow3DClick(s, pickHits(v, e.offsetX, e.offsetY)), s.changed());
    if (!view3d(s).reveal && click3DTabbed(s, toggle)) return s.changed();
    const id = v.pickAll(e.offsetX, e.offsetY)[0] ?? null;
    // Zobrazit skryté prvky (Revit Odkrýt prvek): klik na červený (skrytý) prvek ho odkryje.
    if (view3d(s).reveal) return void (id && unhideInView(s, active3d(s).id, [id]));
    // Výběr ve 3D nepřepíná podlaží půdorysu (pokyn uživatele 2026-11-27): prvek jiného podlaží se vybere,
    // info box ho ukáže a mění, půdorys zůstane.
    const el = pickedElement(s, id);
    if (s.tool.id === 'join') return void (joinClick(s, el?.id ?? null), s.changed());
    const before = selectedIds(s);
    if (!el) s.selection.clear();
    else if (!toggle) selectIds(s, [el.id]);
    else
      selectIds(s, before.includes(el.id) ? before.filter((id) => id !== el.id) : [...before, el.id], true);
    afterPick(s, before, toggle);
    s.changed();
  };
  const onMove = (e: PointerEvent) => {
    if (track3D(s, v, { x: e.offsetX, y: e.offsetY })) s.changed();
  };
  v.canvas.addEventListener('pointermove', onMove);
  v.canvas.addEventListener('pointerdown', onDown);
  v.canvas.addEventListener('pointerup', onUp);
  return () => {
    v.canvas.removeEventListener('pointermove', onMove);
    v.canvas.removeEventListener('pointerdown', onDown);
    v.canvas.removeEventListener('pointerup', onUp);
  };
}

/** Přiblíží kameru na prvky `ids` (app_view › zoomTo); false = žádný z nich ve scéně není. */
function fitIds(v: Viewer, ids: readonly string[]): boolean {
  const want = new Set(ids);
  const box = new Box3();
  for (const g of v.root.children) if (want.has(g.userData.elementId as string)) box.expandByObject(g);
  if (box.isEmpty()) return false;
  v.rig.fit(box);
  v.render();
  return true;
}

export function useViewer(s: Session, canvas: { current: HTMLCanvasElement | null }) {
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let v: Viewer;
    try {
      v = new Viewer(el, { background: cssVar('--paper') || '#ffffff', selection: cssVar('--accent') });
    } catch {
      setError('3D okno potřebuje WebGL – v tomto prohlížeči není dostupné.');
      return;
    }
    const resize = () => v.resize(el.clientWidth, el.clientHeight);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    v.onBoxChange = (box) => setBox3D(s, box);
    v.onCutChange = (plane) => s.run('view3d.setCutPlane', { viewId: active3d(s).id, plane });
    const offPick = clickPick(s, v);
    const offHook = installTestHook3D(s, v);
    // Snímek 3D pro AI (most naživo M2): vykreslit na požádání a přečíst ve stejném snímku.
    const offSurface = registerSurface(s, '3d', {
      kind: '3d',
      draw: () => (v.renderNow(), v.canvas),
      fit: (ids) => fitIds(v, ids),
    });
    setViewer(v);
    return () => {
      offSurface();
      observer.disconnect();
      offPick();
      offHook();
      v.dispose();
    };
  }, []);
  return { viewer, error };
}
