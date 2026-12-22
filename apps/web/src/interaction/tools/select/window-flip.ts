// Šipky přehození vybraného okna / dveří v půdorysu (pokyn uživatele 2026-12-10, Revit „flip controls“):
// dvě oboustranné šipky – kolmo na stěnu před vnějším lícem přehodí stranu vně / uvnitř
// (opening.flipFill side), podél stěny za vnitřním lícem přehodí levé / pravé otevírání (opening.flipFill
// hand). Poloha se počítá z modelu (jádro fillPlace), v px obrazovky.
import { fillPlace, planPoint, type Id, type Vec2 } from '@bim-light/core';
import { flag } from '../../../flags.ts';
import type { Session } from '../../../session/session.ts';

export interface WindowFlipGrip {
  readonly openingId: Id;
  /** side = vně / uvnitř, hand = levé / pravé. */
  readonly what: 'side' | 'hand';
  readonly at: Vec2;
  /** Směr šipek v px. */
  readonly dir: Vec2;
}

/** Odstup šipky od líce a od osy okna (px). */
const GAP = 22;
const ASIDE = 30;

const unit = (a: Vec2, b: Vec2): Vec2 => {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
};

/** Šipky jediného vybraného okna / dveří (jen nástroj Výběr a podlaží pohledu). */
export function windowFlipGrips(s: Session): WindowFlipGrip[] {
  const id = s.selection.singleOpening;
  const o = id ? s.model.openings[id] : undefined;
  if (!o?.fill || s.tool.id !== 'select' || o.storeyId !== s.view.storeyId) return [];
  const p = fillPlace(s.model, o);
  if (!p) return [];
  const v = s.viewport;
  const mid = p.width / 2;
  const ext = v.toScreen(planPoint(p, mid, 0));
  const int = v.toScreen(planPoint(p, mid, p.thickness));
  const inward = unit(ext, int);
  const along = unit(ext, v.toScreen(planPoint(p, mid + 1000, 0)));
  return [
    {
      openingId: o.id,
      what: 'side',
      at: { x: ext.x - inward.x * GAP - along.x * ASIDE, y: ext.y - inward.y * GAP - along.y * ASIDE },
      dir: inward,
    },
    {
      openingId: o.id,
      what: 'hand',
      at: { x: int.x + inward.x * GAP, y: int.y + inward.y * GAP },
      dir: along,
    },
  ];
}

/** Mezerník: vybraná okna a dveře přehodí levé ↔ pravé (stejně jako při vkládání). */
export function mirrorWindows(s: Session): boolean {
  const ids = s.selection.openings.filter((id) => s.model.openings[id]?.fill);
  if (!ids.length || !flag('editor-typu-okna-2')) return false;
  s.run('opening.flipFill', { openingIds: ids, side: false, hand: true });
  return true;
}

/** Klik na šipku: jeden příkaz z registru (stejný výsledek jako přes AI). */
export function runWindowFlip(s: Session, g: WindowFlipGrip) {
  s.run('opening.flipFill', {
    openingIds: [g.openingId],
    ...(g.what === 'side' ? { side: true } : { hand: true }),
  });
}
