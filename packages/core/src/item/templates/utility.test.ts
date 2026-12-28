// Dřez s odkapem, výlevka, pračka se sušičkou a žebřík (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z5; akceptační
// list STAV-zarizovaci-predmety Z5 B): výchozí míry z návrhu, tvar v celém rozsahu měr, značky z makety.
import { beforeAll, describe, expect, it } from 'vitest';
import { loadTestKernel } from '../../testing/solid-kernel.ts';
import type { ItemParams, ItemTemplateId } from '../types.ts';
import { TEMPLATES } from './index.ts';
import { fullParams } from './spec.ts';

const T = 'navrh-zarizovaci-predmety 4';
const IDS = [
  'kitchenSink',
  'slopSink',
  'washer',
  'dryer',
  'towelRadiator',
] as const satisfies ItemTemplateId[];
const params = (id: ItemTemplateId, p: ItemParams = {}) => ({ ...fullParams(TEMPLATES[id]), ...p });
const build = (id: ItemTemplateId, p: ItemParams = {}) => TEMPLATES[id].build(params(id, p));
const size = (id: ItemTemplateId, p: ItemParams = {}) => {
  const s = build(id, p);
  return [s.width, s.depth, s.height];
};
const count = (id: ItemTemplateId, name: string, p: ItemParams = {}) =>
  build(id, p).boxes.filter((b) => b.name === name).length;
const middle = (id: ItemTemplateId, name: string, p: ItemParams = {}) => {
  const b = build(id, p).boxes.find((x) => x.name === name);
  return b && Math.round(b.x + b.dx / 2);
};

beforeAll(loadTestKernel);

describe(`${T}: dřez, výlevka, pračka a žebřík`, () => {
  it(`${T}: výchozí míry – dřez 800 × 500, výlevka 500 × 400 s hranou 400, pračka 600 × 600 × 850, žebřík 450 × 1 500 od 500`, () => {
    expect(size('kitchenSink').slice(0, 2)).toEqual([800, 500]);
    expect(size('slopSink')).toEqual([500, 400, 400]);
    expect(size('washer')).toEqual([600, 600, 850]);
    expect(size('dryer')).toEqual([600, 600, 850]);
    expect(size('towelRadiator')).toEqual([450, 100, 1500]);
    expect(TEMPLATES.towelRadiator.elevation).toBe(500);
    expect(IDS.map((id) => TEMPLATES[id].markPrefix)).toEqual(['DŘ', 'VL', 'PR', 'SU', 'OT']);
  });

  it(`${T}: odkap dřezu je vpravo, vlevo, nebo žádný; vana je na druhé straně a výřez v desce zůstane stejný`, () => {
    expect(middle('kitchenSink', 'Vana')).toBe(240);
    expect(middle('kitchenSink', 'Vana', { drainer: 'Vlevo' })).toBe(560);
    expect(middle('kitchenSink', 'Vana', { drainer: 'Bez' })).toBe(400);
    expect(middle('kitchenSink', 'Baterie', { drainer: 'Vlevo' })).toBe(560);
    expect(count('kitchenSink', 'Baterie', { tap: 0 })).toBe(0);
    const cuts = (['Vpravo', 'Vlevo', 'Bez'] as const).map(
      (drainer) => build('kitchenSink', { drainer }).cuts,
    );
    expect(cuts[0]).toHaveLength(1);
    expect(cuts[0]?.[0]).toMatchObject({ z: 0, dz: 180 });
    expect(cuts[1]).toEqual(cuts[0]);
    expect(cuts[2]).toEqual(cuts[0]);
    // Lišty skříňky hluboké 600 nechávají uprostřed 364: vana se mezi ně vejde a z půdorysu v ní nejsou vidět.
    for (const b of build('kitchenSink').boxes.filter((x) => x.name === 'Vana'))
      expect([b.y >= 68, b.y + b.dy <= 432]).toEqual([true, true]);
  });

  it(`${T}: pračka Na sobě má nad sebou sušičku stejné velikosti, půdorys se nezmění`, () => {
    expect(size('washer', { stack: 1 })).toEqual([600, 600, 1700]);
    const tops = build('washer', { stack: 1 }).boxes.filter((b) => b.name === 'Dvířka');
    expect(tops.map((b) => Math.round(b.z + b.dz / 2))).toEqual([400, 1250]);
    expect(build('washer', { stack: 1 }).plan).toEqual(build('washer').plan);
    expect(TEMPLATES.washer.appliance).toMatchObject({
      label: 'PR',
      connections: ['230V', 'water', 'drain'],
    });
  });

  it(`${T}: výlevka má mřížku ve výšce hrany, žebřík příčky s mezerou na ručník`, () => {
    const bars = build('slopSink').boxes.filter((b) => b.name === 'Příčka mřížky');
    expect(bars.map((b) => b.z + b.dz)).toEqual([400, 400, 400, 400]);
    expect(count('towelRadiator', 'Sběrná trubka')).toBe(2);
    const z = build('towelRadiator')
      .boxes.filter((b) => b.name === 'Příčka')
      .map((b) => b.z);
    const gaps = z.slice(1).map((v, i) => Math.round(v - Number(z[i])));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(40);
    expect(gaps.filter((g) => g > 80).length).toBeGreaterThanOrEqual(2);
  });

  it(`${T}: každý druh jde postavit v celém rozsahu měr a nepřesáhne své rozměry (kromě baterie)`, () => {
    for (const id of IDS)
      for (const end of ['min', 'max'] as const) {
        const own = Object.fromEntries(
          TEMPLATES[id].params.flatMap((x) => (x[end] ? [[x.key, x[end]]] : [])),
        );
        const p = params(id, { ...own, ...(id === 'slopSink' && { drain: 180 }) });
        expect([id, end, TEMPLATES[id].check(p)]).toEqual([id, end, null]);
        const s = TEMPLATES[id].build(p);
        const over = s.boxes.filter(
          (b) =>
            !/baterie|Baterie|Výpust/.test(b.name ?? '') &&
            (b.x < -0.5 ||
              b.y < -0.5 ||
              b.x + b.dx > s.width + 0.5 ||
              b.y + b.dy > s.depth + 0.5 ||
              b.z + b.dz > s.height + 0.5),
        );
        expect([id, end, over.map((b) => b.name)]).toEqual([id, end, []]);
      }
  });

  it(`${T}: značky z makety – odkap čtyřmi čarami, bubnu pračky čárkovaně, mřížka výlevky, konzoly žebříku`, () => {
    const lines = (id: ItemTemplateId, d: 'coarse' | 'medium' | 'fine') => build(id).plan[d].length;
    // Dřez: obrys, vana, baterie; jemně výpust a čtyři rýhy.
    expect([lines('kitchenSink', 'medium'), lines('kitchenSink', 'fine')]).toEqual([3, 8]);
    expect([lines('slopSink', 'medium'), lines('slopSink', 'fine')]).toEqual([2, 7]);
    // Čelo pračky je v půdorysu vidět i ve Studii (maketa).
    expect((['coarse', 'medium', 'fine'] as const).map((d) => lines('washer', d))).toEqual([2, 2, 3]);
    expect([lines('towelRadiator', 'medium'), lines('towelRadiator', 'fine')]).toEqual([3, 4]);
  });
});
