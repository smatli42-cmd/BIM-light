// Zamčený dílec a rozměry korpusu (připomínka uživatele 2026-12-11 / 7): ruční úprava dílce ho zamkne
// (změny přihrádek ho nepřepíšou), ale změna rozměrů korpusu (šířka, výška, hloubka, sokl) ho posune
// a natáhne o tolik, o kolik se změnil vygenerovaný dílec – ruční odchylka zůstane (sokl s ruční výškou
// se se širší skříní prodlouží). Jen při změně korpusu, ne při změně přihrádek.
import type { SpaceNode } from './spaces.ts';
import type { Board, CorpusParams } from './types.ts';

const KEYS = ['x', 'y', 'z', 'length', 'width'] as const;
const DIMS = ['width', 'height', 'depth', 'plinth', 'plinthStyle'] as const;

type Gen = Omit<Board, 'id'>;
type Generate = (p: CorpusParams, s: SpaceNode) => readonly Gen[];

/** Zamčené dílce posunuté o změnu svých vygenerovaných předloh mezi starým a novým korpusem. */
export function followCorpus(
  boards: readonly Board[],
  from: CorpusParams | undefined,
  to: CorpusParams,
  spaces: SpaceNode,
  generate: Generate,
): readonly Board[] {
  if (!from || DIMS.every((k) => from[k] === to[k]) || !boards.some((b) => b.locked && !b.hold && b.gen))
    return boards;
  const byGen = (p: CorpusParams) => new Map(generate(p, spaces).map((g) => [g.gen as string, g]));
  const a = byGen(from);
  const b = byGen(to);
  return boards.map((x) => {
    const g0 = x.locked && !x.hold && x.gen ? a.get(x.gen) : undefined;
    const g1 = x.gen ? b.get(x.gen) : undefined;
    if (!g0 || !g1 || g0.orientation !== g1.orientation) return x;
    const moved = { ...x };
    for (const k of KEYS) moved[k] = x[k] + (g1[k] - g0[k]);
    return moved;
  });
}
