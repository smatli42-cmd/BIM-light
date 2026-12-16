// Oříznout (TR) a Prodloužit (EX) 2D kresbu (návrh Editor 2D -2, skupina B; AutoCAD TRIM / EXTEND v rychlém
// režimu): klik na část čáry, která zmizí (Oříznout), nebo u konce, který se prodlouží (Prodloužit); klikání
// pokračuje, Esc končí. Hranice = všechna kresba plochy, s výběrem předem jen vybrané (AutoCAD „vybrat
// hrany“). Shift při najetí a kliku přepne Oříznout ↔ Prodloužit (AutoCAD). Logika v jádře (element.trim / extend).
import type { EditCmd, EditInput, EditOp, OpView } from './op-types.ts';

const pick = (hint: string) => ({ kind: 'pick' as const, hint });

function trimOrExtend(v: OpView, next: EditInput, extend: boolean): EditCmd | null {
  if (!next.id) return null;
  const edges = v.sel.filter((id) => id !== next.id);
  const params = {
    elementId: next.id,
    point: { x: next.point.x, y: next.point.y },
    ...(edges.length && { boundaryIds: edges }),
  };
  return { name: extend ? 'element.extend' : 'element.trim', params };
}

export const TRIM: EditOp = {
  steps: () => [
    pick('Oříznout: klikni na část čáry, která má zmizet (Shift = prodloužit, výběr předem = hrany)'),
  ],
  command: (v, next) => trimOrExtend(v, next, !!v.shift),
};

export const EXTEND: EditOp = {
  steps: () => [pick('Prodloužit: klikni u konce čáry, který se má prodloužit (Shift = oříznout)')],
  command: (v, next) => trimOrExtend(v, next, !v.shift),
};
