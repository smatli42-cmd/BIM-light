/**
 * Písmo výkresu (kóty, popisky, texty z jádra): ISOCPEUR podle přání uživatele (2026-11-30).
 * ISOCPEUR je písmo Autodesku a v (veřejném) repu se nešíří; použije se, když je nainstalované
 * v počítači. Jinak přiložený volný osifont (ISO 3098, `assets/fonts`), Arial Narrow, bezpatkové.
 *
 * Výška textu z jádra je výška velkých písmen a číslic (ISO 3098, ČSN 01 3420), ne velikost „čtverce“
 * písma: velikost písma = výška / poměr výšky číslic, text se vystředí na střed číslic. Číslo kóty
 * tak leží přesně o mezeru stylu nad kótovací čarou.
 */
export const DRAWING_FONT_FAMILY = "ISOCPEUR, osifont, 'Arial Narrow', Arial, sans-serif";

/** Poměr výšky číslic k velikosti písma, když ho nejde změřit (typicky 0,70–0,72). */
export const FALLBACK_CAP_RATIO = 0.72;

/** Řetězec pro `ctx.font`; `px` = velikost písma (čtverec) v pixelech obrazovky. */
export function drawingFont(px: number, bold = false): string {
  return `${bold ? 'bold ' : ''}${px.toFixed(1)}px ${DRAWING_FONT_FAMILY}`;
}

type Measure = { measureText(t: string): { actualBoundingBoxAscent?: number | undefined } };
const cache = new Map<string, number>();

/** Poměr výšky číslic k velikosti písma (změřený na „0“, uložený do načtení dalšího písma). */
export function capRatio(ctx: Measure & { font: string }, bold = false): number {
  const key = bold ? 'b' : 'n';
  const hit = cache.get(key);
  if (hit) return hit;
  ctx.font = drawingFont(100, bold);
  const a = ctx.measureText('0').actualBoundingBoxAscent;
  const r = a && a > 20 && a < 100 ? a / 100 : FALLBACK_CAP_RATIO;
  cache.set(key, r);
  return r;
}

/** Velikost písma v px a posun účaří pod střed textu pro výšku číslic `capPx`. */
export function fitCapHeight(capPx: number, ratio: number): { fontPx: number; baseline: number } {
  return { fontPx: capPx / ratio, baseline: capPx / 2 };
}

/** Po načtení písma (osifont se stahuje až po startu) zahodí změřené poměry a zavolá překreslení. */
export function onDrawingFontLoaded(redraw: () => void): () => void {
  const fonts = typeof document === 'undefined' ? undefined : document.fonts;
  if (!fonts) return () => undefined;
  const done = () => {
    cache.clear();
    redraw();
  };
  fonts.addEventListener('loadingdone', done);
  void fonts.load(drawingFont(12)).then(done, () => undefined);
  return () => fonts.removeEventListener('loadingdone', done);
}
