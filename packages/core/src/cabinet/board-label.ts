// Text popisky dílce skříně v řezu a pohledu (STAV-interier 3, navrh-vykres-interieru 4.4 – tabulka popisků):
// klik hrotem popisky do dílce předvyplní text z role a dekoru (materiálu) dílce; uživatel ho přepíše.
// Text se ukládá do popisky (v I1 není asociativní – Rozhodl Code 2).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame } from '../section/frame.ts';
import { boardMaterialId } from './materials.ts';
import { ROLE_NAMES } from './roles.ts';
import { sectionCabinets } from './section.ts';
import { onSheet } from './section-place.ts';
import { drawnSolids } from './drawn-solids.ts';
import type { BoardRole } from './types.ts';

/** Šablony podle tabulky 4.4 návrhu; {dekor} = název materiálu, {DEKOR} velkými. */
const TEMPLATES: Partial<Record<BoardRole, string>> = {
  shelfAdjustable: 'nast. police – {dekor}',
  shelfFixed: 'fixní police – {dekor}',
  back: 'ZÁDA {DEKOR}',
  drawerFront: 'ZÁSUVKA',
};

/** Text popisky dílce: šablona role, jinak „název role – dekor“. */
export function boardLabelText(role: BoardRole, decor: string): string {
  const t = TEMPLATES[role] ?? `${ROLE_NAMES[role]} – {dekor}`;
  return t.replace('{dekor}', decor.toLowerCase()).replace('{DEKOR}', decor.toUpperCase());
}

/** Dílec skříně pod bodem výkresu řezu (nejbližší k pozorovateli) a text jeho popisky; null = žádný. */
export function boardLabelAt(
  model: Model,
  sectionId: Id,
  p: Vec2,
): { cabinetId: Id; boardId: Id; text: string } | null {
  const s = model.sections[sectionId];
  if (!s) return null;
  const f = effectiveFrame(model.sectionPresets, s);
  let best: { cabinetId: Id; boardId: Id; text: string; near: number } | null = null;
  for (const { c } of sectionCabinets(model, s))
    for (const x of drawnSolids(model, c, f)) {
      const b = c.boards.find((k) => k.id === x.boardId);
      const r = onSheet(f, x);
      if (!b || p.x < r.u0 || p.x > r.u1 || p.y < r.z0 || p.y > r.z1 || r.far < -0.5) continue;
      if (best && best.near <= r.near) continue;
      const mat = x.materialId ?? boardMaterialId(c, b); // vlys a výplň čela mají vlastní
      const decor = (mat && model.materials[mat]?.name) || 'dřevodekor';
      best = { cabinetId: c.id, boardId: b.id, text: boardLabelText(b.role, decor), near: r.near };
    }
  return best && { cabinetId: best.cabinetId, boardId: best.boardId, text: best.text };
}
