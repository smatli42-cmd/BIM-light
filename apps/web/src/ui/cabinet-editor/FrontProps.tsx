// Hlášky nezávislých čel v panelu editoru skříně (atyp A2; navrh-atyp-nabytek-2 3.8).
import { frontProblems, type Cabinet, type GridPath } from '@bim-light/core';

/** Hlášky nesouladu čel s vnitřkem (nezakazuje se). */
export function FrontProblems({ c, path }: { c: Cabinet; path?: GridPath }) {
  const label = path && `Čelo ${path.map((i) => i + 1).join('.') || '1'}`;
  const list = frontProblems(c).filter(
    (x) => !label || x.startsWith(`${label}:`) || x.startsWith(`${label} (`),
  );
  if (!list.length) return null;
  return (
    <ul class="hint warn" data-testid="front-problems">
      {list.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}
