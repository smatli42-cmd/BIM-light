// Nový kus nábytku z přehledu (maketa-menu-nabytku 5, etapa 4): vestavěná skříň s posuvnými dveřmi jako šablona
// a typ skříně projektu vložený rovnou s jinými mírami.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetBox } from './frame.ts';
import type { Cabinet } from './types.ts';

const P = 'maketa-menu-nabytku 5 / nový kus';

function setup() {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0) };
  const get = (id: string | undefined) => f.model.cabinets[id ?? ''] as Cabinet;
  return { f, at, get };
}

describe(P, () => {
  it(`${P}: vestavěná skříň má posuvné dveře a drží je i s jinou šířkou`, () => {
    const { f, at, get } = setup();
    const [id] = f.run('cabinet.createFromTemplate', { ...at, template: 'sliding', width: 2400 });
    expect(get(id).corpus).toMatchObject({ width: 2400, height: 2400, depth: 650 });
    expect(get(id).sliding).toMatchObject({ leaves: 2 });
    expect(get(id).boards.filter((b) => b.role === 'door')).toHaveLength(2);
  });

  it(`${P}: typ skříně projektu se vloží s mírami zadanými předem, uložený typ se nezmění`, () => {
    const { f, at, get } = setup();
    const [src] = f.run('cabinet.createFromTemplate', { ...at, template: 'doors' });
    const [typeId] = f.run('cabinetType.save', { cabinetId: src, name: 'Moje' });
    const [id] = f.run('cabinetType.place', { ...at, typeId, width: 1000, height: 2100 });
    expect(get(id).corpus).toMatchObject({ width: 1000, height: 2100, depth: 600 });
    const [again] = f.run('cabinetType.place', { ...at, typeId });
    expect(get(again).corpus).toMatchObject({ width: 800, height: 2000 });
  });

  it(`${P}: uložený stůl a police z dílců změní míry stejně jako po vložení`, () => {
    const { f, at, get } = setup();
    const table = { ...at, width: 1600, depth: 800, height: 750 };
    const [t] = f.run('cabinet.createTable', table);
    const [tt] = f.run('cabinetType.save', { cabinetId: t, name: 'Stůl' });
    const [t2] = f.run('cabinetType.place', { ...at, typeId: tt, width: 2000, height: 720 });
    expect(get(t2).table).toMatchObject({ width: 2000, depth: 800, height: 720 });
    const [p] = f.run('cabinet.createFromTemplate', { ...at, template: 'shelf-wall' });
    const [pt] = f.run('cabinetType.save', { cabinetId: p, name: 'Police' });
    const [p2] = f.run('cabinetType.place', { ...at, typeId: pt, width: 1400 });
    expect(cabinetBox(get(p2)).dx).toBeCloseTo(1400);
  });
});
