// Výchozí hloubka kastlíku podle lamely a nabídka, když se nevejde. Hodnoty výrobců: docs/STAV-zaluzie.md 20.
import { describe, expect, it } from 'vitest';
import { putOpenings } from '../../model/update.ts';
import { openingReveal } from '../../reveal/build.ts';
import { shadingSetup, type LayerOf } from '../../testing/shading-fixture.ts';
import { innerDepthOf } from '../../window/shading/depth.ts';
import { shadingWarnings } from '../../window/shading/describe.ts';
import type { ShadingKind, ShadingOptions } from '../../window/shading/types.ts';
import { windowSetShading } from './shading.ts';

const T = 'nálezy z praxe 1. 1. 2027 / žaluzie';
const wall = (insulation: number): readonly LayerOf[] => [
  ['Zdivo', 300, 'core'],
  ['Izolace', insulation, 'insulation'],
  ['Dřevo', 20, 'finish', 'wrap'],
];
const setup = (insulation = 200) => {
  const s = shadingSetup({ layers: wall(insulation), frame: 60 });
  const type = (shading: ShadingOptions) => s.f.run('window.setShading', { typeId: s.t, shading });
  return { ...s, type, depth: () => innerDepthOf(s.box()) };
};
const KINDS: readonly (readonly [ShadingKind, number])[] = [
  ['Z-90', 130],
  ['C-80', 130],
  ['Z-70', 120],
];

describe(`${T}: výchozí hloubka kastlíku podle lamely`, () => {
  it(`${T}: nová Z-90 a C-80 má 130, Z-70 120; u kusu i u typu, a výchozí (null) vrátí totéž`, () => {
    for (const [kind, depth] of KINDS) {
      const s = setup();
      s.shade({ kind });
      expect(s.depth(), kind).toBe(depth);
      s.shade({ boxDepth: 150 });
      expect(s.depth()).toBe(150);
      s.f.run('window.setShading', { openingIds: [s.id], shading: { boxDepth: null } });
      expect(s.depth(), kind).toBe(depth);
      const t = setup();
      t.type({ kind });
      expect(t.depth(), kind).toBe(depth);
    }
  });

  it(`${T}: změna lamely přenastaví výchozí hloubku, ručně zadaná zůstane`, () => {
    const s = setup();
    for (const [kind, depth] of [...KINDS, ...KINDS]) {
      s.shade({ kind });
      expect(s.depth(), kind).toBe(depth);
    }
    s.shade({ kind: 'Z-90', boxDepth: 140 });
    s.shade({ kind: 'Z-70' });
    expect(s.depth()).toBe(140);
  });

  it(`${T}: kus s jinou lamelou než typ má hloubku své lamely, roleta své schránky`, () => {
    const s = setup();
    s.type({ kind: 'Z-70' });
    s.shade({ kind: 'Z-90' });
    expect(s.depth()).toBe(130);
    s.shade({ kind: 'roller' });
    expect(s.depth()).toBe(s.box().stack);
    s.shade({ kind: 'Z-70' });
    expect(s.op().fill?.shading).toEqual({ kind: 'Z-70' });
    expect(s.depth()).toBe(120);
  });

  it(`${T}: změna lamely typu nezmění kastlík kusu, který má lamelu vlastní`, () => {
    const s = setup();
    s.type({ kind: 'Z-90' });
    s.shade({ kind: 'C-80' });
    s.type({ kind: 'Z-70' });
    expect(s.depth()).toBe(130);
  });

  it(`${T}: dříve založená Z-70 bez zapsané hloubky zůstane na 130, i když se změní něco jiného`, () => {
    const s = setup();
    const o = s.op();
    const old = putOpenings(s.f.model, [{ ...o, fill: { ...o.fill!, shading: { kind: 'Z-70' } } }]);
    const depthIn = (m: typeof old) => innerDepthOf(openingReveal(m, m.openings[s.id]!, s.wall())!.shading!);
    expect(depthIn(old)).toBe(130);
    const r = windowSetShading.run(old, { openingIds: [s.id], shading: { drawn: 50 } }, {} as never);
    expect(r.model.openings[s.id]?.fill?.shading).toEqual({ kind: 'Z-70', drawn: 50 });
    expect(depthIn(r.model)).toBe(130);
  });
});

describe(`${T}: kastlík se do izolace nevejde`, () => {
  it(`${T}: vata 120 a obklad 20 – Z-90 a C-80 chybí 10, nabídne 120 a řekne, že izolace zbude 0`, () => {
    for (const kind of ['Z-90', 'C-80'] as const) {
      const s = setup(120);
      expect(() => s.shade({ kind })).toThrow(
        new RegExp(
          `chybí 10 mm; vejde se hloubka 120 mm .*zbude jen 0 mm izolace.*${kind} udávají 130 mm.*Z-70 stačí 120`,
        ),
      );
      s.shade({ kind, boxDepth: 120 });
      expect(s.box()).toMatchObject({ rear: 0, cuts: true });
      const texts = shadingWarnings(s.f.model, s.op()).join('\n');
      expect(texts).toMatch(/zbývá jen 0 mm izolace/);
      expect(texts).toMatch(/120 mm je pro .* mělký, výrobci udávají 130 mm/);
    }
  });

  it(`${T}: vata 120 a obklad 20 – Z-70 se vejde sama a jen upozorní na izolaci`, () => {
    const s = setup(120);
    s.shade({ kind: 'Z-70' });
    expect(s.box().problems).toEqual([{ kind: 'rear', by: 30 }]);
  });

  it(`${T}: nabídka po 5 mm říká skutečný zbytek; kam se nevejde ani lamela, zbývá přiznaný kastlík`, () => {
    expect(() => setup(118).shade({ kind: 'Z-90' })).toThrow(/hloubka 115 mm .*zbude jen 3 mm/);
    expect(() => setup(80).shade({ kind: 'Z-90' })).toThrow(/chybí 50 mm\. Zvol přiznaný/);
  });
});
