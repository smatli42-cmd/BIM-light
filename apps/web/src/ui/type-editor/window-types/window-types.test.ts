import {
  buildSample,
  findSample,
  panel,
  sequentialIds,
  split,
  type Sample,
  type WindowType,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { fitting, visibleKinds } from '../KindTabs.tsx';
import { bestMatch, found, pieces } from '../shell/keys.ts';
import { numOfDim } from './fields.ts';
import { HELP } from './help.ts';
import { NUM_IDS, numDef } from './fields.ts';
import { codePatch, shapePatch } from './sec-size.tsx';
import { gridText, liningSum, placeSum } from './summary.ts';

const M = 'maketa-editor-typu';
const model = buildSample(findSample('editor-typu-okna') as Sample, sequentialIds());
const byMark = (mark: string) => Object.values(model.windowTypes).find((t) => t.mark === mark) as WindowType;

describe(`${M}: okno Okna a dveře`, () => {
  it(`${M} / 5.2: kóta patří nejpřesnějšímu poli, sklon ukázkové střechy se nepřepisuje`, () => {
    expect(
      ['w', 'overlap', 'overlaptop', 'revin revinw', 'seat mount', 'slope', 'layers'].map(numOfDim),
    ).toEqual([...['width', 'overlap', 'overlapTop', 'revInW', 'seat'], ...[null, null]]);
    expect(bestMatch('revin revinw', ['revex', 'revin', 'revin revinw'])).toBe(2);
    expect(bestMatch('nic', ['w'])).toBe(-1);
  });

  it(`${M} / 5.1: každé číselné pole má větu pod náhled`, () => {
    const has = (k: string) =>
      k in HELP || (k.split(' ').at(-1) ?? '') in HELP || (k.split(' ')[0] ?? '') in HELP;
    expect(NUM_IDS.filter((id) => !has(numDef(id).k))).toEqual([]);
  });

  it(`${M} / 5.3: souhrny sekcí`, () => {
    expect(gridText(byMark('O2').grid)).toBe('2 díly se sloupkem: otvíravé L + otvíravě-sklopné P');
    expect(gridText(byMark('O4').grid)).toMatch(/^nadsvětlík sklopné · 3 díly se sloupkem: otvíravé L \+ /);
    const half = split('rows', [panel('fixed'), panel('turn')]);
    expect(gridText(half)).toBe('2 díly nad sebou: pevné · otvíravé L');
    expect(gridText({ ...half, sizes: [1200, null] })).toMatch(/^2 díly nad sebou/);
    expect(placeSum(byMark('O2'))).toBe('líc jádra · zateplení přes rám 30 · ostění rovné / rovné');
    expect(placeSum({ ...byMark('O2'), insulationOverlapTop: 0 })).toContain('přes rám 30 / nahoře 0');
    expect(placeSum(byMark('D1'))).toBe('líc jádra · ostění rovné / rovné');
    expect(liningSum(model, byMark('O9'))).toBe('nahoře vodorovně · dole svisle · sádrokarton 12,5');
  });

  it(`${M} / 1: rozměrový kód vyplní otvor (rám + spára), vlastní kód jen text`, () => {
    expect(codePatch(byMark('O9'), '94/140')).toEqual({ width: 990, height: 1450, roof: { code: '94/140' } });
    expect(codePatch(byMark('O9'), 'atyp')).toEqual({ roof: { code: 'atyp' } });
  });

  it(`${M} / 5.4: tvar si nechá vzepětí, když ho používá`, () => {
    const slope = byMark('O8');
    expect(shapePatch(slope, 'segment')).toEqual({ shape: { kind: 'segment', rise: 500 } });
    expect(shapePatch(slope, 'rect')).toEqual({ shape: { kind: 'rect' } });
  });

  it(`${M} / 5: hledání bez háčků, počty kusů česky`, () => {
    expect(found('O3 Okno dvoukřídlé se štulpem', 'stulp dvoukridle')).toBe(true);
    expect(found('O3 Okno dvoukřídlé se štulpem', 'dveře')).toBe(false);
    expect([1, 3, 6].map(pieces)).toEqual(['1 kus', '3 kusy', '6 kusů']);
  });

  it(`${M} / 1: druhy typů, které se nevejdou, jdou pod Další; otevřený zůstává vidět`, () => {
    expect(fitting([50, 50, 50], 150, 40)).toBe(3);
    expect(fitting([50, 50, 50], 149, 40)).toBe(2);
    // Otevřený druh z nabídky je širší než ten, který nahradí: ustoupí ještě jeden, Další zůstane vidět.
    expect(fitting([50, 50, 50, 90], 200, 40)).toBe(3);
    expect(fitting([50, 50, 50, 90], 200, 40, 3)).toBe(2);
    const shown = visibleKinds(3, 'materials');
    expect(shown).toHaveLength(3);
    expect(shown.at(-1)).toBe('materials');
  });
});
