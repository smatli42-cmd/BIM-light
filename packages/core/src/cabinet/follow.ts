// Zamčený dílec a rozměry korpusu (připomínka uživatele 2026-12-11 / 7): ruční úprava dílce ho zamkne
// (změny přihrádek ho nepřepíšou), ale změna rozměrů korpusu (šířka, výška, hloubka, sokl) ho posune
// a natáhne o tolik, o kolik se změnil vygenerovaný dílec – ruční odchylka zůstane (sokl s ruční výškou
// se se širší skříní prodlouží). Jen při změně korpusu, ne při změně přihrádek. Změna tloušťky desek
// korpusu se počítá taky: stará předloha ze starých rolí, nová z nových (police drží vazbu k boku).
import { MIN_BOARD } from './board-edit.ts';
import { refitOutline } from './table-outline.ts';
import type { Board, CorpusParams, SpaceNode } from './types.ts';

const KEYS = ['x', 'y', 'z', 'length', 'width'] as const;
const DIMS = ['width', 'height', 'depth', 'plinth', 'plinthStyle'] as const;

type Gen = Omit<Board, 'id'>;
type Generate = (p: CorpusParams, s: SpaceNode) => readonly Gen[];

/** Generátor dílců před změnou a po ní (liší se, když se změnila tloušťka desek). */
export interface FollowGen {
  readonly from: Generate;
  readonly to: Generate;
  readonly rolesChanged: boolean;
}

/** Zamčené dílce posunuté o změnu svých vygenerovaných předloh mezi starým a novým korpusem. */
export function followCorpus(
  boards: readonly Board[],
  from: CorpusParams | undefined,
  to: CorpusParams,
  spaces: SpaceNode,
  gen: FollowGen,
): readonly Board[] {
  const same = DIMS.every((k) => from?.[k] === to[k]) && !gen.rolesChanged;
  if (!from || same || !boards.some((b) => b.locked && !b.hold && b.gen)) return boards;
  const byGen = (p: CorpusParams, g: Generate) => new Map(g(p, spaces).map((x) => [x.gen as string, x]));
  const a = byGen(from, gen.from);
  const b = byGen(to, gen.to);
  return boards.map((x) => {
    const g0 = x.locked && !x.hold && x.gen ? a.get(x.gen) : undefined;
    const g1 = x.gen ? b.get(x.gen) : undefined;
    if (!g0 || !g1 || g0.orientation !== g1.orientation) return x;
    const moved = { ...x };
    for (const k of KEYS) moved[k] = x[k] + (g1[k] - g0[k]);
    // Ručně zkrácený dílec se zmenšením skříně nikdy neobrátí do záporu.
    moved.length = Math.max(MIN_BOARD, moved.length);
    moved.width = Math.max(MIN_BOARD, moved.width);
    // Vlastní obrys (zaoblené rohy) se natáhne s dílcem, poloměry zůstanou.
    const outline = refitOutline(x, moved.length, moved.width);
    return outline ? { ...moved, outline } : moved;
  });
}
