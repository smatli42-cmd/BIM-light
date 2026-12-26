// Nález uživatele 2026-12-26: z posuvných dveří nešlo přepnout na jiný druh čela – volba se jen uložila a dveře zůstaly.
import { describe, expect, it } from 'vitest';
import { frontCellRef } from '../../cabinet/front-grid.ts';
import { isSlideWing } from '../../cabinet/sliding.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';

const P = 'nález uživatele 2026-12-26 / posuvné dveře → jiný druh';

/** Skříň se třemi přihrádkami: dvířka vpravo, zásuvky, pár dvířek; přes ni posuvné dveře. */
function scene(independent = false) {
  const f = fixture();
  const size = { width: 2400, height: 2400, depth: 650, plinth: 0 };
  const [id] = f.run('cabinet.create', { storeyId: f.storeyId, point: vec(0, 0), ...size });
  const cabinetId = id as string;
  const run = (name: string, p: object) => f.run(name, { cabinetId, ...p });
  run('cabinet.splitSpace', { path: [], dir: 'cols', count: 3 });
  run('cabinet.setSpace', { path: [0], front: 'door', hinge: 'right' });
  run('cabinet.setSpace', { path: [1], front: 'drawers', drawers: 3 });
  run('cabinet.setSpace', { path: [2], front: 'doors' });
  if (independent) run('cabinet.setFrontsIndependent', { on: true });
  const c = () => f.model.cabinets[cabinetId] as Cabinet;
  const fronts = () =>
    c().boards.flatMap((b) => {
      const ref = frontCellRef(b);
      return ref ? [`${ref.path.join('.')} ${b.role}${b.hinge ? ` ${b.hinge}` : ''}`] : [];
    });
  const before = fronts();
  run('cabinet.setSliding', { sliding: {} });
  return { f, run, c, fronts, before, cabinetId };
}
const DRAWERS = ['1 drawerFront', '1 drawerFront', '1 drawerFront'];

describe(P, () => {
  it.each([
    [{ front: 'door', hinge: 'top' }, ['0 door top']],
    [{ front: 'door', hinge: 'bottom' }, ['0 door bottom']],
    [{ front: 'doors' }, ['0 door left', '0 door right']],
    [{ front: 'filler' }, ['0 filler']],
    [{ front: 'integrated' }, ['0 door left']],
    [{ front: 'none' }, []],
  ])(`${P}: %o je sundá, ostatní přihrádky mají čela jako dřív, jeden krok Zpět`, (patch, first) => {
    for (const independent of [false, true]) {
      const { f, c, fronts, before, cabinetId } = scene(independent);
      const was = c();
      const name = independent ? 'cabinet.setFront' : 'cabinet.setSpace';
      const r = f.editor.execute(name, { cabinetId, path: [0], ...patch });
      expect(r.ok && r.notes?.join()).toMatch(/Posuvné dveře jsou sundané/);
      expect(c().sliding).toBeUndefined();
      expect(c().boards.some(isSlideWing)).toBe(false);
      if (patch.front !== 'integrated') expect(fronts().filter((x) => x.startsWith('0'))).toEqual(first);
      expect(fronts().filter((x) => !x.startsWith('0'))).toEqual(before.filter((x) => !x.startsWith('0')));
      f.editor.undo();
      expect(c()).toEqual(was);
    }
  });

  it(`${P}: zásuvky, police, tyč ani závěs posuvné dveře nesundají`, () => {
    const { run, c, fronts } = scene();
    run('cabinet.setSpace', { path: [0], front: 'drawers', drawers: 2 });
    run('cabinet.setSpace', { path: [2], shelves: 4, rail: true });
    expect(c().sliding).toBeDefined();
    expect(c().boards.filter(isSlideWing)).toHaveLength(2);
    expect(fronts()).toEqual(expect.arrayContaining(['0 drawerFront', ...DRAWERS]));
    run('cabinet.setSpace', { path: [1], front: 'none', keepSliding: true });
    expect(fronts()).toEqual(['0 drawerFront', '0 drawerFront']);
    expect(c().sliding).toBeDefined();
  });
});
