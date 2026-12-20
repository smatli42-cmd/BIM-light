// AI scénář E4f (docs/STAV-nabytek-e4f.md): jen JSON voláními postaví kuchyň do L, z dotazu worktop.list
// zjistí konce řad, které jde spojit, spojí roh na pokos, přepne ho na tupo a desku se skříňkami seskupí –
// kopie skupiny přenese desku i spoj.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface End {
  cabinetId: string;
  end: 'start' | 'end';
  shape: 'L' | 'T';
  kind: string;
}
interface Row {
  id: string;
  junctions?: { kind: string }[];
  junctionEnds: End[];
  pieces: { length: number }[];
}

describe('AI scénář: E4f / spoj pracovní desky a deska ve skupině', () => {
  it('E4f / 2, 3: pokos v rohu, přepnutí na tupo, skupina s deskou a její kopie', () => {
    const c = start();
    const box = { storeyId: c.storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
    const a = [0, 600, 1200].map((x) =>
      must(c.ai.call<string[]>('cabinet.create', { ...box, point: { x, y: 0 } })[0]),
    );
    const b = [0, -600].map((y) =>
      must(c.ai.call<string[]>('cabinet.create', { ...box, point: { x: 1240, y }, angle: -90 })[0]),
    );
    const [wt] = c.ai.call<string[]>('worktop.create', { cabinetIds: [...a, ...b] });
    const list = () => must(c.ai.call<Row[]>('worktop.list', { worktopId: wt }).find((r) => r.id === wt));
    const ends = list().junctionEnds;
    expect(ends.map((e) => e.shape)).toEqual(['L', 'L']);
    const corner = must(ends.find((e) => b.includes(e.cabinetId)));
    c.ai.call('worktop.setJunction', {
      worktopId: wt,
      cabinetId: corner.cabinetId,
      end: corner.end,
      kind: 'miter',
    });
    expect(list().pieces).toHaveLength(2);
    c.ai.call('worktop.setJunction', {
      worktopId: wt,
      cabinetId: corner.cabinetId,
      end: corner.end,
      kind: 'butt',
    });
    expect(list().junctions?.map((j) => j.kind)).toEqual(['butt']);
    expect(list().pieces.map((p) => p.length)).toContain(1800);

    const [g] = c.ai.call<string[]>('group.create', { memberIds: [...a, ...b] });
    c.ai.call('group.copy', { groupId: g, vector: { x: 0, y: 4000 } });
    const rows = c.ai.call<Row[]>('worktop.list', {});
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.junctions?.[0]?.kind === 'butt' && r.pieces.length === 2)).toBe(true);
  });
});
