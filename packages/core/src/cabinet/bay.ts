// Místo pro spotřebič v lince (navrh-linka-spotrebice 3): myčka stojí mezi skříňkami, ne ve skříňce. Skříň s
// `corpus.bay` zůstává členem linky (deska, posuny a míry fungují), nemá ale boky, dno, strop ani záda – jen čelo
// od soklu po pracovní desku a soklovou lištu přes celou šířku v rovině sousedů.
import { plinth, withPlinthFace, type Ctx, type Thick } from './corpus.ts';
import { fronts } from './fronts.ts';
import { roleThickness } from './roles.ts';
import type { Gen } from './spaces.ts';
import type { Cabinet, CorpusParams, SpaceNode } from './types.ts';

/** Výchozí vůle mezi spotřebičem a pracovní deskou (mm, výrobci chtějí 2 až 10). */
export const BAY_CLEARANCE = 5;

/** Líc korpusů sousedů od líce čel: tělo spotřebiče začíná za čelem (i když tu čelo zrovna není). */
export const bayFace = (c: Cabinet): number => roleThickness(c.roles, 'door');

/** Čelo a sokl místa. */
export function bayBoards(p: CorpusParams, t: Thick, spaces: SpaceNode): Gen[] {
  const base: Ctx = { p, t, y0: t('door'), D: p.depth };
  const front =
    spaces.kind === 'panel'
      ? fronts(base, [], spaces, { x0: 0, x1: p.width, z0: p.plinth, z1: p.height })
      : [];
  const rail = plinth(withPlinthFace(base, front)).map((b) => ({ ...b, x: 0, length: p.width }));
  return [...rail, ...front];
}

/** Místo pro spotřebič nemá vnitřek: dělení, police ani zásuvky do něj nejdou. */
export function bayProblem(spaces: SpaceNode): string | null {
  const ok =
    spaces.kind === 'panel' &&
    !spaces.shelves &&
    !spaces.pullOuts &&
    !spaces.rails?.length &&
    ['none', 'filler', 'integrated'].includes(spaces.front);
  return ok
    ? null
    : 'Místo pro myčku nemá vnitřek ani otvíravá čela – běžnou skříňku z něj udělá Vrátit skříňku (appliance.restoreCabinet)';
}
