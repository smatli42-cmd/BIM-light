// Dotaz pro AI: dočasné kóty prvku (trám, schodiště, vpusť, elektro, střešní okno, vikýř, zábradlí, střecha, 2D kresba, značka) – totéž, co uživatel vidí po výběru (standard 2.6).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { dimElement, elementGaps, elementMoveEffects } from '../element-dims/index.ts';
import type { Vec2 } from '../geometry/index.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });

export const elementTempDimensions = defineQuery<{ elementId: string }, unknown>({
  name: 'element.tempDimensions',
  label: 'Dočasné kóty prvku',
  description:
    'Odstupy trámu, sloupku, schodiště, vpusti, elektro prvku, střešního okna, vikýře, volného zábradlí, střechy, 2D kresby ' +
    '(i textu), značky nebo zařizovacího předmětu uchyceného na stěnu (left / right od jeho osy) ' +
    'v půdorysu: dims = side (left, right, front, back), value (mm), ' +
    'from, to a other = k čemu se měří (kind wall / opening / beam / stair / slab / roof / draft…; id). Trám a sloupek od osy k ose ' +
    'rovnoběžného trámu nebo k líci stěny, schodiště od obrysu, vpusť, elektro a zábradlí od osy (prvek na stěně ' +
    'jen po stěně), střešní okno a vikýř v rovině střechy (front k okapu a back ke hřebeni ve skutečné délce po ' +
    'sklonu). Vikýř jde zadat i svým dílem; zábradlí na schodišti a hraně desky kóty nemá. ' +
    'Text, popiska a výkresová značka se měří od vložného bodu, čára kolmo. Strana, kde není soused nebo se prvek dotýká, ' +
    'chybí. effects = co se posunem změní kromě polohy (zrušená vazba, zámek krovu, navázané trámy). ' +
    'Změna: příkaz element.setDistance; nábytek má furniture.tempDimensions.',
  group: 'Úpravy',
  params: S.object({ elementId: S.id }, ['elementId']),
  run(m, p) {
    if (!dimElement(m, p.elementId)) fail('not-found', `Prvek ${p.elementId} dočasné kóty odstupu nemá`);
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
