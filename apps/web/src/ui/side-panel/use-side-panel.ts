// Chování pravého panelu R6: malé okno, žádosti o sekci z jiných míst a zavírání panelu vysunutého přes výkres
// (docs/STAV-pravy-panel.md, akceptace 3 a 6).
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { aiFromUrl, aiState } from '../../ai/ai-state.ts';
import { helpState } from '../../help/help-state.ts';
import type { Session } from '../../session/session.ts';
import { closeSide, isNarrow, openSide, sidePanel, startSidePanel } from '../../session/side-panel.ts';
import { currentTab, tabKey } from '../../session/tabs.ts';
import { view3d } from '../../view3d/state.ts';
import { layerEdit } from '../layers-edit.ts';

/** Po otevření pohledu se panel zavře o chvíli později, aby šel dvojklik na přejmenování. */
export const CLOSE_DELAY_MS = 400;

/** Je okno malé? Změna velikosti okna i rozhraní se projeví hned. */
export function useNarrow(): boolean {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const on = () => setWidth(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return isNarrow(width);
}

/** Nápověda, AI a úprava kombinace vrstev si o svou sekci řeknou samy (help-state, ai-state, layers-edit). */
export function useRequests(s: Session, slides: boolean) {
  const help = helpState(s).request;
  const ai = aiState(s).request;
  const layers = layerEdit(s)?.request ?? 0;
  startSidePanel(s, help > 0 ? 'help' : aiFromUrl() ? 'ai' : slides ? null : 'contents');
  useEffect(() => {
    if (help > 0) openSide(s, 'help');
  }, [help]);
  useEffect(() => {
    if (ai > 0) openSide(s, 'ai');
  }, [ai]);
  useEffect(() => {
    if (layers > 0) openSide(s, 'layers');
  }, [layers]);
}

/** Co je právě otevřené v okně, ve kterém se pracuje. */
function viewKey(s: Session): string {
  const w = s.windows[s.active];
  const v3 = view3d(s);
  return `${w ? tabKey(currentTab(s, w)) : ''}|${v3.open ? (v3.viewId ?? '3d') : ''}`;
}

/** Rozepsané pole v panelu (název pohledu, údaj projektu, vlastnost materiálu). */
function openField(): HTMLElement | null {
  const a = document.activeElement;
  return a instanceof HTMLElement && a.matches('.sd-wrap :is(input, textarea)') ? a : null;
}

/** Vysunutý panel zavře klik do výkresu a otevření pohledu. Vrátí, co zavření zadrží (dvojklik v panelu). */
export function useAutoClose(s: Session, over: boolean): () => void {
  const timer = useRef(0);
  const hold = () => window.clearTimeout(timer.current);
  // Hned s překreslením: klik těsně po „Nechat vedle výkresu“ by jinak panel ještě zavřel.
  useLayoutEffect(() => {
    if (!over) return;
    const down = (e: PointerEvent) => {
      if (!(e.target instanceof Element && e.target.closest('.windows'))) return;
      // Pole zapíše hodnotu při ztrátě kurzoru; musí to stihnout dřív, než s panelem zmizí.
      openField()?.blur();
      closeSide(s);
    };
    document.addEventListener('pointerdown', down, true);
    return () => document.removeEventListener('pointerdown', down, true);
  }, [s, over]);
  const key = `${viewKey(s)}|${sidePanel(s).opened}`;
  const last = useRef(key);
  useEffect(() => {
    if (last.current === key) return;
    last.current = key;
    if (!over) return;
    const open = sidePanel(s).open;
    hold();
    timer.current = window.setTimeout(() => {
      // Nový nebo zkopírovaný pohled má hned pole na název: panel počká na klik do výkresu.
      if (sidePanel(s).open === open && !openField()) closeSide(s);
    }, CLOSE_DELAY_MS);
  }, [key, over]);
  useEffect(() => hold, []);
  return hold;
}
