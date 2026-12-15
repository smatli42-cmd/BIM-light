// Krok kurzoru (standard ručního kreslení 2.10, pokyn uživatele 2026-12-15): bez přichytávání ke kroku (F9)
// se poloha myši zaokrouhlí jen pod hranicí viditelnosti – na „hezký“ krok řady 1-2-5, který je na obrazovce
// nejvýš 2 px, a nikdy hrubší než krok plochy (model 10 mm, papír 0,5 mm). Při běžném zoomu se tak nic
// nemění, při přiblížení kurzor jde plynule (žádné skoky po 0,5 mm v detailu symbolu).

/** Nejjemnější krok (mm) – čísla zůstanou čitelná. */
const FINEST = 0.01;
/** Krok na obrazovce nejvýš (px): pod tím ho oko nevidí. */
const MAX_PX = 2;

/** Krok zaokrouhlení polohy myši (mm) pro přiblížení `pxPerMm`; `base` = krok plochy (strop). */
export function cursorStep(base: number, pxPerMm: number, maxPx = MAX_PX): number {
  if (!(pxPerMm > 0)) return base;
  let best = FINEST;
  for (let e = -2; e <= 4; e++)
    for (const m of [1, 2, 5]) {
      const step = m * 10 ** e;
      if (step <= base + 1e-9 && step * pxPerMm <= maxPx + 1e-9 && step > best) best = step;
    }
  return Math.min(best, base);
}
