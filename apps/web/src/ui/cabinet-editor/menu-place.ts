// Poloha nabídky u čísla kóty v editoru skříně (připomínka uživatele k náhledu A1 2026-12-15 / 6: nabídka
// „Vyberte dílec“ useknutá u pravého okraje okna): nabídka se vejde do okna editoru i na obrazovku.

/**
 * Levý horní roh nabídky u čísla kóty (souřadnice rodiče) tak, aby celá ležela v okně editoru a na obrazovce:
 * u pravého okraje se posune doleva, u spodního se otevře nad číslem.
 */
export function insideWindow(el: HTMLElement | null, l: { x: number; y: number }) {
  const want = { x: l.x - 20, y: l.y + 12 };
  const par = el?.offsetParent;
  if (!el || !par) return want;
  const pr = par.getBoundingClientRect();
  const wr = (el.closest('[data-testid="window"]') ?? document.body).getBoundingClientRect();
  const [right, bottom] = [
    Math.min(wr.right, globalThis.innerWidth ?? Infinity),
    Math.min(wr.bottom, globalThis.innerHeight ?? Infinity),
  ];
  const [w, h] = [el.offsetWidth, el.offsetHeight];
  const x = Math.max(wr.left + 4, Math.min(pr.left + want.x, right - w - 4));
  const below = pr.top + want.y;
  const y = below + h > bottom - 4 ? Math.max(wr.top + 4, pr.top + l.y - 12 - h) : below;
  return { x: x - pr.left, y: y - pr.top };
}
