// Míry otvoru ve stěně, které dřív žádný test nehlídal (revize 12-29): hloubka niky, parapet na vyšším podlaží,
// přichytávání jen na otvory téhož podlaží a tvar šikmého okna z obou stran.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { openingAcross, openingEdgePath } from './edges.ts';
import { openingOutline } from './outline.ts';
import { snapOpening } from './pick.ts';
import { openingPlanCut } from './plan-cut.ts';

const base = () => {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0));
  return { f, w, op: (id: string | undefined) => f.model.openings[id ?? '']! };
};

describe('plan-steny / Z4: otvor ve stěně', () => {
  it.each(['ref', 'opp'] as const)('hrana niky jde od líce %s dovnitř stěny do hloubky niky', (side) => {
    const { f, w, op } = base();
    const [id] = f.run('opening.create', {
      wallId: w,
      offset: 1000,
      width: 800,
      kind: 'niche',
      depth: 120,
      side,
    });
    const whole = f.run('opening.create', { wallId: w, offset: 3000, width: 800 });
    const [r, o] = openingAcross(f.model, op(whole[0]));
    const [face, far] = side === 'ref' ? [r, o] : [o, r];
    const [a, b] = openingAcross(f.model, op(id));
    expect(a).toBeCloseTo(face, 6);
    expect(Math.abs(b - face)).toBeCloseTo(120, 6);
    expect(Math.abs(b - far)).toBeCloseTo(300 - 120, 6);
    const edge = openingEdgePath(f.model, op(id), 'end');
    expect([edge.start.x, edge.end.x]).toEqual([1800, 1800]);
  });

  it('STAV-rovina-rezu 2: parapet se měří od podlahy svého podlaží, ne od ±0,000', () => {
    const { f, op } = base();
    const [up] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const w2 = f.line(vec(0, 0), vec(6000, 0), { storeyId: up });
    const at = (sill: number, offset: number) => {
      const [id] = f.run('opening.create', { wallId: w2, offset, width: 800, height: 500, sill });
      return openingPlanCut(f.model, op(id), 1000);
    };
    expect(at(1400, 500)).toMatchObject({ relation: 'cut', lifted: true, height: 1650 });
    expect(at(2200, 2000)).toMatchObject({ relation: 'above', lifted: false, height: 1000 });
  });

  it('základ 20: osa se přichytí k otvoru jiné stěny téhož podlaží, ne o patro výš', () => {
    const { f, w } = base();
    const [up] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const w2 = f.line(vec(0, 3000), vec(6000, 3000), { storeyId: up });
    const near = f.line(vec(0, 3000), vec(6000, 3000));
    const create = (wallId: string) => f.run('opening.create', { wallId, offset: 1000, width: 800 });
    create(w2);
    expect(snapOpening(f.model, w, 1410, 600, 30).label).toBeNull();
    create(near);
    expect(snapOpening(f.model, w, 1410, 600, 30)).toEqual({ offset: 1100, label: 'osa otvoru' });
  });

  it('revize 40-2: šikmé okno má v pohledu na stěnu vyšší bok zrcadlově podle strany otvírání', () => {
    const { f, w, op } = base();
    const high = (openSide: 'ref' | 'opp', offset: number) => {
      const [id] = f.run('window.place', { wallId: w, template: 'okno-sikme', offset, openSide });
      const o = op(id);
      const pts = openingOutline(f.model, o);
      const xs = pts.map((p) => p.x);
      expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, o.width]);
      const top = Math.max(...pts.map((p) => p.y));
      return pts.filter((p) => p.y === top).map((p) => p.x / o.width);
    };
    const [a, b] = [high('ref', 500), high('opp', 3500)];
    expect([...a, ...b].sort()).toEqual([0, 1]);
  });
});
