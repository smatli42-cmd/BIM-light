// Obrys dílce v okně Editoru 2D (atyp A3b, STAV-nabytek-atyp A3b Rozhodl Code 1): kresba obrysu je blok
// účelu Obrys dílce (mm modelu, bod vložení = roh dílce, x po délce, y po šířce). Upravit obrys blok založí
// nebo překreslí z platného obrysu, Hotovo obrys odvodí stejnou kontrolou jako profil (ED5 Rozhodl Code 50)
// a uloží do dílce (cabinet.applyBoardOutline). Blok je jen pracovní kresba – data nese dílec.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { contourFromDrafts, type ContourResult } from '../profile/from-drafts.ts';
import { paperDrafts } from '../sheet/paper-drafts.ts';
import { pathBlockUses } from './part-path-block.ts';
import type { Board, Cabinet } from './types.ts';

/** Skříň a dílec, jehož obrys se kreslí v bloku `blockId`; null = blok není obrys dílce skříně v projektu
 * (blok může nést i tělo typu skříně – hlídá outlineBlockUses). */
export function outlineBlockOwner(m: Model, blockId: Id): { cabinet: Cabinet; board: Board } | null {
  if (m.blocks?.[blockId]?.purpose !== 'boardOutline') return null;
  for (const c of Object.values(m.cabinets ?? {})) {
    const b = c.boards.find((x) => x.outlineBlockId === blockId);
    if (b) return { cabinet: c, board: b };
  }
  return null;
}

/** Počet dílců (skříní i typů skříní), které blok obrysu sdílí (kopie skříně nese stejné id bloku). */
export function outlineBlockUses(m: Model, blockId: Id): number {
  const bodies = [
    ...Object.values(m.cabinets ?? {}),
    ...Object.values(m.cabinetTypes ?? {}).map((t) => t.body),
  ];
  return bodies.reduce((n, c) => n + c.boards.filter((b) => b.outlineBlockId === blockId).length, 0);
}

/** Pracovní kresby obrysu a dráhy, které nikdo nedrží: zbyly po smazaném dílci, obnovení stránky nebo uložení při
 * kreslení obrysu dílu šablony (PS7). Knihovna 2D je neukazuje, při načtení projektu se proto zahodí i s kresbou. */
export function dropUnusedOutlines(m: Model): Model {
  const lost = Object.values(m.blocks ?? {}).filter(
    (b) =>
      (b.purpose === 'boardOutline' && !outlineBlockUses(m, b.id)) ||
      (b.purpose === 'profilePath' && !pathBlockUses(m, b.id)),
  );
  if (!lost.length) return m;
  const ids = new Set(lost.map((b) => b.id));
  const blocks = Object.fromEntries(Object.entries(m.blocks).filter(([id]) => !ids.has(id)));
  const drafts = Object.fromEntries(
    Object.entries(m.drafts).filter(([, d]) => d.owner.kind !== 'block' || !ids.has(d.owner.blockId)),
  );
  return { ...m, blocks, drafts };
}

/** Živá kontrola obrysu z kresby bloku obrysu dílce; null = blok není obrys dílce. */
export function outlineBlockCheck(m: Model, blockId: Id): ContourResult | null {
  if (m.blocks?.[blockId]?.purpose !== 'boardOutline') return null;
  return contourFromDrafts(paperDrafts(m, 'block', blockId));
}
