// Přiblížení a posun velkého pohledu editoru sestavy (připomínka uživatele k A5d: „nejde v něm zoomovat“):
// kolečko přibližuje k místu kurzoru, prostřední tlačítko posouvá, dvojklik prostředním vrátí celý pohled
// (jako v půdorysu programu a v editoru skříně). Mění jen umístění kresby, model ne.
import { useEffect, useState } from 'preact/hooks';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { wheelZoomStep } from '../../canvas/wheel.ts';

/** Přiblížení `z` a posun (body) nad kresbou vepsanou do okna. */
export interface StageZoom {
  readonly z: number;
  readonly dx: number;
  readonly dy: number;
}

export const NO_ZOOM: StageZoom = { z: 1, dx: 0, dy: 0 };
const [MIN, MAX] = [0.25, 40];

/** Umístění kresby po přiblížení: bod p (body) → z·p + posun. */
export function zoomed(at: Place, v: StageZoom): Place {
  return { k: at.k * v.z, x: at.x * v.z + v.dx, y: at.y * v.z + v.dy };
}

/** Přiblížení `by`× k bodu c (body okna); bod pod kurzorem zůstane na místě. */
export function zoomAt(v: StageZoom, c: { x: number; y: number }, by: number): StageZoom {
  const z = Math.min(MAX, Math.max(MIN, v.z * by));
  const f = z / v.z;
  return { z, dx: f * (v.dx - c.x) + c.x, dy: f * (v.dy - c.y) + c.y };
}

/** Kolečko a prostřední tlačítko nad prvkem `el`; `reset` (např. druh pohledu) vrátí celý pohled. */
export function useStageZoom(el: HTMLElement | null, scale: number, reset: string): StageZoom {
  return useZoomControl(el, scale, reset)[0];
}

/** Totéž i s nastavením přiblížení – pro tlačítka ± a „celý kus“ spodní lišty (editor šablon). */
export function useZoomControl(el: HTMLElement | null, scale: number, reset: string) {
  const [view, setView] = useState(NO_ZOOM);
  useEffect(() => setView(NO_ZOOM), [reset]);
  useEffect(() => {
    if (!el) return;
    const pt = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      setView((v) => zoomAt(v, pt(e), wheelZoomStep(e)));
    };
    const down = (e: MouseEvent) => {
      if (e.button !== 1) return;
      e.preventDefault();
      if (e.detail === 2) return setView(NO_ZOOM);
      let last = pt(e);
      const move = (ev: MouseEvent) => {
        const p = pt(ev);
        setView((v) => ({ ...v, dx: v.dx + p.x - last.x, dy: v.dy + p.y - last.y }));
        last = p;
      };
      const up = () => {
        window.removeEventListener('mousemove', move);
        window.removeEventListener('mouseup', up);
      };
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('mousedown', down);
    return () => {
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('mousedown', down);
    };
  }, [el, scale]);
  return [view, setView] as const;
}
