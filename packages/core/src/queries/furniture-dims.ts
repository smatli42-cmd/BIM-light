// Dotaz pro AI: dočasné kóty kusu nábytku – totéž, co uživatel vidí po výběru (standard ručního kreslení 2.6).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { furnitureGaps } from '../furniture-dims/obstacles.ts';
import { dimPiece, pieceLock } from '../furniture-dims/piece.ts';
import type { Vec2 } from '../geometry/index.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });

export const furnitureTempDimensions = defineQuery<{ elementId: string }, unknown>({
  name: 'furniture.tempDimensions',
  label: 'Dočasné kóty nábytku',
  description:
    'Odstupy kusu nábytku (skříň, stůl, předmět, pracovní deska) nebo celé nábytkové sestavy na čtyři strany ' +
    'v jeho osách: dims = side (left, right, front, back při pohledu na čelo), value (mm), from, to a other = ' +
    'k čemu se měří (kind wall / furniture / host = hrana desky, na které kus leží; id). Strana, kde se kus ' +
    'dotýká, chybí. locked = proč kus nejde posunout sám. Změna: příkaz furniture.setDistance.',
  group: 'Nábytek',
  params: S.object({ elementId: S.id }, ['elementId']),
  run(m, p) {
    const piece = dimPiece(m, p.elementId) ?? fail('not-found', `Nábytek ${p.elementId} neexistuje`);
    const locked = pieceLock(m, p.elementId);
    const dims = furnitureGaps(m, piece).map((g) => ({
      side: g.side,
      value: r1(g.value),
      from: pt(g.from),
      to: pt(g.to),
      other: g.other,
    }));
    return { dims, ...(locked && { locked }) };
  },
});
