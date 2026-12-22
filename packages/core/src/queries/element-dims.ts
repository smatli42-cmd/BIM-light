// Dotaz pro AI: dočasné kóty trámu, sloupku a schodiště – totéž, co uživatel vidí po výběru (standard 2.6).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { dimElementKind, elementGaps, elementMoveEffects } from '../element-dims/index.ts';
import type { Vec2 } from '../geometry/index.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });

export const elementTempDimensions = defineQuery<{ elementId: string }, unknown>({
  name: 'element.tempDimensions',
  label: 'Dočasné kóty trámu a schodiště',
  description:
    'Odstupy trámu, sloupku nebo schodiště v půdorysu: dims = side (left, right, front, back), value (mm), ' +
    'from, to a other = k čemu se měří (kind wall / beam / stair / furniture; id). Trám a sloupek od osy k ose ' +
    'rovnoběžného trámu nebo k líci stěny, schodiště od obrysu. Strana, kde není soused nebo se prvek dotýká, ' +
    'chybí. effects = co se posunem změní kromě polohy (zrušená vazba, zámek krovu, navázané trámy). ' +
    'Změna: příkaz element.setDistance; nábytek má furniture.tempDimensions.',
  group: 'Úpravy',
  params: S.object({ elementId: S.id }, ['elementId']),
  run(m, p) {
    if (!dimElementKind(m, p.elementId)) fail('not-found', `Trám ani schodiště ${p.elementId} neexistuje`);
    const dims = elementGaps(m, p.elementId).map((g) => ({
      side: g.side,
      value: r1(g.value),
      from: pt(g.from),
      to: pt(g.to),
      other: g.other,
    }));
    return { dims, effects: elementMoveEffects(m, p.elementId) };
  },
});
