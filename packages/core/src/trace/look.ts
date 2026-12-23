// Vzhled odkazu trasování (připomínka uživatele 2026-12-01; Archicad „odkaz v barvě“, Revit Underlay polotón):
// celá kresba jiného podlaží jednou šedou. Čáry a texty barvou čáry odkazu, výplně řezu i šrafy jako plná
// světlejší šedá bez vzoru (STAV-rozhrani, Rozhodl Code); kóty a popisy kót se nekreslí. Barvy nejsou
// v generátorech (základ 11): dodá je volající z nastavení obrazovky podle intenzity.
import type { Drawing, Primitive } from '../drawing/primitives.ts';

/** Barvy odkazu: čáry a texty, výplně (null = výplně a šrafy vynechat). */
export interface TraceLook {
  readonly line: string;
  readonly fill: string | null;
}

function grey(p: Primitive, look: TraceLook): Primitive | null {
  if (p.kind === 'line') return { ...p, stroke: { ...p.stroke, color: look.line } };
  if (p.kind === 'text') return { ...p, color: look.line };
  if (!look.fill || p.kind === 'image') return null;
  if (p.kind === 'fill') return { ...p, color: look.fill, transparency: 0 };
  return { kind: 'fill', polygon: p.polygon, color: look.fill, transparency: 0, source: p.source };
}

/** Kresba podlaží jako odkaz: jednotně šedá, bez kót (pořadí primitiv zůstává). */
export function traceDrawing(d: Drawing, look: TraceLook): Drawing {
  const out: Primitive[] = [];
  for (const p of d.primitives) {
    if (p.source.dimensionId) continue;
    const g = grey(p, look);
    if (g) out.push(g);
  }
  return { scale: d.scale, primitives: out };
}
