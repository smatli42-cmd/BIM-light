/**
 * Písmo výkresu (kóty, popisky, texty z jádra): ISOCPEUR podle přání uživatele (2026-11-30).
 * ISOCPEUR je písmo Autodesku a v (veřejném) repu se nešíří; použije se, když je nainstalované
 * v počítači. Jinak náhrada: osifont (volné písmo podle ISO 3098), Arial Narrow, bezpatkové.
 */
export const DRAWING_FONT_FAMILY = "ISOCPEUR, osifont, 'Arial Narrow', Arial, sans-serif";

/** Řetězec pro `ctx.font` v pixelech obrazovky. */
export function drawingFont(px: number, bold = false): string {
  return `${bold ? 'bold ' : ''}${px.toFixed(1)}px ${DRAWING_FONT_FAMILY}`;
}
