// Díly skladby na zabíhavém rameni a po oblouku (K4b, fronta K2-2; navrh-schodiste-ai-2 2.7 skladba, 2.8 plochy
// dvojí křivosti po ploškách): těleso, obklad, pásy a vřeteno mají materiál a klíč dílu, leží ve výšce stupňů.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { allStairs, stairGeometry, type StairGeometry } from '../geometry.ts';
import { structureLines } from '../plan-structure.ts';
import { stairAllSolids } from '../solids-all.ts';
import type { StairSolid } from '../solids.ts';
import { testEditor } from '../test-editor.ts';

const N = 'navrh-schodiste-ai-2 K4 / fronta K2-2';

function stair(shape: string, from: string) {
  const e = testEditor();
  e.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = e.call<string[]>('stair.createPreset', {
    storeyId: e.storeyId,
    shape,
    origin: vec(2000, 0),
    direction: 90,
    turn: 'left',
    width: 1000,
    ...(shape === 'curved' ? { radius: 400 } : {}),
  });
  e.call('stair.setAssembly', { stairId: id, from });
  const s = allStairs(e.model()).find((x) => x.id === id)!;
  const g = stairGeometry(e.model(), s) as StairGeometry;
  return { e, s, g, solids: stairAllSolids(e.model(), s) };
}

const of = (list: StairSolid[], part: string) => list.filter((x) => x.partId === part);
const zs = (list: StairSolid[]) => list.flatMap((x) => x.faces.flat().map((p) => p.z));
const matKey = (e: ReturnType<typeof testEditor>, id: string | null | undefined) =>
  id ? e.model().materials[id]?.source?.itemId : null;

describe(`${N}: díly po obrysech stupňů a po ploškách`, () => {
  for (const shape of ['L-winders', 'curved'])
    it(`${N}: ${shape} se skladbou ŽB deska s obkladem – deska pod obkladem, stupnice navrchu, čela`, () => {
      const { e, g, solids } = stair(shape, 'zb-deska-obklad');
      const body = of(solids, 'body');
      const tread = of(solids, 'tread');
      expect(body.length).toBeGreaterThan(0);
      // Poslední podstupnice vede k podlaze nad (Rozhodl Code 99) – je jich tolik, kolik výšek.
      expect(of(solids, 'riser').length).toBe(g.steps.risers);
      expect(matKey(e, body[0]?.materialId)).toBe('reinforced-concrete');
      expect(matKey(e, tread[0]?.materialId)).toBe('wood');
      // Stupnice k: vršek = stupnice z kostry, deska pod ní končí o tloušťku obkladu níž.
      const runTreads = g.layout.treads;
      runTreads.forEach((t, i) => {
        const plates = tread.filter((x) => x.key.endsWith(`:tread:${i + 1}`));
        expect(Math.max(...zs(plates))).toBeCloseTo(t.z, 6);
        const slab = body.filter((x) => x.key.endsWith(`:body:${i + 1}`));
        expect(Math.max(...zs(slab))).toBeCloseTo(t.z - 40, 6);
      });
      expect(Math.min(...zs(solids))).toBeGreaterThanOrEqual(-1e-6);
    });

  for (const shape of ['L-winders', 'curved'])
    it(`${N}: ${shape} se dvěma středovými pásy – pásy po úsecích pod stupnicemi, ocel, nad podlahou`, () => {
      const { e, g, solids } = stair(shape, 'stredove-pasy');
      const st = of(solids, 'stringer');
      expect(st.length).toBeGreaterThan(g.layout.treads.length);
      expect(matKey(e, st[0]?.materialId)).toBe('steel');
      expect(new Set(st.map((x) => x.key.split(':')[3])).size).toBe(2);
      const top = Math.max(...g.layout.treads.map((t) => t.z));
      expect(Math.max(...zs(st))).toBeLessThanOrEqual(top);
      expect(Math.min(...zs(st))).toBeGreaterThanOrEqual(-1e-6);
      for (const x of st) for (const p of x.faces.flat()) expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
    });

  it(`${N}: díl vřeteno (member) přidaný ke skladbě točitého – vřeteno ve středu; na rovném rameni nic`, () => {
    const { e, s } = stair('curved', 'bocnice');
    e.call('stair.setPart', { stairId: s.id, part: 'spindle', kind: 'member', diameter: 200 });
    const cur = allStairs(e.model()).find((x) => x.id === s.id)!;
    expect(stairAllSolids(e.model(), cur).filter((x) => x.partId === 'spindle')).toHaveLength(1);
    // Půdorys (kontrola rozdílu K4b): obrys vřetena i čáry bočnic téhož ramene.
    const g2 = stairGeometry(e.model(), cur) as StairGeometry;
    const roles = new Set(structureLines(g2, null).map((l) => l.role));
    expect(roles.has('vřeteno')).toBe(true);
    expect(roles.has('boční schodnice')).toBe(true);
    const straight = stair('straight', 'bocnice');
    straight.e.call('stair.setPart', { stairId: straight.s.id, part: 'spindle', kind: 'member' });
    const st2 = allStairs(straight.e.model())[0]!;
    expect(stairAllSolids(straight.e.model(), st2).some((x) => x.partId === 'spindle')).toBe(false);
  });
});
