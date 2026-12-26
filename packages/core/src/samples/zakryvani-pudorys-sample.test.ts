// Ukázka zakrývání nábytku v půdorysu: v každé části scény vyjde to, co slibuje popis.
import { beforeAll, describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { coverRows, type CoverRow } from '../plan-cover/report.ts';
import { buildSample } from './build.ts';
import { ZAKRYVANI_PUDORYS_SCENE } from './scenes-zakryvani-pudorys.ts';

const S = 'STAV-zakryvani-pudorys ukázka';
let m: Model;
let rows: Record<'coarse' | 'medium', CoverRow[]>;

beforeAll(() => {
  m = buildSample(ZAKRYVANI_PUDORYS_SCENE, sequentialIds());
  const v = Object.values(m.views)[0];
  if (!v) throw new Error('Ukázka nemá půdorys');
  const at = (detail: 'coarse' | 'medium') => coverRows(m, { ...v, local: { ...v.local, detail } });
  rows = { coarse: at('coarse'), medium: at('medium') };
});
const named = (r: readonly CoverRow[], name: string) => r.filter((x) => x.name.includes(name));

describe(S, () => {
  it(`${S} / zasunuté židle jsou zčásti pod stoly, odsunutá je celá vidět`, () => {
    const chairs = named(rows.medium, 'Židle').filter((x) => !/značk/.test(x.name));
    expect(chairs).toHaveLength(12);
    expect(chairs.filter((x) => x.state === 'visible')).toHaveLength(1);
    expect(chairs.filter((x) => x.state === 'covered')).toHaveLength(0);
  });
  it(`${S} / židle s vlastní značkou: zasunuté zčásti pod stolem, odsunutá celá vidět, stůl nezakrývají`, () => {
    for (const r of [rows.coarse, rows.medium]) {
      const own = named(r, 'Židle s vlastní značkou');
      expect(own.map((x) => x.state).sort()).toEqual(['partly', 'partly', 'partly', 'visible']);
      const table = own[0]?.coveredBy[0]?.id;
      expect(r.find((x) => x.id === table)).toMatchObject({ name: 'Stůl', state: 'visible' });
    }
  });
  it(`${S} / značka 2D vespod je zčásti pod stolem, značka navrchu do pořadí nevstupuje`, () => {
    expect(named(rows.medium, 'značka Židle 2D')).toMatchObject([
      { order: 'bottom', state: 'partly', coveredBy: [{ name: 'Stůl' }] },
    ]);
  });
  it(`${S} / kontejner je celý pod psacím stolem`, () => {
    expect(named(rows.medium, 'Kontejner')).toMatchObject([
      { state: 'covered', coveredBy: [{ name: 'Psací stůl' }] },
    ]);
  });
  it(`${S} / nástavec zakrývá pult, skleněný stolek nezakrývá nic`, () => {
    expect(named(rows.medium, 'Pult')[0]?.coveredBy.map((x) => x.name)).toEqual(['Nástavec pultu']);
    expect(named(rows.medium, 'Noční stolek')).toMatchObject([{ state: 'visible' }]);
  });
  it(`${S} / horní skříňky: Studie zakrývají, Projekt čárkovaně`, () => {
    const upper = (r: CoverRow[]) => r.filter((x) => x.aboveCutPlane);
    expect(upper(rows.coarse).length).toBeGreaterThan(3);
    expect(new Set(upper(rows.coarse).map((x) => x.aboveCutPlane))).toEqual(new Set(['cover']));
    expect(new Set(upper(rows.medium).map((x) => x.aboveCutPlane))).toEqual(new Set(['dashed']));
  });
});
