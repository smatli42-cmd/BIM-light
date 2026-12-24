import { buildSample, findSample, sequentialIds, type Sample, type WallLayer } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { tokens } from '../shell/keys.ts';
import { compositionOf, typesOf, type LayerKind, type TypeRef } from './ctx.ts';
import { dimFieldOf, numDefs } from './fields.ts';
import { followLayer } from './pick.ts';
import { layerGroups } from './groups.ts';
import { helpOf } from './help.ts';
import { dropTarget, newLayer } from './order.ts';
import { heatSum, layersSum, shortMaterial, thermal } from './summary.ts';
import { layerPictures } from './views.ts';

const M = 'maketa-editor-typu-ostatni';
const m = buildSample(findSample('editor-typu-skladby') as Sample, sequentialIds());
const KINDS: readonly LayerKind[] = ['wallType', 'slabType', 'roofType'];
const refs = KINDS.flatMap((kind) =>
  Object.values(typesOf(m, kind)).map((t) => ({ mark: t.mark, r: { kind, id: t.id, band: 0 } as TypeRef })),
);
const ref = (mark: string) => refs.find((x) => x.mark === mark)!.r;
const layersOf = (r: TypeRef): readonly WallLayer[] => compositionOf(m, r)?.layers ?? [];
const pictures = (r: TypeRef) =>
  layerPictures(m, r, 'face').map((v) => ({ id: v.id, svg: v.draw({ w: 620, h: 480 }, false) }));
const keysOf = (svg: string) =>
  new Set([...svg.matchAll(/data-d="([^"]*)"/g)].flatMap((x) => tokens(x[1] ?? '')));

describe(`${M}: stěny, desky a střechy`, () => {
  it(`${M} 1: tah ve výpisu (vně → uvnitř) přesune vrstvu v datech (uvnitř → vně)`, () => {
    // 4 vrstvy, výpis = data 3,2,1,0. Vrstva 3 (první řádek) pod druhý řádek = data 2.
    expect(dropTarget(3, 2, 4)).toBe(2);
    expect(dropTarget(3, 4, 4)).toBe(0);
    expect(dropTarget(0, 0, 4)).toBe(3);
    expect([dropTarget(3, 0, 4), dropTarget(3, 1, 4), dropTarget(0, 4, 4)]).toEqual([null, null, null]);
  });

  it(`${M} 1: nová vrstva přijde pod vybranou, uvnitř jádra jako jádro`, () => {
    const s1 = layersOf(ref('S1'));
    expect(newLayer(s1, 2)).toMatchObject({ index: 2, layer: { thickness: 10, function: 'finish' } });
    expect(newLayer(s1, null).index).toBe(4);
    const core = [s1[1]!, s1[1]!];
    expect(newLayer(core, 1).layer.function).toBe('core');
  });

  it(`${M} 1: každé číselné pole má větu pod náhled a díl v některém pohledu`, () => {
    const lost = refs.flatMap(({ mark, r }) => {
      const help = helpOf(m, r.kind, layersOf(r));
      const seen = pictures(r).map((p) => keysOf(p.svg));
      return numDefs(m, r)
        .filter(
          (d) =>
            !tokens(d.k).some((k) => k in help) ||
            !seen.some((s) =>
              tokens(d.k)
                .slice(d.id.startsWith('tl-ext') ? 1 : 0)
                .some((k, n) => !n && s.has(k)),
            ),
        )
        .map((d) => `${mark} ${d.id} (${d.k})`);
    });
    expect([...new Set(lost)]).toEqual([]);
  });

  it(`${M} 2.1–2.3: pohledy podle druhu; obrázky bez pevných barev a s čísly`, () => {
    const ids = (mark: string) =>
      pictures(ref(mark))
        .map((p) => p.id)
        .join(' ');
    expect([ids('S1'), ids('P1'), ids('PS1'), ids('R1')]).toEqual([
      'sc vy pl d3',
      'sc d3',
      'sc ed d3',
      'sc ea st d3',
    ]);
    for (const { mark, r } of refs)
      for (const { id, svg } of pictures(r)) {
        expect(svg, `${mark} ${id}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(svg, `${mark} ${id}`).not.toMatch(/(?:fill|stroke)="#|rgb\(/);
      }
  });

  it(`${M} 1: kóta prodloužení patří své vrstvě, i když je vybraná jiná`, () => {
    const defs = numDefs(m, ref('S1'));
    const field = (d: string) => dimFieldOf(null as never, defs, d)?.id;
    expect([field('l2 l2extt'), field('l3 l3extb'), field('l3')]).toEqual([
      ...['tl-ext-top-l2', 'tl-ext-bottom-l1', 'tl-l1'],
    ]);
  });

  it(`${M} 1: výběr se drží vrstvy, i když ji Zpět posune`, () => {
    const [a, b, c] = layersOf(ref('S1')) as [WallLayer, WallLayer, WallLayer];
    expect(followLayer([a, b, c], 0, [b, a, c])).toBe(1);
    expect(followLayer([a, b, c], 2, [a, b, { ...c, thickness: 1 }])).toBe(2);
    expect(followLayer([a, b, c], 2, [a, b])).toBe(1);
  });

  it(`${M} 1: seznam má skupiny, počty a u spádové vrstvy „od“`, () => {
    const slabs = layerGroups(m, 'slabType');
    expect(slabs.map((g) => g.title)).toEqual([
      'Nosné desky',
      'Podlahy',
      'Stropy podkroví',
      'Ploché střechy',
      'Základové desky',
    ]);
    expect(slabs[3]?.rows[0]).toMatchObject({ mark: 'PS1', size: '5 vrstev · od 386 mm', count: 1 });
    expect(layerGroups(m, 'wallType').map((g) => g.rows.length)).toEqual([3, 4]);
  });

  it(`${M} 1: souhrn skladby a názvy materiálů`, () => {
    expect(layersSum(m, layersOf(ref('S1')), false)).toBe('4 vrstvy · 480 mm · jádro zdivo 300');
    expect(layersSum(m, layersOf(ref('R1')), false)).toBe('7 vrstev · 325 mm · krokve 200');
    expect([shortMaterial('ŽB C25/30'), shortMaterial('Zdivo keramické')]).toEqual(['ŽB', 'zdivo']);
  });

  it(`${M} 2.1: U z materiálů; vrstva bez λ se nezapočte a souhrn to přizná`, () => {
    const r = ref('S1');
    expect(heatSum(thermal(m, r.id, layersOf(r)))).toMatch(/^U = 0,20 W\/m²K · 461/);
    const unknown = { ...layersOf(r)[2]!, materialId: 'neznámý' };
    expect(heatSum(thermal(m, r.id, [...layersOf(r), unknown]))).toMatch(/^U ≤ 0,20 W\/m²K$/);
  });
});
