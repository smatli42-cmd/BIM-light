// Šířka panelu skříně: úzký, nebo široký (seznam skupin vlevo, skupina vpravo).
import { useEffect, useRef, useState } from 'preact/hooks';

/** Od této šířky panelu (rem) jsou skupiny vedle seznamu; šířka obrázků v úzkém a širokém panelu. */
const WIDE_FROM = 45;
export const PIC_W = { narrow: 248, wide: 356 };

/** Je panel široký? Měří se v rem, ať rozhoduje velikost rozhraní i tah dělítka. */
export function useWide() {
  const ref = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 12;
      setWide(el.offsetWidth / rem >= WIDE_FROM);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, wide };
}
