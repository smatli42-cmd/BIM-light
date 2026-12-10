// Ostění typu okna při úpravě (připomínka uživatele 2026-12-10): po přepnutí druhu s nulovými rozměry
// výchozí ozub, ať je změna vidět v půdorysu, 3D i náhledu značky.
import type { Reveal } from './types.ts';

/**
 * Výchozí rozměry po přepnutí druhu ostění, když jsou nulové (připomínka uživatele 2026-12-10, Rozhodl Code
 * 33, 35): polodrážka = ozub o šířce rámu 50 od líce až k rámu (hloubka 0 = celá), šikmé = rozšíření 100.
 */
export const REVEAL_DEFAULTS = {
  rebate: { width: 50, depth: 0 },
  splay: { width: 100, depth: 0 },
} as const;

/**
 * Ostění po úpravě: nový druh s nezadanými rozměry dostane výchozí ozub (REVEAL_DEFAULTS). Z rovného se
 * vrátí dřívější nenulové rozměry; mezi zalomeným a šikmým se rozměry nepřenášejí (znamenají něco jiného).
 */
export function revealPatched(old: Reveal, p: Partial<Reveal> | undefined): Reveal {
  const r = { ...old, ...p };
  if (!p?.kind || p.kind === old.kind || r.kind === 'straight') return r;
  const d = REVEAL_DEFAULTS[r.kind];
  const keep = old.kind === 'straight';
  return {
    ...r,
    width: p.width ?? ((keep && r.width) || d.width),
    depth: p.depth ?? ((keep && r.depth) || d.depth),
  };
}
