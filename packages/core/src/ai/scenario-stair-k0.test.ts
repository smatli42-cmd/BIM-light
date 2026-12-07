// AI scénář – most k AI, etapa K0 (navrh-schodiste-2 část 3): AI napřed přečte okolí (stair.context: výška
// k překonání, spodní líc stropu, líce stěn, dveře), podle něj položí stopu mezi líce stěn, ověří stav
// (project.summary, stair.check) a nechá si nakreslit půdorys a řez (drawing.render).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-schodiste-2 / K0';

interface Face {
  side: string;
  start: { x: number; y: number };
  end: { x: number; y: number };
}
interface Context {
  rise: number;
  ceilingBottom: number | null;
  slabs: { role: string; bottom: number; openings: { stairId: string | null }[] }[];
  walls: { id: string; faces: Face[] }[];
  openings: { name: string; center: { x: number; y: number }; width: number }[];
  stairs: { id: string }[];
}

describe(`AI scénář: ${P} – okolí, stopa mezi líci, obrázek`, () => {
  it(`${P}: stair.context → stair.create mezi líci → summary, check a drawing.render`, () => {
    const c = start();
    c.ai.call('wall.rectangle', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      a: { x: 0, y: 0 },
      b: { x: 2600, y: 5200 },
    });
    const [upper] = c.ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3100, height: 3000 });
    const slabTypeId = must(
      c.ai.call<{ id: string; name: string }[]>('slabType.list').find((t) => t.name === 'ŽB strop 250'),
    ).id;
    c.ai.call('slab.create', {
      storeyId: upper,
      typeId: slabTypeId,
      rect: { a: { x: -300, y: -300 }, b: { x: 2900, y: 5500 } },
      topOffset: 0,
    });

    const ctx = c.ai.call<Context>('stair.context', {
      storeyId: c.storeyId,
      region: { min: { x: 0, y: 0 }, max: { x: 2600, y: 5200 } },
      margin: 200,
    });
    expect(ctx.rise).toBe(3100);
    expect(ctx.ceilingBottom).toBeLessThan(3100);
    expect(ctx.slabs.map((s) => s.role)).toEqual(['ceiling']);
    expect(ctx.walls).toHaveLength(4);
    // Levá stěna: líc x = 0 (některý líc stěny leží na x = 0 po celé výšce haly).
    const left = ctx.walls.flatMap((w) => w.faces).find((f) => f.start.x === 0 && f.end.x === 0);
    expect(left).toBeTruthy();

    const [id] = c.ai.call<string[]>('stair.create', {
      storeyId: c.storeyId,
      footprint: [
        {
          kind: 'flight',
          left: [
            { x: 0, y: 300 },
            { x: 0, y: 4900 },
          ],
          right: [
            { x: 1000, y: 300 },
            { x: 1000, y: 4900 },
          ],
        },
      ],
      division: { risers: 18 },
    });
    const sum = c.ai.call<{ stairs: { id: string; label: string; findings: number }[] }>('project.summary');
    expect(sum.stairs.map((s) => s.id)).toEqual([id]);
    expect(must(sum.stairs[0]).label).toMatch(/^18 × 172,2\//);
    // Schodiště v okolí a otvor ve stropě vyříznutý schodištěm.
    const after = c.ai.call<Context>('stair.context', {
      stairId: id,
    });
    expect(after.stairs.map((s) => s.id)).toEqual([id]);
    expect(after.slabs.flatMap((s) => s.openings).map((o) => o.stairId)).toContain(id);

    const plan = c.ai.call<{ svg: string; width: number; caption: string }>('drawing.render', {
      stairId: id,
    });
    expect(plan.svg.startsWith('<svg')).toBe(true);
    expect(plan.width).toBe(1200);
    expect(plan.caption).toMatch(/18 výšek/);
    const cut = c.ai.call<{ svg: string }>('drawing.render', { stairId: id, kind: 'section', width: 800 });
    expect(cut.svg).toContain('H = 3 100');
    expect(c.ai.raw('drawing.render', { stairId: 'nic' }).error?.code).toBe('not-found');
  });
});
