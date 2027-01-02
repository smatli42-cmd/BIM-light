// Přiblížení papíru v okně Vzhled výkazu: dokud ho uživatel nezmění, je vidět celá tabulka. Kolečko přibližuje ke
// kurzoru, prostřední tlačítko posouvá a dvojklik jím ukáže celou tabulku, jako na ostatních plochách programu.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { wheelZoomStep } from '../../canvas/wheel.ts';
import { clampScale, fitPlace, zoomTo, type PaperPlace, type Size, type ZoomedPlace } from './zoom.ts';

/** Velikost plochy bez posuvníků. */
function useRoom(el: { current: HTMLElement | null }): Size {
  const [room, setRoom] = useState<Size>({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const box = el.current;
    if (!box) return;
    const read = () =>
      setRoom((r) => {
        const next = { w: box.clientWidth, h: box.clientHeight };
        return r.w === next.w && r.h === next.h ? r : next;
      });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  return room;
}

export interface PaperZoom {
  readonly ref: { current: HTMLDivElement | null };
  /** null = plocha ještě nemá velikost. */
  readonly place: PaperPlace | null;
  /** Celá šířka a výška plochy (px). */
  readonly desk: Size;
  /** Přiblíží na `k` px/mm kolem středu plochy. */
  to(k: number): void;
  fit(): void;
}

/** Prostřední tlačítko: posun plochy. */
function pan(el: HTMLElement, e: MouseEvent) {
  const from = { x: e.clientX + el.scrollLeft, y: e.clientY + el.scrollTop };
  const move = (ev: MouseEvent) => el.scrollTo(from.x - ev.clientX, from.y - ev.clientY);
  const up = () => {
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', up);
  };
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up);
}

type At = { readonly x: number; readonly y: number };

/** Kolečko, prostřední tlačítko a změna velikosti okna; `by` = násobek přiblížení k místu kurzoru. */
function useWheelAndPan(
  ref: { current: HTMLElement | null },
  by: (k: number, at: At) => void,
  fit: () => void,
) {
  const live = useRef({ by, fit });
  live.current = { by, fit };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => live.current.fit();
    const at = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const wheel = (e: WheelEvent) => {
      // Posun do strany (Shift + kolečko) nechává prohlížeči.
      if (!e.deltaY) return;
      e.preventDefault();
      if (e.buttons === 0) live.current.by(wheelZoomStep(e), at(e));
    };
    const down = (e: MouseEvent) => {
      if (e.button !== 1) return;
      e.preventDefault();
      if (e.detail === 2) fit();
      else pan(el, e);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('mousedown', down);
    window.addEventListener('resize', fit);
    return () => {
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('mousedown', down);
      window.removeEventListener('resize', fit);
    };
  }, []);
}

/** `held` = táhne se hrana: papír se při tom nesmí pod myší pohnout ani změnit velikost. */
export function usePaperZoom(box: Size, text: number, held: boolean): PaperZoom {
  const ref = useRef<HTMLDivElement>(null);
  const room = useRoom(ref);
  const [manual, setManual] = useState<ZoomedPlace | null>(null);
  const last = useRef<PaperPlace | null>(null);
  const fitted = held && last.current ? last.current : room.w > 0 ? fitPlace(box, room, text) : null;
  const place = manual ?? fitted;
  last.current = place;
  const to = (k: number, at = { x: room.w / 2, y: room.h / 2 }) => {
    const el = ref.current;
    if (!el || !last.current) return;
    const now = { x: el.scrollLeft, y: el.scrollTop };
    setManual(zoomTo(last.current, now, at, clampScale(k, box), room));
  };
  const fit = () => setManual(null);
  useLayoutEffect(() => {
    if (manual) ref.current?.scrollTo(manual.scroll.x, manual.scroll.y);
    else ref.current?.scrollTo(0, 0);
  }, [manual]);
  useWheelAndPan(ref, (by, at) => last.current && to(last.current.k * by, at), fit);
  const [w, h] = place ? [box.w * place.k + 2 * place.left, box.h * place.k + 2 * place.top] : [0, 0];
  return { ref, place, desk: { w: Math.floor(w), h: Math.floor(h) }, to, fit };
}
