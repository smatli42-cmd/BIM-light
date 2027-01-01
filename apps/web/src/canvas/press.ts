// Stisk na plátně s kresbou: rozepsané pole se opustí (a zapíše) hned a prohlížeč pak kurzor sám nepřesouvá. Jinak by
// ho vzal i poli, které tenhle stisk teprve otevřel (číslo kóty, text), a první napsané znaky by se ztratily.

export function pressCanvas(canvas: HTMLCanvasElement, e: MouseEvent): void {
  e.preventDefault();
  if (canvas.tabIndex >= 0) return canvas.focus({ preventScroll: true });
  const field = document.activeElement;
  if (field instanceof HTMLElement && field !== document.body) field.blur();
}
