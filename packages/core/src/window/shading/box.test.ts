// Výpočet kastlíku stínění podle příkladů v docs/navrh-venkovni-zaluzie.md (schváleno 31. 12. 2026).
import { describe, expect, it } from 'vitest';
import { shadingSetup, WALLS } from '../../testing/shading-fixture.ts';
import { BLINDS } from './library.ts';

const T = 'návrh venkovních žaluzií';
const span = ([a, b]: readonly [number, number]) => b - a;

describe(`${T}: výpočet kastlíku`, () => {
  it(`${T} / příklad 1: za obkladem – svazek 215, kastlík 250 od 30 pod nadpražím, 130 kastlík a 70 izolace`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90' });
    const b = s.box();
    expect(b).toMatchObject({ mount: 'cladding', clear: 1470, stack: 215, height: 250, rear: 70 });
    expect([b.bottom, b.top]).toEqual([1470, 1720]);
    expect(b.depth).toEqual([20, 150]);
    expect(b.problems).toEqual([]);
  });

  it(`${T} / příklad 1: rám hlouběji na kastlíku nic nemění, předsazený se vejde nejvýš 70 před nosnou stěnu`, () => {
    const deep = shadingSetup({ frame: 60 });
    deep.shade({ kind: 'Z-90' });
    expect(deep.box()).toMatchObject({ stack: 215, height: 250, rear: 70, problems: [] });
    const front = (frame: number) => {
      const s = shadingSetup({ frame });
      s.shade({ kind: 'Z-90' });
      return s.box().problems;
    };
    expect(front(-70)).toEqual([]);
    expect(front(-80)).toEqual([{ kind: 'frame', by: 10 }]);
  });

  it(`${T} / příklad 1: rám v líci fasády – míry zůstanou konečné a program řekne, že rám zasahuje do lamel`, () => {
    const s = shadingSetup();
    s.f.run('windowType.update', { typeId: s.t, placement: { ref: 'exterior', offset: 0 } });
    s.shade({ kind: 'Z-90' });
    const b = s.box();
    expect([span(b.blind), span(b.length), b.clear].every(Number.isFinite)).toBe(true);
    expect(span(b.blind)).toBeLessThanOrEqual(1500);
    expect(b.problems.map((p) => p.kind)).toContain('frame');
  });

  it(`${T} / příklad 2: žaluzie 1 400 a kastlík 1 430, bez obkladu v ostění 1 440 a 1 470`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90' });
    expect([span(s.box().blind), span(s.box().length)]).toEqual([1400, 1430]);
    const [a, b, c] = WALLS.cladding;
    const plain = shadingSetup({ layers: [a, b, c, ['Dřevo', 20, 'finish', 'stop']] });
    plain.shade({ kind: 'Z-90' });
    expect([span(plain.box().blind), span(plain.box().length)]).toEqual([1440, 1470]);
  });

  it(`${T} / příklad 3: podomítkový – deska 15, kastlík 130, izolace 55; žaluzie 1 430, kastlík 1 460`, () => {
    const s = shadingSetup({ layers: WALLS.plaster });
    s.shade({ kind: 'Z-90' });
    const b = s.box();
    expect(b).toMatchObject({ mount: 'plaster', front: 15, rear: 55, stack: 215, height: 250 });
    expect(b.depth).toEqual([5, 150]);
    expect([span(b.blind), span(b.length)]).toEqual([1430, 1460]);
  });

  it(`${T} / příklad 4: portál 2 400 – Z-90 310, C-80 330, Z-70 350`, () => {
    const s = shadingSetup({ height: 2400 });
    const of = (kind: 'Z-90' | 'C-80' | 'Z-70') => {
      s.shade({ kind });
      return [s.box().stack, s.box().height];
    };
    expect(of('Z-90')).toEqual([275, 310]);
    expect(of('C-80')[1]).toBe(330);
    expect(of('Z-70')[1]).toBe(350);
  });

  it(`${T} / příklad 5: okno zvýšené na 1 600 přepočítá svazek na 225 a kastlík na 260`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90' });
    s.f.run('windowType.update', { typeId: s.t, height: 1600 });
    expect(s.box()).toMatchObject({ stack: 225, height: 260 });
  });

  it(`${T} / příklad 8: zděná stěna bez zateplení – přiznaný kastlík 230, světlá výška klesne na 1 255`, () => {
    const s = shadingSetup({ layers: WALLS.bare, frame: 135 });
    s.shade({ kind: 'Z-90' });
    const b = s.box();
    expect(b).toMatchObject({ mount: 'exposed', cuts: false, stack: 205, height: 230, board: 0 });
    expect([b.before, b.clear]).toEqual([1485, 1255]);
    expect(span(b.blind)).toBe(1470);
    expect(b.problems).toEqual([]);
  });

  it(`${T} / upozornění: ručně zadaný kastlík 220 – svazek vyčnívá o 10`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90', boxHeight: 220 });
    expect(s.box().problems).toEqual([{ kind: 'stack', by: 10 }]);
  });

  it(`${T} / upozornění: zateplení 160 pod omítkou nechá jen 15 mm, 140 se nevejde o 5`, () => {
    const wall = (insulation: number) =>
      shadingSetup({
        layers: [WALLS.plaster[0], ['Izolace', insulation, 'insulation'], WALLS.plaster[2]],
      });
    const thin = wall(160);
    thin.shade({ kind: 'Z-90' });
    expect(thin.box()).toMatchObject({ rear: 15, problems: [{ kind: 'rear', by: 15 }] });
    const none = wall(140);
    expect(() => none.shade({ kind: 'Z-90' })).toThrow(/chybí 5 mm.*přiznaný/s);
  });

  it(`${T} / tabulka svazků: hodnoty z návrhu, každá lamela od 500 do 4 000`, () => {
    const at = (k: keyof typeof BLINDS) =>
      [1500, 1700, 2000, 2700, 3000].map((h) => BLINDS[k].stacks.find((r) => r[0] === h)?.[1]);
    expect(at('Z-90')).toEqual([205, 215, 235, 275, 290]);
    expect(at('C-80')).toEqual([215, 230, 250, 295, 315]);
    expect(at('Z-70')).toEqual([225, 240, 260, 310, 330]);
    for (const b of Object.values(BLINDS)) expect(b.stacks.at(-1)?.[0]).toBe(4000);
  });
});
