import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';

describe('revize kódu 60-1: úprava více stěn je jeden příkaz a jeden krok Zpět', () => {
  it('revize 60-1: wall.setThickness se seznamem stěn změní všechny jedním krokem a nový typ založí jednou', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    const b = f.line(vec(0, 2000), vec(5000, 2000));
    const c = f.line(vec(0, 4000), vec(5000, 4000), { typeId: f.type('Příčka 125') });
    const before = f.model;
    const steps = f.editor.history.length;
    const created = f.run('wall.setThickness', { wallIds: [a, b, c], thickness: 450 });
    expect(f.editor.history).toHaveLength(steps + 1);
    expect(created).toHaveLength(1);
    expect(f.wall(a).typeId).toBe(created[0]);
    expect(f.wall(b).typeId).toBe(created[0]);
    expect(f.wall(c).typeId).toBe(created[0]);
    f.editor.undo();
    expect(f.model).toBe(before);
  });

  it('revize 60-1: wall.setThickness – všechno, nebo nic (jedna stěna neexistuje, žádná se nezmění)', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    const before = f.model;
    const r = f.editor.execute('wall.setThickness', { wallIds: [a, 'neni'], thickness: 450 });
    expect(r.ok).toBe(false);
    expect(f.model).toBe(before);
    const none = f.editor.execute('wall.setThickness', { thickness: 450 });
    expect(!none.ok && none.error.code).toBe('invalid');
  });

  it('revize 60-1: wall.setReferenceLine se seznamem stěn – jeden krok, stěny zůstanou na místě', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    const b = f.line(vec(0, 2000), vec(5000, 2000));
    const steps = f.editor.history.length;
    f.run('wall.setReferenceLine', { wallIds: [a, b], referenceLine: 'axis' });
    expect(f.editor.history).toHaveLength(steps + 1);
    expect(f.wall(a).referenceLine).toBe('axis');
    expect(f.wall(b).referenceLine).toBe('axis');
    expect(f.wall(a).path.start.y).toBe(150);
    expect(f.wall(b).path.start.y).toBe(2150);
  });

  it('revize 60-1: wall.setReferenceLine – všechno, nebo nic (typ jedné stěny nemá jádro)', () => {
    const f = fixture();
    const vata = Object.values(f.model.materials).find((m) => m.name === 'Minerální vata')!.id;
    const layer = { materialId: vata, thickness: 100, function: 'insulation' };
    const [noCore] = f.run('wallType.create', { name: 'Bez jádra', layers: [layer] });
    const a = f.line(vec(0, 0), vec(5000, 0), { typeId: f.type('Obvodová zateplená 465') });
    const b = f.line(vec(0, 2000), vec(5000, 2000), { typeId: noCore });
    const before = f.model;
    const r = f.editor.execute('wall.setReferenceLine', { wallIds: [a, b], referenceLine: 'core-face' });
    expect(!r.ok && r.error.message).toMatch(/nemá jádro/);
    expect(f.model).toBe(before);
    expect(f.wall(a).referenceLine).toBe('face');
  });

  it('revize 60-1: wallTag.move se seznamem značek přesune všechny jedním krokem', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(4000, 0));
    const b = f.line(vec(0, 2000), vec(4000, 2000));
    f.run('wallTag.create', { wallIds: [a, b], viewId: f.viewId });
    const tagIds = Object.keys(f.model.wallTags);
    const before = f.model;
    const steps = f.editor.history.length;
    f.run('wallTag.move', { tagIds, side: 'opp' });
    expect(f.editor.history).toHaveLength(steps + 1);
    expect(Object.values(f.model.wallTags).map((t) => t.side)).toEqual(['opp', 'opp']);
    const bad = f.editor.execute('wallTag.move', { tagIds: [...tagIds, 'neni'], side: 'on' });
    expect(bad.ok).toBe(false);
    expect(Object.values(f.model.wallTags).map((t) => t.side)).toEqual(['opp', 'opp']);
    f.editor.undo();
    expect(f.model).toBe(before);
  });
});
