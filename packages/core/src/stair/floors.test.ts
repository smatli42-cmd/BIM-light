// Skladby podlah u nástupu a výstupu (navrh-schodiste-ai-2 tabulka etap K3 „první / poslední stupeň se
// skladbami podlah“, ukázka U1): nosná úroveň z desek modelu, díly skladby s `auto`, informace o hrubém prvním
// a posledním stupni a nález s opravou, když díl počítá s jinou skladbou podlahy.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { stairGeometry } from './geometry.ts';
import { stairSolids } from './solids.ts';
import { testEditor } from './test-editor.ts';

const N = 'navrh-schodiste-ai-2 K3 skladby podlah';

interface Finding {
  key: string;
  ok: boolean;
  text: string;
  fixes?: { command: string; args: Record<string, unknown> }[];
}

/** Hala: dole ŽB 300 + anhydrit 150, nahoře ŽB 250 + dřevěná podlaha 120; přímé schodiště 1.NP → 2.NP. */
function hall(floors = true) {
  const ai = testEditor();
  const type = (name: string) => must(Object.values(ai.model().slabTypes).find((t) => t.name === name)).id;
  const [upper = ''] = ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3100, height: 3000 });
  const rect = { a: { x: -300, y: -300 }, b: { x: 3000, y: 6000 } };
  const slab = (storeyId: string, name: string, topOffset: number) =>
    ai.call('slab.create', { storeyId, typeId: type(name), rect, topOffset });
  slab(ai.storeyId, 'ŽB základová deska 300', floors ? -150 : 0);
  slab(upper, 'ŽB strop 250', floors ? -120 : 0);
  if (floors) {
    slab(ai.storeyId, 'Podlaha anhydrit 150', 0);
    slab(upper, 'Podlaha dřevěná 120', 0);
  }
  const [id = ''] = ai.call<string[]>('stair.create', {
    storeyId: ai.storeyId,
    footprint: [
      {
        kind: 'flight',
        left: [
          { x: 0, y: 500 },
          { x: 0, y: 5200 },
        ],
        right: [
          { x: 1000, y: 500 },
          { x: 1000, y: 5200 },
        ],
      },
    ],
  });
  ai.call('stair.setAssembly', { stairId: id, from: 'zb-deska-obklad' });
  const geo = () => {
    const g = stairGeometry(ai.model(), must(ai.model().stairs[id]));
    if (typeof g === 'string') throw new Error(g);
    return g;
  };
  const checks = () =>
    must(ai.call<{ checks: Finding[] }[]>('stair.list', { stairId: id })[0]).checks.filter(
      (c) => c.key === 'floors',
    );
  return { ai, id, geo, checks };
}

describe(`${N}: nosná úroveň z desek modelu`, () => {
  it(`${N}: skladba podlahy u nástupu 150 a u výstupu 120 (nosná deska pod hotovou podlahou)`, () => {
    const h = hall();
    expect(h.geo().floors.foot?.depth).toBe(150);
    expect(h.geo().floors.head?.depth).toBe(120);
    expect(hall(false).geo().floors.foot?.depth).toBe(0);
  });

  it(`${N}: díl s auto dosedne na nosnou desku (−150), zadaná hloubka bez auto platí dál`, () => {
    const h = hall();
    const low = () => Math.min(...stairSolids(h.geo()).flatMap((s) => s.faces.flat().map((p) => p.z)));
    h.ai.call('stair.setPart', {
      stairId: h.id,
      part: 'body',
      foot: { shape: 'horizontal', depth: 0, length: 300 },
    });
    expect(low()).toBeCloseTo(0, 0);
    h.ai.call('stair.setPart', { stairId: h.id, part: 'body', foot: { auto: true } });
    expect(low()).toBeCloseTo(-150, 0);
  });
});

describe(`${N}: nálezy`, () => {
  it(`${N}: díl počítá s jinou skladbou → nález s opravou „podle skladby podlahy“; po ní informace o stupních`, () => {
    const h = hall();
    h.ai.call('stair.setPart', { stairId: h.id, part: 'body', foot: { depth: 100 }, head: { depth: 120 } });
    const bad = h.checks().filter((c) => !c.ok);
    expect(bad).toHaveLength(1);
    expect(bad[0]?.text).toMatch(/u nástupu 100 mm pod podlahou, skladba podlahy v modelu 150 mm/);
    const fix = must(bad[0]?.fixes?.[0]);
    expect(fix.args).toEqual({ stairId: h.id, part: 'body', foot: { auto: true } });
    h.ai.call(fix.command, fix.args);
    const after = h.checks();
    expect(after.every((c) => c.ok)).toBe(true);
    // Obklad stupnice 40: hrubý první stupeň o 150 − 40 vyšší, poslední o 120 − 40 nižší.
    expect(after[0]?.text).toMatch(/^první stupeň nosné konstrukce vyšší o 110 mm, poslední nižší o 80 mm/);
    expect(after[0]?.text).toMatch(/z desek modelu/);
  });

  it(`${N}: bez skladby dílů ani bez podlah se nic nehlásí`, () => {
    const h = hall(false);
    expect(h.checks()).toEqual([]);
  });
});
