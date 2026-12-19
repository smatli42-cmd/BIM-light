// Velikost místa na kresbu v bodech (jako malé pohledy editoru skříně): sleduje změnu velikosti okna.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ptPx } from '../cabinet-editor/local-viewport.ts';

export function usePicBox<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth / ptPx(), h: el.clientHeight / ptPx() }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, box, scale: ptPx() };
}
