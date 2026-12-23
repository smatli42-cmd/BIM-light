// Názvy typů skupin jsou jedinečné (skupiny-rozbor chyba 6; Revit: název typu skupiny se nesmí opakovat).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';

describe('skupiny-rozbor chyba 6: jedinečný název typu skupiny', () => {
  it('chyba 6: přejmenovat na název jiného typu nejde, na vlastní název ano', () => {
    const f = fixture();
    const [g1] = f.run('group.create', { memberIds: [f.line({ x: 0, y: 0 }, { x: 3000, y: 0 })], name: 'A' });
    f.run('group.create', { memberIds: [f.line({ x: 0, y: 5000 }, { x: 3000, y: 5000 })], name: 'B' });
    const r = f.editor.execute('group.rename', { groupId: g1, name: 'B' });
    expect(r.ok).toBe(false);
    expect(f.editor.execute('group.rename', { groupId: g1, name: 'A' }).ok).toBe(true);
    expect(Object.values(f.model.groupTypes).map((t) => t.name)).toEqual(['A', 'B']);
  });

  it('chyba 6: nová skupina s už použitým názvem nevznikne', () => {
    const f = fixture();
    f.run('group.create', { memberIds: [f.line({ x: 0, y: 0 }, { x: 3000, y: 0 })], name: 'A' });
    const w = f.line({ x: 0, y: 5000 }, { x: 3000, y: 5000 });
    expect(f.editor.execute('group.create', { memberIds: [w], name: 'A' }).ok).toBe(false);
  });

  it('fronta 08-6: 2D kresba do skupiny nejde a hláška to řekne (ne „neexistuje“)', () => {
    const f = fixture();
    const w = f.line({ x: 0, y: 0 }, { x: 3000, y: 0 });
    const shape = { kind: 'line', a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } };
    const [d] = f.run('draft.create', { storeyId: f.storeyId, shape });
    const tryGroup = (id: unknown) => {
      const r = f.editor.execute('group.create', { memberIds: [w, id] });
      return r.ok ? null : r.error;
    };
    expect(tryGroup(d)).toMatchObject({ code: 'invalid' });
    expect(tryGroup(d)?.message).toContain('do skupiny nejde');
    expect(tryGroup('neni')).toMatchObject({ code: 'not-found' });
  });
});
